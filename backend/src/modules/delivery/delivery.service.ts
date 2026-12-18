import { dbStore } from '../../db/localStore.js';
import { createAndPushNotification, emitToRoom } from '../../realtime/eventBus.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import { User } from '../../types/domain.js';
import { recordImpactInTransaction } from '../analytics/analytics.service.js';
import {
  ensureConversationForOfferInTransaction,
  ensureConversationInTransaction,
} from '../chat/chat.service.js';

export function toggleDeliveryPartnerOnline(actor: User, isOnline: boolean) {
  return dbStore.runTransaction((draft) => {
    const profile = draft.deliveryPartners[actor.id];
    if (!profile) {
      throw new AppError(404, 'DELIVERY_PROFILE_NOT_FOUND', 'Delivery partner profile not found');
    }
    if (profile.verificationStatus !== 'APPROVED') {
      throw new AppError(403, 'PARTNER_NOT_VERIFIED', 'Delivery partner must be approved by Admin');
    }
    profile.isOnline = isOnline;
    profile.updatedAt = nowIso();
    return profile;
  });
}

export function listAvailableDeliveries() {
  const state = dbStore.getState();
  const nowMs = Date.now();
  return Object.values(state.deliveries).filter(
    (d) =>
      d.status === 'AVAILABLE' &&
      new Date(d.safeDeadline).getTime() > nowMs &&
      state.orders[d.orderId]?.status !== 'CANCELLED'
  );
}

export function acceptDeliveryJob(deliveryId: string, actor: User) {
  return dbStore.runTransaction((draft) => {
    const profile = draft.deliveryPartners[actor.id];
    if (!profile || profile.verificationStatus !== 'APPROVED') {
      throw new AppError(403, 'PARTNER_NOT_VERIFIED', 'Approved delivery partner profile required');
    }

    const job = draft.deliveries[deliveryId];
    if (!job) {
      throw new AppError(404, 'DELIVERY_NOT_FOUND', 'Delivery job not found');
    }
    if (job.status !== 'AVAILABLE') {
      throw new AppError(409, 'DELIVERY_ALREADY_ASSIGNED', 'Delivery job is no longer available');
    }
    if (new Date(job.safeDeadline).getTime() <= Date.now()) {
      throw new AppError(409, 'DEADLINE_EXCEEDED', 'Delivery deadline has already passed');
    }

    const now = nowIso();
    job.status = 'ASSIGNED';
    job.partnerId = actor.id;
    job.partnerName = actor.name;
    job.assignedAt = now;
    job.updatedAt = now;

    const order = draft.orders[job.orderId];
    if (order) {
      order.status = 'DELIVERY_PARTNER_ASSIGNED';
      order.updatedAt = now;
      order.statusHistory.push({
        status: 'DELIVERY_PARTNER_ASSIGNED',
        timestamp: now,
        note: `Assigned to ${actor.name}`,
      });

      const conv = ensureConversationInTransaction(draft, order, job.id, actor.id, actor.name);
      createAndPushNotification(draft, {
        userId: order.customerId,
        type: 'DELIVERY',
        title: `Delivery Partner Assigned`,
        message: `${actor.name} has accepted your order #${order.id}. Live tracking & chat are now active.`,
        metadata: { orderId: order.id, deliveryId: job.id, conversationId: conv.id },
      });
      emitToRoom(`order:${order.id}`, 'order:status:update', {
        orderId: order.id,
        status: order.status,
        deliveryId: job.id,
        conversationId: conv.id,
      });
    } else if (job.offerId && draft.donationOffers[job.offerId]) {
      const offer = draft.donationOffers[job.offerId];
      const conv = ensureConversationForOfferInTransaction(draft, offer, job.id, actor.id, actor.name);
      offer.conversationId = conv.id;
      offer.updatedAt = now;
      createAndPushNotification(draft, {
        userId: offer.ngoOwnerId,
        recipientRole: 'NGO_PARTNER',
        type: 'DELIVERY_ASSIGNED',
        title: `Donation Delivery Partner Assigned`,
        message: `${actor.name} will pick up ${offer.acceptedQuantity} meals from ${offer.sellerName}.`,
        resourceType: 'DONATION_OFFER',
        resourceId: offer.id,
        actionUrl: `/ngo/offers`,
        metadata: { offerId: offer.id, deliveryId: job.id, conversationId: conv.id },
      });
      emitToRoom(`order:${offer.id}`, 'order:status:update', {
        orderId: offer.id,
        status: 'DELIVERY_PARTNER_ASSIGNED',
        deliveryId: job.id,
        conversationId: conv.id,
      });
    }

    return job;
  });
}

