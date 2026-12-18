import { config } from '../../config/env.js';
import { dbStore } from '../../db/localStore.js';
import {
  AppError,
  generateId,
  generateOtp,
  generateSecureToken,
  haversineDistanceKm,
  nowIso,
} from '../../shared/utils.js';
import {
  FulfillmentType,
  GeoLocation,
  Order,
  OrderItem,
  OrderStatus,
  OrderType,
  User,
} from '../../types/domain.js';
import { recordImpactInTransaction } from '../analytics/analytics.service.js';
import { evaluateFulfillmentFeasibility } from '../delivery/delivery.feasibility.js';
import { assertListingIsSafeForAction } from '../foodSafety/foodSafety.service.js';
import { createNotificationInTransaction } from '../notifications/notification.service.js';
import { evaluateDynamicPrice } from '../pricing/pricing.service.js';

export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED', 'EXPIRED'],
  CONFIRMED: ['ACCEPTED', 'CANCELLED', 'REFUND_PENDING'],
  ACCEPTED: ['PREPARING', 'PACKAGING', 'READY_FOR_PICKUP', 'CANCELLED'],
  PREPARING: ['PACKAGING', 'READY_FOR_PICKUP', 'CANCELLED'],
  PACKAGING: ['READY_FOR_PICKUP', 'DELIVERY_PARTNER_ASSIGNED'],
  READY_FOR_PICKUP: ['DELIVERY_PARTNER_ASSIGNED', 'PICKED_UP', 'COLLECTED', 'EXPIRED'],
  DELIVERY_PARTNER_ASSIGNED: ['PICKED_UP', 'CANCELLED'],
  PICKED_UP: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  COLLECTED: [],
  CANCELLED: ['REFUND_PENDING', 'REFUNDED'],
  EXPIRED: [],
  REFUND_PENDING: ['REFUNDED'],
  REFUNDED: [],
};

export interface OrderQuoteInput {
  sellerId: string;
  orderType: OrderType;
  fulfillmentType: FulfillmentType;
  items: { itemId: string; quantity: number; customizations?: string[] }[];
  deliveryAddress?: GeoLocation;
  couponCode?: string;
}

