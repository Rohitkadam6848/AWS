import { dbStore } from '../../db/localStore.js';
import { AppError, generateId, nowIso } from '../../shared/utils.js';
import { FoodBatch, FoodListing, User } from '../../types/domain.js';
import {
  createNotificationInTransaction,
  notifyAdminsInTransaction,
} from '../notifications/notification.service.js';

export function assertListingIsSafeForAction(
  listing: FoodListing,
  batch: FoodBatch | undefined,
  action: 'PURCHASE' | 'DONATE',
  now: Date = new Date()
): void {
  if (listing.status === 'RECALLED' || batch?.status === 'RECALLED') {
    throw new AppError(409, 'FOOD_RECALLED', 'This food batch has been recalled and is blocked.');
  }
  if (!batch || !batch.isUnservedOnly) {
    throw new AppError(400, 'SAFETY_TRACEABILITY_INVALID', 'Valid unserved batch traceability is required.');
  }
  if (!batch.ingredients || batch.ingredients.length === 0 || !batch.storageCondition) {
    throw new AppError(400, 'INCOMPLETE_SAFETY_INFO', 'Missing ingredients or storage declarations.');
  }

  const nowMs = now.getTime();
  const safeDeadlineMs = new Date(listing.safeConsumptionDeadline).getTime();
  const pickupDeadlineMs = new Date(listing.latestPickupTime).getTime();

  if (nowMs >= safeDeadlineMs || listing.status === 'EXPIRED') {
    throw new AppError(409, 'FOOD_EXPIRED', 'Food has passed its safe consumption deadline.');
  }
  if (action === 'PURCHASE' && nowMs >= pickupDeadlineMs) {
    throw new AppError(409, 'PICKUP_WINDOW_CLOSED', 'Latest permitted pickup time has passed.');
  }
}

export function recallFoodListing(listingId: string, actor: User, reason: string) {
  return dbStore.runTransaction((draft) => {
    const listing = draft.listings[listingId];
    if (!listing) {
      throw new AppError(404, 'LISTING_NOT_FOUND', 'Food listing not found');
    }

    if (actor.role !== 'ADMIN' && listing.ownerId !== actor.id) {
      throw new AppError(403, 'FORBIDDEN', 'Only Admin or the listing owner can trigger a food recall');
    }

    const now = nowIso();
    listing.status = 'RECALLED';
    listing.updatedAt = now;

    const batch = draft.batches[listing.batchId];
    if (batch) {
      batch.status = 'RECALLED';
      batch.recalledReason = reason;
      batch.recalledAt = now;
      batch.updatedAt = now;
    }

    // Notify customers and NGOs who ordered or claimed from this batch
    const impactedCustomers = new Set<string>();
    for (const order of Object.values(draft.orders)) {
      if (order.items.some((item) => item.itemId === listingId || item.batchId === listing.batchId)) {
        impactedCustomers.add(order.customerId);
      }
    }

    for (const customerId of impactedCustomers) {
      createNotificationInTransaction(draft, {
        recipientUserId: customerId,
        recipientRole: 'CUSTOMER',
        senderUserId: actor.id,
        type: 'FOOD_RECALL_ALERT',
        title: `URGENT Food Safety Recall: ${listing.title}`,
        message: `Batch ${listing.batchId} from ${listing.sellerName} has been recalled: ${reason}. Do not consume; contact support for a full refund.`,
        resourceType: 'LISTING',
        resourceId: listingId,
        actionUrl: '/orders',
        priority: 'CRITICAL',
        deduplicationKey: `recall_${listingId}_${customerId}`,
        metadata: { listingId, batchId: listing.batchId },
      });
    }

    const impactedNgos = new Set<string>();
    for (const claim of Object.values(draft.donationClaims)) {
      if (claim.listingId === listingId || claim.batchId === listing.batchId) {
        impactedNgos.add(claim.ngoOwnerId);
      }
    }
    for (const offer of Object.values(draft.donationOffers)) {
      if (
        offer.foodListingIds.includes(listingId) ||
        offer.batchAllocations.some((b) => b.batchId === listing.batchId)
      ) {
        if (offer.status === 'PENDING' || offer.status === 'ACCEPTED') {
          offer.status = 'CANCELLED';
          offer.updatedAt = now;
        }
        impactedNgos.add(offer.ngoOwnerId);
      }
    }
    for (const ngoOwnerId of impactedNgos) {
      createNotificationInTransaction(draft, {
        recipientUserId: ngoOwnerId,
        recipientRole: 'NGO_PARTNER',
        senderUserId: actor.id,
        type: 'FOOD_RECALL_ALERT',
        title: `URGENT Donation Recall: ${listing.title}`,
        message: `Batch ${listing.batchId} from ${listing.sellerName} has been recalled: ${reason}. Do not distribute.`,
        resourceType: 'LISTING',
        resourceId: listingId,
        actionUrl: '/ngo/offers',
        priority: 'CRITICAL',
        deduplicationKey: `recall_${listingId}_${ngoOwnerId}`,
      });
    }

    notifyAdminsInTransaction(draft, {
      senderUserId: actor.id,
      type: 'FOOD_RECALL_TRIGGERED',
      title: `Food Recall Triggered: ${listing.title}`,
      message: `Batch ${listing.batchId} recalled by ${actor.name}: ${reason}.`,
      resourceType: 'LISTING',
      resourceId: listingId,
      actionUrl: '/admin/safety',
      priority: 'CRITICAL',
      deduplicationKey: `recall_admin_${listingId}`,
    });

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'FOOD_RECALL_TRIGGERED',
      resourceType: 'LISTING',
      resourceId: listingId,
      metadata: { batchId: listing.batchId, reason, notifiedCustomers: impactedCustomers.size },
      timestamp: now,
    });

    return {
      listing,
      batch,
      notifiedCustomerCount: impactedCustomers.size,
    };
  });
}

export function createSafetyComplaint(
  reporter: User,
  input: { orderId?: string; listingId: string; severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'; description: string }
) {
  return dbStore.runTransaction((draft) => {
    const listing = draft.listings[input.listingId];
    if (!listing) {
      throw new AppError(404, 'LISTING_NOT_FOUND', 'Food listing not found');
    }

    const now = nowIso();
    const id = generateId('comp');
    const complaint = {
      id,
      orderId: input.orderId,
      listingId: input.listingId,
      batchId: listing.batchId,
      reporterId: reporter.id,
      severity: input.severity,
      description: input.description,
      status: 'OPEN' as const,
      createdAt: now,
    };
    draft.complaints[id] = complaint;

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: reporter.id,
      actorRole: reporter.role,
      action: 'SAFETY_COMPLAINT_FILED',
      resourceType: 'COMPLAINT',
      resourceId: id,
      metadata: { listingId: input.listingId, severity: input.severity },
      timestamp: now,
    });

    return complaint;
  });
}
