import { dbStore } from '../../db/localStore.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import { User, VerificationStatus } from '../../types/domain.js';
import { createNotificationInTransaction } from '../notifications/notification.service.js';

export function getPendingVerifications() {
  const state = dbStore.getState();
  return {
    users: Object.values(state.users)
      .filter((u) => u.verificationStatus === 'PENDING_VERIFICATION')
      .map(({ passwordHash: _p, ...safe }) => safe),
    restaurants: Object.values(state.restaurants).filter(
      (r) => r.verificationStatus === 'PENDING_VERIFICATION'
    ),
    ngos: Object.values(state.ngos).filter(
      (n) => n.verificationStatus === 'PENDING_VERIFICATION'
    ),
    deliveryPartners: Object.values(state.deliveryPartners).filter(
      (d) => d.verificationStatus === 'PENDING_VERIFICATION'
    ),
  };
}

export function verifyPartnerEntity(
  actor: User,
  entityType: 'USER' | 'RESTAURANT' | 'NGO' | 'DELIVERY_PARTNER',
  id: string,
  status: VerificationStatus
) {
  return dbStore.runTransaction((draft) => {
    const now = nowIso();
    let updatedUserId: string | undefined;

    if (entityType === 'USER') {
      const user = draft.users[id];
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
      user.verificationStatus = status;
      user.updatedAt = now;
      updatedUserId = user.id;
    } else if (entityType === 'RESTAURANT') {
      const rest = draft.restaurants[id];
      if (!rest) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
      rest.verificationStatus = status;
      rest.updatedAt = now;
      if (draft.users[rest.ownerId]) {
        draft.users[rest.ownerId].verificationStatus = status;
        draft.users[rest.ownerId].updatedAt = now;
        updatedUserId = rest.ownerId;
      }
    } else if (entityType === 'NGO') {
      const ngo = draft.ngos[id];
      if (!ngo) throw new AppError(404, 'NGO_NOT_FOUND', 'NGO not found');
      ngo.verificationStatus = status;
      ngo.updatedAt = now;
      if (draft.users[ngo.ownerId]) {
        draft.users[ngo.ownerId].verificationStatus = status;
        draft.users[ngo.ownerId].updatedAt = now;
        updatedUserId = ngo.ownerId;
      }
    } else if (entityType === 'DELIVERY_PARTNER') {
      const dp = draft.deliveryPartners[id];
      if (!dp) throw new AppError(404, 'DELIVERY_PARTNER_NOT_FOUND', 'Delivery partner not found');
      dp.verificationStatus = status;
      dp.updatedAt = now;
      if (draft.users[dp.userId]) {
        draft.users[dp.userId].verificationStatus = status;
        draft.users[dp.userId].updatedAt = now;
        updatedUserId = dp.userId;
      }
    }

    if (updatedUserId) {
      createNotificationInTransaction(draft, {
        recipientUserId: updatedUserId,
        senderUserId: actor.id,
        type: 'VERIFICATION_UPDATED',
        title: `Verification Status: ${status}`,
        message: `Your FeastSave partner account status has been updated to ${status}.`,
        resourceType: entityType,
        resourceId: id,
        priority: 'HIGH',
        deduplicationKey: `verify_${entityType}_${id}_${status}`,
      });
    }

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: `PARTNER_${status}`,
      resourceType: entityType,
      resourceId: id,
      timestamp: now,
    });

    return { entityType, id, status };
  });
}