export function calculateOrderQuote(input: OrderQuoteInput, now: Date = new Date()) {
  const state = dbStore.getState();
  if (!input.items.length) {
    throw new AppError(400, 'EMPTY_CART', 'At least one item is required');
  }

  let sellerName = '';
  let sellerOwnerId = '';
  let sellerType: 'RESTAURANT' | 'FESTIVAL' = 'RESTAURANT';
  let sellerLocation: GeoLocation | undefined;
  let festivalId: string | undefined;

  const builtItems: OrderItem[] = [];
  let subtotalOriginal = 0;
  let subtotalLocked = 0;
  let maxDistanceKm = 2.5;
  let maxDeliveryMinutes = 25;
  let minSafeDeadline = '';

  if (input.orderType === 'REGULAR') {
    const rest = state.restaurants[input.sellerId];
    if (!rest || rest.verificationStatus !== 'APPROVED') {
      throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Approved restaurant not found');
    }
    if (!rest.isOpen) {
      throw new AppError(409, 'RESTAURANT_CLOSED', 'Restaurant is currently closed');
    }
    sellerName = rest.name;
    sellerOwnerId = rest.ownerId;
    sellerType = 'RESTAURANT';
    sellerLocation = rest.location;
    if (input.fulfillmentType === 'DELIVERY' && rest.deliveryConfig && !rest.deliveryConfig.deliveryEnabled) {
      throw new AppError(409, 'DELIVERY_DISABLED', 'Restaurant currently allows pickup only');
    }
    if (input.fulfillmentType === 'TAKEAWAY' && rest.deliveryConfig && !rest.deliveryConfig.pickupEnabled) {
      throw new AppError(409, 'PICKUP_DISABLED', 'Restaurant currently allows delivery only');
    }
    if (input.fulfillmentType === 'DELIVERY' && input.deliveryAddress && rest.deliveryConfig) {
      const dist = haversineDistanceKm(
        rest.location.lat,
        rest.location.lng,
        input.deliveryAddress.lat,
        input.deliveryAddress.lng
      );
      if (dist > rest.deliveryConfig.maxDeliveryDistanceKm) {
        throw new AppError(
          409,
          'OUTSIDE_DELIVERY_COVERAGE',
          `Delivery address is ${dist} km away, outside restaurant's ${rest.deliveryConfig.maxDeliveryDistanceKm} km delivery coverage.`
        );
      }
      maxDistanceKm = dist;
    }

    for (const reqItem of input.items) {
      if (reqItem.quantity <= 0) throw new AppError(400, 'INVALID_QUANTITY', 'Quantity must be positive');
      const menuItem = state.menuItems[reqItem.itemId];
      if (!menuItem || menuItem.restaurantId !== rest.id || !menuItem.isAvailable) {
        throw new AppError(404, 'MENU_ITEM_UNAVAILABLE', `Menu item ${reqItem.itemId} is unavailable`);
      }
      subtotalOriginal += menuItem.price * reqItem.quantity;
      subtotalLocked += menuItem.price * reqItem.quantity;
      builtItems.push({
        itemId: menuItem.id,
        title: menuItem.name,
        quantity: reqItem.quantity,
        unitOriginalPrice: menuItem.price,
        unitLockedPrice: menuItem.price,
        dietaryType: menuItem.dietaryType,
        customizations: reqItem.customizations,
      });
    }
  } else {
    for (const reqItem of input.items) {
      if (reqItem.quantity <= 0) throw new AppError(400, 'INVALID_QUANTITY', 'Quantity must be positive');
      const listing = state.listings[reqItem.itemId];
      if (!listing) {
        throw new AppError(404, 'LISTING_NOT_FOUND', `Listing ${reqItem.itemId} not found`);
      }
      if (listing.sellerId !== input.sellerId) {
        throw new AppError(400, 'MULTI_SELLER_NOT_SUPPORTED', 'MVP cart is restricted to a single seller');
      }

      const batch = state.batches[listing.batchId];
      assertListingIsSafeForAction(listing, batch, 'PURCHASE', now);

      if (listing.availableQuantity < reqItem.quantity) {
        throw new AppError(
          409,
          'INSUFFICIENT_INVENTORY',
          `Only ${listing.availableQuantity} unit(s) available for ${listing.title}`
        );
      }

      const sellerRest = listing.sellerType === 'RESTAURANT' ? state.restaurants[listing.sellerId] : undefined;
      if (input.fulfillmentType === 'DELIVERY' && sellerRest?.deliveryConfig && !sellerRest.deliveryConfig.deliveryEnabled) {
        throw new AppError(409, 'DELIVERY_INFEASIBLE', 'Restaurant currently allows takeaway pickup only', {
          takeawayEligible: true,
          recommendedFulfillment: 'TAKEAWAY',
        });
      }
      if (input.fulfillmentType === 'TAKEAWAY' && sellerRest?.deliveryConfig && !sellerRest.deliveryConfig.pickupEnabled) {
        throw new AppError(409, 'TAKEAWAY_INFEASIBLE', 'Restaurant currently allows delivery only');
      }

      const feasibility = evaluateFulfillmentFeasibility(listing, batch, input.deliveryAddress, now);
      if (input.fulfillmentType === 'DELIVERY' && !feasibility.deliveryEligible) {
        throw new AppError(409, 'DELIVERY_INFEASIBLE', feasibility.reasons.join(' '), {
          takeawayEligible: feasibility.takeawayEligible,
          recommendedFulfillment: feasibility.recommendedFulfillment,
        });
      }
      if (input.fulfillmentType === 'DELIVERY' && input.deliveryAddress && sellerRest?.deliveryConfig) {
        const dist = haversineDistanceKm(
          listing.location.lat,
          listing.location.lng,
          input.deliveryAddress.lat,
          input.deliveryAddress.lng
        );
        if (dist > sellerRest.deliveryConfig.maxDeliveryDistanceKm) {
          throw new AppError(
            409,
            'DELIVERY_INFEASIBLE',
            `Delivery address is ${dist} km away, outside restaurant's ${sellerRest.deliveryConfig.maxDeliveryDistanceKm} km delivery coverage.`,
            {
              takeawayEligible: feasibility.takeawayEligible,
              recommendedFulfillment: feasibility.takeawayEligible ? 'TAKEAWAY' : 'BLOCKED',
            }
          );
        }
      }
      if (input.fulfillmentType === 'TAKEAWAY' && !feasibility.takeawayEligible) {
        throw new AppError(409, 'TAKEAWAY_INFEASIBLE', feasibility.reasons.join(' '));
      }

      const pricing = evaluateDynamicPrice(listing, 0.5, now);
      if (!pricing.isFeasible) {
        throw new AppError(409, pricing.blockedReason || 'PRICING_INFEASIBLE', pricing.reason);
      }

      sellerName = listing.sellerName;
      sellerOwnerId = listing.ownerId;
      sellerType = listing.sellerType;
      sellerLocation = listing.location;
      festivalId = listing.festivalId;
      maxDistanceKm = Math.max(maxDistanceKm, feasibility.distanceKm);
      maxDeliveryMinutes = Math.max(maxDeliveryMinutes, feasibility.estimatedDeliveryMinutes);
      if (!minSafeDeadline || listing.safeConsumptionDeadline < minSafeDeadline) {
        minSafeDeadline = listing.safeConsumptionDeadline;
      }

      subtotalOriginal += listing.originalPrice * reqItem.quantity;
      subtotalLocked += pricing.calculatedPrice * reqItem.quantity;
      builtItems.push({
        itemId: listing.id,
        title: listing.title,
        quantity: reqItem.quantity,
        unitOriginalPrice: listing.originalPrice,
        unitLockedPrice: pricing.calculatedPrice,
        dietaryType: listing.dietaryType,
        batchId: listing.batchId,
      });
    }
  }

  let couponDiscount = 0;
  let validCouponCode: string | undefined;
  if (input.couponCode) {
    const coupon = state.coupons[input.couponCode.trim().toUpperCase()];
    if (!coupon || !coupon.isActive || new Date(coupon.expiresAt).getTime() <= now.getTime()) {
      throw new AppError(400, 'INVALID_COUPON', 'Coupon is invalid or expired');
    }
    if (subtotalLocked < coupon.minOrderInr) {
      throw new AppError(
        400,
        'COUPON_MIN_NOT_MET',
        `Minimum order of ₹${coupon.minOrderInr} required for ${coupon.code}`
      );
    }
    validCouponCode = coupon.code;
    couponDiscount =
      coupon.discountType === 'PERCENT'
        ? Math.min(coupon.maxDiscountInr, Math.round((subtotalLocked * coupon.value) / 100))
        : Math.min(coupon.maxDiscountInr, coupon.value);
  }

  const deliveryFee =
    input.fulfillmentType === 'DELIVERY'
      ? Math.round(config.delivery.baseFeeInr + maxDistanceKm * config.delivery.perKmFeeInr)
      : 0;
  const packagingFee = input.orderType === 'REGULAR' ? 15 : 10;
  const taxable = Math.max(0, subtotalLocked - couponDiscount);
  const taxAmount = Math.round(taxable * 0.05);
  const totalAmount = Math.max(1, taxable + deliveryFee + packagingFee + taxAmount);

  return {
    sellerName,
    sellerOwnerId,
    sellerType,
    sellerLocation: sellerLocation!,
    festivalId,
    items: builtItems,
    subtotalOriginal,
    subtotalLocked,
    discountSavings: Math.max(0, subtotalOriginal - subtotalLocked),
    couponCode: validCouponCode,
    couponDiscount,
    deliveryFee,
    packagingFee,
    taxAmount,
    totalAmount,
    distanceKm: maxDistanceKm,
    estimatedDeliveryMinutes: maxDeliveryMinutes,
    safeDeadline: minSafeDeadline || new Date(now.getTime() + 120 * 60000).toISOString(),
  };
}

