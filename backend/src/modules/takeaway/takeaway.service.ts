import { dbStore } from '../../db/localStore.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import { User } from '../../types/domain.js';
import { recordImpactInTransaction } from '../analytics/analytics.service.js';

export function getTakeawayPass(orderId: string, actor: User) {
  const state = dbStore.getState();
  const order = state.orders[orderId];
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
  }
  if (order.customerId !== actor.id && order.sellerOwnerId !== actor.id && actor.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'Not authorized to view this takeaway pass');
  }
  if (order.fulfillmentType !== 'TAKEAWAY' || !order.pickupTokenCode) {
    throw new AppError(400, 'NOT_TAKEAWAY_ORDER', 'This order is not a takeaway order');
  }

  const token = state.pickupTokens[order.pickupTokenCode];
  if (!token) {
    throw new AppError(404, 'TOKEN_NOT_FOUND', 'Pickup token not found');
  }

  return {
    orderId: order.id,
    sellerName: order.sellerName,
    qrPayload: JSON.stringify({ token: token.code, orderId: order.id, otp: token.otp }),
    tokenCode: token.code,
    otp: token.otp,
    used: token.used,
    usedAt: token.usedAt,
    expiresAt: token.expiresAt,
  };
}

/**
 * Single-use Takeaway QR/OTP verification.
 * Atomically marks token used = true so it can NEVER be used twice.
 */
export function verifyTakeawayCollection(
  actor: User,
  input: { tokenCode?: string; otp?: string; orderId?: string }
) {
  if (!input.tokenCode && !(input.otp && input.orderId)) {
    throw new AppError(400, 'VERIFICATION_INPUT_REQUIRED', 'Provide tokenCode or orderId + otp');
  }

  return dbStore.runTransaction((draft) => {
    let token = input.tokenCode ? draft.pickupTokens[input.tokenCode.trim()] : undefined;
    if (!token && input.orderId && input.otp) {
      const order = draft.orders[input.orderId];
      if (order?.pickupTokenCode) {
        token = draft.pickupTokens[order.pickupTokenCode];
      }
    }

    if (!token || token.type !== 'TAKEAWAY') {
      throw new AppError(404, 'INVALID_PICKUP_TOKEN', 'Takeaway verification token not found');
    }

    const order = draft.orders[token.referenceId];
    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Associated order not found');
    }

    if (actor.role !== 'ADMIN' && order.sellerOwnerId !== actor.id) {
      throw new AppError(403, 'FORBIDDEN', 'Only the seller or Admin can verify takeaway collection');
    }

    if (token.used) {
      throw new AppError(409, 'TOKEN_ALREADY_USED', 'Pickup QR/OTP has already been used');
    }

    if (new Date(token.expiresAt).getTime() <= Date.now()) {
      throw new AppError(409, 'TOKEN_EXPIRED', 'Pickup QR/OTP has expired');
    }

    if (input.otp && input.otp.trim() !== token.otp) {
      throw new AppError(400, 'INVALID_OTP', 'Provided pickup OTP does not match');
    }

    const now = nowIso();
    token.used = true;
    token.usedAt = now;

    order.status = 'COLLECTED';
    order.paymentStatus = 'PAID';
    order.updatedAt = now;
    order.statusHistory.push({
      status: 'COLLECTED',
      timestamp: now,
      note: 'Verified single-use QR/OTP collection by seller',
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

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'TAKEAWAY_VERIFIED',
      resourceType: 'ORDER',
      resourceId: order.id,
      metadata: { tokenCode: token.code },
      timestamp: now,
    });

    return { order, token };
  });
}