export function reassignDeliveryJob(deliveryId: string, adminActor: User, newPartnerId: string) {
  return dbStore.runTransaction((draft) => {
    if (adminActor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only Admin can reassign delivery partners');
    }
    const job = draft.deliveries[deliveryId];
    if (!job) throw new AppError(404, 'DELIVERY_NOT_FOUND', 'Delivery job not found');
    const newPartner = draft.deliveryPartners[newPartnerId];
    if (!newPartner || newPartner.verificationStatus !== 'APPROVED') {
      throw new AppError(404, 'PARTNER_NOT_FOUND', 'Approved target delivery partner not found');
    }

    const oldPartnerId = job.partnerId;
    const now = nowIso();

    // Immediately revoke previous partner's conversation access
    for (const conv of Object.values(draft.conversations)) {
      if (conv.orderId === job.orderId && conv.deliveryPartnerId === oldPartnerId) {
        conv.status = 'REVOKED';
        conv.closedAt = now;
        emitToRoom(`conv:${conv.id}`, 'conversation:revoked', {
          conversationId: conv.id,
          orderId: job.orderId,
          revokedPartnerId: oldPartnerId,
        });
      }
    }

    job.partnerId = newPartner.userId;
    job.partnerName = newPartner.name;
    job.status = 'ASSIGNED';
    job.assignedAt = now;
    job.updatedAt = now;

    const order = draft.orders[job.orderId];
    if (order) {
      ensureConversationInTransaction(draft, order, job.id, newPartner.userId, newPartner.name);
      emitToRoom(`order:${order.id}`, 'order:status:update', {
        orderId: order.id,
        status: order.status,
        reassignedTo: newPartner.name,
      });
    }

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: adminActor.id,
      actorRole: adminActor.role,
      action: 'DELIVERY_REASSIGNED',
      resourceType: 'DELIVERY',
      resourceId: job.id,
      metadata: { oldPartnerId, newPartnerId },
      timestamp: now,
    });

    return job;
  });
}

export function markDeliveryPickedUp(deliveryId: string, actor: User, pickupOtp: string) {
  return dbStore.runTransaction((draft) => {
    const job = draft.deliveries[deliveryId];
    if (!job) throw new AppError(404, 'DELIVERY_NOT_FOUND', 'Delivery job not found');
    if (job.partnerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Not assigned to this delivery');
    }
    if (job.status !== 'ASSIGNED') {
      throw new AppError(409, 'INVALID_STATE', `Cannot pick up from state ${job.status}`);
    }
    if (job.pickupOtp !== pickupOtp.trim()) {
      throw new AppError(400, 'INVALID_OTP', 'Pickup OTP mismatch');
    }

    const now = nowIso();
    job.status = 'OUT_FOR_DELIVERY';
    job.pickedUpAt = now;
    job.updatedAt = now;

    const order = draft.orders[job.orderId];
    if (order) {
      order.status = 'OUT_FOR_DELIVERY';
      order.updatedAt = now;
      order.statusHistory.push({
        status: 'OUT_FOR_DELIVERY',
        timestamp: now,
        note: 'Order picked up and out for delivery',
      });
      createAndPushNotification(draft, {
        userId: order.customerId,
        type: 'DELIVERY',
        title: `Order #${order.id} Picked Up`,
        message: `${job.partnerName || 'Your delivery partner'} picked up your food and is on the way.`,
        metadata: { orderId: order.id, deliveryId: job.id },
      });
      emitToRoom(`order:${order.id}`, 'order:status:update', {
        orderId: order.id,
        status: order.status,
      });
    } else if (job.offerId && draft.donationOffers[job.offerId]) {
      const offer = draft.donationOffers[job.offerId];
      offer.status = 'IN_TRANSIT';
      offer.updatedAt = now;
      createAndPushNotification(draft, {
        userId: offer.ngoOwnerId,
        recipientRole: 'NGO_PARTNER',
        type: 'COLLECTION_REMINDER',
        title: `Donation Meals In Transit`,
        message: `${job.partnerName} picked up ${offer.acceptedQuantity} meals from ${offer.sellerName}.`,
        resourceType: 'DONATION_OFFER',
        resourceId: offer.id,
      });
      emitToRoom(`order:${offer.id}`, 'order:status:update', {
        orderId: offer.id,
        status: 'IN_TRANSIT',
      });
    }

    return job;
  });
}