export interface CreateOrderInput extends OrderQuoteInput {
  paymentMethod: Order['paymentMethod'];
  idempotencyKey?: string;
}

/**
 * Concurrency-Safe Atomic Order Creation & Inventory Deduction.
 */
export function createOrderAtomic(customer: User, input: CreateOrderInput, now: Date = new Date()) {
  const idemKey = input.idempotencyKey || generateId('idem');

  return dbStore.runTransaction((draft) => {
    // 1. Idempotency protection
    const existingOrderId = draft.idempotencyKeys[idemKey];
    if (existingOrderId && draft.orders[existingOrderId]) {
      return { order: draft.orders[existingOrderId], deduplicated: true };
    }

    if (input.fulfillmentType === 'DELIVERY' && !input.deliveryAddress) {
      throw new AppError(400, 'ADDRESS_REQUIRED', 'Delivery address is required for home delivery');
    }

    // 2. Re-compute authoritative quote inside transaction
    const quote = calculateOrderQuote(input, now);

    // 3. Atomically deduct inventory for surplus/festival/surprise items
    if (input.orderType !== 'REGULAR') {
      for (const item of quote.items) {
        const listing = draft.listings[item.itemId];
        if (!listing || listing.availableQuantity < item.quantity || listing.status !== 'ACTIVE') {
          throw new AppError(
            409,
            'CONCURRENT_SOLD_OUT',
            `Insufficient stock for ${item.title} during atomic reservation`
          );
        }
        listing.availableQuantity -= item.quantity;
        listing.soldQuantity += item.quantity;
        listing.version += 1;
        listing.updatedAt = nowIso();
        if (listing.availableQuantity === 0) {
          listing.status = 'SOLD_OUT';
        }
      }
    }

    const nowStr = nowIso();
    const orderId = generateId('ord');
    const isInstantPaid =
      input.paymentMethod === 'PAY_AT_PICKUP' || input.paymentMethod === 'COD';
    const initialStatus: OrderStatus = isInstantPaid ? 'CONFIRMED' : 'PENDING_PAYMENT';

    let pickupTokenCode: string | undefined;
    let pickupOtp: string | undefined;
    let deliveryId: string | undefined;

    if (input.fulfillmentType === 'TAKEAWAY') {
      pickupTokenCode = generateSecureToken('TKA');
      pickupOtp = generateOtp(6);
      draft.pickupTokens[pickupTokenCode] = {
        code: pickupTokenCode,
        otp: pickupOtp,
        type: 'TAKEAWAY',
        referenceId: orderId,
        sellerId: input.sellerId,
        holderId: customer.id,
        used: false,
        expiresAt: quote.safeDeadline,
        createdAt: nowStr,
      };
    } else {
      deliveryId = generateId('del');
      draft.deliveries[deliveryId] = {
        id: deliveryId,
        orderId,
        sellerId: input.sellerId,
        sellerName: quote.sellerName,
        customerId: customer.id,
        customerName: customer.name,
        pickupLocation: quote.sellerLocation,
        dropLocation: input.deliveryAddress!,
        safeDeadline: quote.safeDeadline,
        estimatedMinutes: quote.estimatedDeliveryMinutes,
        distanceKm: quote.distanceKm,
        payoutInr: Math.max(30, quote.deliveryFee),
        pickupOtp: generateOtp(4),
        deliveryOtp: generateOtp(4),
        status: 'AVAILABLE',
        createdAt: nowStr,
        updatedAt: nowStr,
      };
    }

    const paymentId = generateId('pay');
    draft.payments[paymentId] = {
      id: paymentId,
      orderId,
      customerId: customer.id,
      amount: quote.totalAmount,
      method: input.paymentMethod,
      providerOrderId: `order_sim_${generateId('rzp')}`,
      status: isInstantPaid ? 'CAPTURED' : 'CREATED',
      webhookEventIds: [],
      createdAt: nowStr,
      updatedAt: nowStr,
    };

    const order: Order = {
      id: orderId,
      customerId: customer.id,
      customerName: customer.name,
      sellerId: input.sellerId,
      sellerOwnerId: quote.sellerOwnerId,
      sellerName: quote.sellerName,
      sellerType: quote.sellerType,
      festivalId: quote.festivalId,
      orderType: input.orderType,
      fulfillmentType: input.fulfillmentType,
      items: quote.items,
      subtotalOriginal: quote.subtotalOriginal,
      subtotalLocked: quote.subtotalLocked,
      discountSavings: quote.discountSavings,
      couponCode: quote.couponCode,
      couponDiscount: quote.couponDiscount,
      deliveryFee: quote.deliveryFee,
      packagingFee: quote.packagingFee,
      taxAmount: quote.taxAmount,
      totalAmount: quote.totalAmount,
      status: initialStatus,
      paymentMethod: input.paymentMethod,
      paymentStatus: isInstantPaid ? 'PAID' : 'PENDING',
      paymentId,
      deliveryAddress: input.deliveryAddress,
      deliveryId,
      pickupTokenCode,
      pickupOtp,
      idempotencyKey: idemKey,
      statusHistory: [{ status: initialStatus, timestamp: nowStr, note: 'Order created with locked prices' }],
      createdAt: nowStr,
      updatedAt: nowStr,
    };

    draft.orders[orderId] = order;
    draft.idempotencyKeys[idemKey] = orderId;

    createNotificationInTransaction(draft, {
      recipientUserId: quote.sellerOwnerId,
      recipientRole: order.sellerType === 'FESTIVAL' ? 'FESTIVAL_ORGANIZER' : 'RESTAURANT_PARTNER',
      senderUserId: customer.id,
      type: order.sellerType === 'FESTIVAL' ? 'NEW_FESTIVAL_ORDER' : 'NEW_ORDER',
      title: `New ${input.fulfillmentType} Order #${orderId}`,
      message: `${customer.name} ordered ${quote.items.map((i) => `${i.quantity}x ${i.title}`).join(', ')}`,
      resourceType: 'ORDER',
      resourceId: orderId,
      actionUrl: order.sellerType === 'FESTIVAL' ? '/festival/orders' : '/restaurant/orders',
      priority: 'HIGH',
      deduplicationKey: `order_new_${orderId}`,
      metadata: { orderId },
    });

    createNotificationInTransaction(draft, {
      recipientUserId: customer.id,
      recipientRole: 'CUSTOMER',
      type: 'ORDER_CONFIRMED',
      title: `Order #${orderId} Placed`,
      message: `Your ${input.fulfillmentType.toLowerCase()} order from ${quote.sellerName} is ${initialStatus}.`,
      resourceType: 'ORDER',
      resourceId: orderId,
      actionUrl: input.fulfillmentType === 'DELIVERY' ? `/orders/${orderId}/track` : '/orders',
      priority: 'MEDIUM',
      deduplicationKey: `order_cust_${orderId}`,
      metadata: { orderId },
    });

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: customer.id,
      actorRole: customer.role,
      action: 'ORDER_CREATED',
      resourceType: 'ORDER',
      resourceId: orderId,
      metadata: { totalAmount: order.totalAmount, fulfillmentType: order.fulfillmentType },
      timestamp: nowStr,
    });

    return { order, deduplicated: false };
  });
}

export function transitionOrderStatus(orderId: string, actor: User, nextStatus: OrderStatus, note?: string) {
  return dbStore.runTransaction((draft) => {
    const order = draft.orders[orderId];
    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    const isSellerOwner = order.sellerOwnerId === actor.id;
    const isAdmin = actor.role === 'ADMIN';
    if (!isSellerOwner && !isAdmin) {
      throw new AppError(403, 'FORBIDDEN', 'Only the seller or Admin can update this order status');
    }

    const allowed = VALID_ORDER_TRANSITIONS[order.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new AppError(
        409,
        'INVALID_ORDER_TRANSITION',
        `Cannot transition order from ${order.status} to ${nextStatus}`
      );
    }

    const now = nowIso();
    order.status = nextStatus;
    order.updatedAt = now;
    order.statusHistory.push({ status: nextStatus, timestamp: now, note });

    const custType =
      nextStatus === 'ACCEPTED'
        ? 'ORDER_ACCEPTED'
        : nextStatus === 'PREPARING'
          ? 'ORDER_PREPARING'
          : nextStatus === 'READY_FOR_PICKUP' && order.fulfillmentType === 'TAKEAWAY'
            ? 'TAKEAWAY_READY'
            : `ORDER_${nextStatus}`;
    createNotificationInTransaction(draft, {
      recipientUserId: order.customerId,
      recipientRole: 'CUSTOMER',
      senderUserId: actor.id,
      type: custType,
      title: `Order #${order.id}: ${nextStatus.replace(/_/g, ' ')}`,
      message: `Your order from ${order.sellerName} is now ${nextStatus.replace(/_/g, ' ')}.`,
      resourceType: 'ORDER',
      resourceId: order.id,
      actionUrl: order.fulfillmentType === 'DELIVERY' ? `/orders/${order.id}/track` : '/orders',
      priority: nextStatus === 'READY_FOR_PICKUP' ? 'HIGH' : 'MEDIUM',
      deduplicationKey: `order_status_${order.id}_${nextStatus}`,
    });

    if (nextStatus === 'DELIVERED' || nextStatus === 'COLLECTED') {
      const mealsCount = order.items.reduce((s, i) => s + i.quantity, 0);
      if (order.orderType !== 'REGULAR') {
        recordImpactInTransaction(draft, {
          sourceType: 'ORDER',
          sourceId: order.id,
          channel: 'SOLD',
          customerId: order.customerId,
          sellerId: order.sellerId,
          festivalId: order.festivalId,
          mealsRescued: mealsCount,
          customerSavingsInr: order.discountSavings + order.couponDiscount,
          sellerRecoveredInr: order.subtotalLocked,
        });
      }
    }

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'ORDER_STATUS_UPDATED',
      resourceType: 'ORDER',
      resourceId: order.id,
      metadata: { nextStatus },
      timestamp: now,
    });

    return order;
  });
}