export function completeDelivery(deliveryId: string, actor: User, deliveryOtp: string, proofNote?: string) {
  return dbStore.runTransaction((draft) => {
    const job = draft.deliveries[deliveryId];
    if (!job) throw new AppError(404, 'DELIVERY_NOT_FOUND', 'Delivery job not found');
    if (job.partnerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Not assigned to this delivery');
    }
    if (job.status !== 'OUT_FOR_DELIVERY' && job.status !== 'PICKED_UP') {
      throw new AppError(409, 'INVALID_STATE', `Cannot complete delivery from state ${job.status}`);
    }
    if (job.deliveryOtp !== deliveryOtp.trim()) {
      throw new AppError(400, 'INVALID_OTP', 'Customer delivery OTP mismatch');
    }

    const now = nowIso();
    job.status = 'DELIVERED';
    job.deliveredAt = now;
    job.proofNote = proofNote || 'Delivered with OTP verification';
    job.updatedAt = now;

    const partner = job.partnerId ? draft.deliveryPartners[job.partnerId] : undefined;
    if (partner) {
      partner.totalDeliveries += 1;
      partner.totalEarningsInr += job.payoutInr;
      partner.updatedAt = now;
    }

    const order = draft.orders[job.orderId];
    if (order) {
      order.status = 'DELIVERED';
      order.paymentStatus = 'PAID';
      order.updatedAt = now;
      order.statusHistory.push({
        status: 'DELIVERED',
        timestamp: now,
        note: job.proofNote,
      });

      if (order.orderType !== 'REGULAR') {
        const meals = order.items.reduce((s, i) => s + i.quantity, 0);
        recordImpactInTransaction(draft, {
          sourceType: 'ORDER',
          sourceId: order.id,
          channel: 'SOLD',
          customerId: order.customerId,
          sellerId: order.sellerId,
          festivalId: order.festivalId,
          mealsRescued: meals,
          customerSavingsInr: order.discountSavings + order.couponDiscount,
          sellerRecoveredInr: order.subtotalLocked,
        });
      }

      createAndPushNotification(draft, {
        userId: order.customerId,
        type: 'DELIVERY',
        title: `Order #${order.id} Delivered`,
        message: 'Enjoy your meal! Need help? FeastSave Assist is available anytime.',
        metadata: { orderId: order.id },
      });
      emitToRoom(`order:${order.id}`, 'order:status:update', {
        orderId: order.id,
        status: 'DELIVERED',
        trackingStopped: true,
      });
    } else if (job.offerId && draft.donationOffers[job.offerId]) {
      const offer = draft.donationOffers[job.offerId];
      offer.status = 'DELIVERED';
      offer.fulfilledQuantity = offer.acceptedQuantity;
      offer.proofNote = job.proofNote;
      offer.updatedAt = now;
      if (offer.qrTokenCode && draft.pickupTokens[offer.qrTokenCode]) {
        draft.pickupTokens[offer.qrTokenCode].used = true;
        draft.pickupTokens[offer.qrTokenCode].usedAt = now;
      }
      const req = draft.foodRequests[offer.requestId];
      if (req) {
        req.receivedMealQuantity += offer.fulfilledQuantity;
        if (req.receivedMealQuantity >= req.requestedMealQuantity) {
          req.status = 'FULFILLED';
        }
        req.updatedAt = now;
      }
      recordImpactInTransaction(draft, {
        sourceType: 'DONATION_OFFER',
        sourceId: offer.id,
        channel: 'DONATED',
        sellerId: offer.sellerId,
        festivalId: offer.sellerType === 'FESTIVAL' ? offer.sellerId : undefined,
        ngoId: offer.ngoId,
        requestId: offer.requestId,
        mealsRescued: offer.fulfilledQuantity,
        customerSavingsInr: 0,
        sellerRecoveredInr: 0,
      });
      createAndPushNotification(draft, {
        userId: offer.ngoOwnerId,
        recipientRole: 'NGO_PARTNER',
        type: 'DONATION_COMPLETED',
        title: `Donation Delivered (${offer.fulfilledQuantity} meals)`,
        message: `${offer.fulfilledQuantity} meals from ${offer.sellerName} delivered safely.`,
        resourceType: 'DONATION_OFFER',
        resourceId: offer.id,
      });
      emitToRoom(`order:${offer.id}`, 'order:status:update', {
        orderId: offer.id,
        status: 'DELIVERED',
        trackingStopped: true,
      });
    }

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'DELIVERY_COMPLETED',
      resourceType: 'DELIVERY',
      resourceId: job.id,
      timestamp: now,
    });

    return job;
  });
}