export function cancelOrderAndReleaseStock(orderId: string, actor: User, reason?: string) {
  return dbStore.runTransaction((draft) => {
    const order = draft.orders[orderId];
    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    const isCustomer = order.customerId === actor.id;
    const isSeller = order.sellerOwnerId === actor.id;
    const isAdmin = actor.role === 'ADMIN';
    if (!isCustomer && !isSeller && !isAdmin) {
      throw new AppError(403, 'FORBIDDEN', 'You are not authorized to cancel this order');
    }

    const allowed = VALID_ORDER_TRANSITIONS[order.status] || [];
    if (!allowed.includes('CANCELLED')) {
      throw new AppError(
        409,
        'CANCELLATION_NOT_ALLOWED',
        `Order in status ${order.status} cannot be cancelled`
      );
    }

    const now = nowIso();
    // Release eligible non-expired inventory back to listing
    if (order.orderType !== 'REGULAR') {
      for (const item of order.items) {
        const listing = draft.listings[item.itemId];
        if (listing) {
          listing.availableQuantity += item.quantity;
          listing.soldQuantity = Math.max(0, listing.soldQuantity - item.quantity);
          listing.version += 1;
          listing.updatedAt = now;
          const notExpired = new Date(listing.safeConsumptionDeadline).getTime() > Date.now();
          if (listing.status === 'SOLD_OUT' && notExpired && listing.availableQuantity > 0) {
            listing.status = 'ACTIVE';
          }
        }
      }
    }

    if (order.deliveryId && draft.deliveries[order.deliveryId]) {
      draft.deliveries[order.deliveryId].status = 'CANCELLED';
      draft.deliveries[order.deliveryId].updatedAt = now;
    }

    order.status = 'CANCELLED';
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'CANCELLED',
      timestamp: now,
      note: reason || 'Cancelled and eligible stock released',
    });

    if (order.paymentStatus === 'PAID' && order.paymentId && draft.payments[order.paymentId]) {
      order.paymentStatus = 'REFUNDED';
      draft.payments[order.paymentId].status = 'REFUNDED';
      draft.payments[order.paymentId].updatedAt = now;
      order.status = 'REFUNDED';
      order.statusHistory.push({ status: 'REFUNDED', timestamp: now, note: 'Simulated refund processed' });
    }

    return order;
  });
}
