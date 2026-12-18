import { dbStore } from '../../db/localStore.js';
import {
  AppError,
  generateId,
  generateOtp,
  generateSecureToken,
  haversineDistanceKm,
  nowIso,
} from '../../shared/utils.js';
import { DonationClaim, FoodListing, NGOProfile, User } from '../../types/domain.js';
import { recordImpactInTransaction } from '../analytics/analytics.service.js';
import { assertListingIsSafeForAction } from '../foodSafety/foodSafety.service.js';
import { createNotificationInTransaction } from '../notifications/notification.service.js';

export function rankEligibleNgosForListing(listing: FoodListing, ngos: NGOProfile[]) {
  return ngos
    .filter((n) => n.verificationStatus === 'APPROVED' && n.storageCapacityMeals > 0)
    .map((ngo) => {
      const distanceKm = haversineDistanceKm(
        listing.location.lat,
        listing.location.lng,
        ngo.location.lat,
        ngo.location.lng
      );
      let score = Math.max(0, 50 - distanceKm * 3);
      if (ngo.hasTransport) score += 20;
      if (ngo.emergencyNeedActive) score += 20;
      if (ngo.storageCapacityMeals >= listing.availableQuantity) score += 15;
      if (ngo.preferredCategories.some((c) => listing.category.toLowerCase().includes(c.toLowerCase()))) {
        score += 10;
      }
      return { ngo, distanceKm, matchScore: Math.round(score) };
    })
    .sort((a, b) => b.matchScore - a.matchScore);
}

/**
 * Automated Sell-to-Donate Engine.
 * Evaluates listings past their donationCutoffTime (or explicitly triggered)
 * that still have safe, unreserved, un-recalled stock and seller donation consent,
 * and sends targeted alerts to ranked verified NGOs.
 */
export function runSellToDonateEngine(forceListingId?: string, now: Date = new Date()) {
  return dbStore.runTransaction((draft) => {
    const verifiedNgos = Object.values(draft.ngos).filter(
      (n) => n.verificationStatus === 'APPROVED'
    );
    const nowMs = now.getTime();
    const matchedOffers: { listingId: string; title: string; availableQuantity: number; notifiedNgos: string[] }[] = [];

    for (const listing of Object.values(draft.listings)) {
      if (forceListingId && listing.id !== forceListingId) continue;
      if (!listing.donationConsent || listing.availableQuantity <= 0) continue;
      if (listing.status !== 'ACTIVE') continue;

      const batch = draft.batches[listing.batchId];
      if (!batch || batch.status === 'RECALLED' || !batch.isUnservedOnly) continue;
      if (new Date(listing.safeConsumptionDeadline).getTime() <= nowMs) continue;

      const cutoffReached = new Date(listing.donationCutoffTime).getTime() <= nowMs;
      if (!cutoffReached && !forceListingId) continue;

      const ranked = rankEligibleNgosForListing(listing, verifiedNgos).slice(0, 3);
      const notifiedNgos: string[] = [];

      for (const match of ranked) {
        createNotificationInTransaction(draft, {
          recipientUserId: match.ngo.ownerId,
          recipientRole: 'NGO_PARTNER',
          senderUserId: listing.ownerId,
          type: 'NEW_ELIGIBLE_DONATION',
          title: `Surplus Donation Ready: ${listing.title}`,
          message: `${listing.availableQuantity} safe meals available from ${listing.sellerName} (${match.distanceKm} km away). Claim before deadline.`,
          resourceType: 'LISTING',
          resourceId: listing.id,
          actionUrl: '/ngo/available-donations',
          priority: 'HIGH',
          deduplicationKey: `s2d_${listing.id}_${match.ngo.ownerId}`,
          metadata: { listingId: listing.id, matchScore: match.matchScore },
        });
        notifiedNgos.push(match.ngo.organizationName);
      }

      matchedOffers.push({
        listingId: listing.id,
        title: listing.title,
        availableQuantity: listing.availableQuantity,
        notifiedNgos,
      });
    }

    return { matchedOffers, evaluatedAt: nowIso() };
  });
}

export function listEligibleDonations() {
  const state = dbStore.getState();
  const nowMs = Date.now();

  return Object.values(state.listings)
    .filter((l) => {
      const batch = state.batches[l.batchId];
      return (
        l.donationConsent &&
        l.status === 'ACTIVE' &&
        l.availableQuantity > 0 &&
        batch?.status !== 'RECALLED' &&
        batch?.isUnservedOnly === true &&
        new Date(l.safeConsumptionDeadline).getTime() > nowMs
      );
    })
    .map((l) => ({
      ...l,
      isPastDonationCutoff: new Date(l.donationCutoffTime).getTime() <= nowMs,
    }));
}

/**
 * Concurrency-Safe Atomic NGO Donation Claim.
 * Guarantees an NGO cannot claim inventory already reserved/sold to a customer,
 * and expired/recalled food cannot be donated.
 */
export function claimDonationAtomic(listingId: string, actor: User, quantity: number, now: Date = new Date()) {
  if (quantity <= 0) {
    throw new AppError(400, 'INVALID_QUANTITY', 'Donation claim quantity must be positive');
  }

  return dbStore.runTransaction((draft) => {
    const ngo = Object.values(draft.ngos).find((n) => n.ownerId === actor.id);
    if (!ngo) {
      throw new AppError(404, 'NGO_NOT_FOUND', 'NGO profile not found for user');
    }
    if (ngo.verificationStatus !== 'APPROVED' || actor.verificationStatus !== 'APPROVED') {
      throw new AppError(403, 'NGO_NOT_VERIFIED', 'Only verified NGOs can claim food donations');
    }

    const listing = draft.listings[listingId];
    if (!listing) {
      throw new AppError(404, 'LISTING_NOT_FOUND', 'Food listing not found');
    }
    if (!listing.donationConsent) {
      throw new AppError(403, 'DONATION_NOT_CONSENTED', 'Seller has not enabled donations for this listing');
    }

    const batch = draft.batches[listing.batchId];
    assertListingIsSafeForAction(listing, batch, 'DONATE', now);

    if (listing.status !== 'ACTIVE' || listing.availableQuantity < quantity) {
      throw new AppError(
        409,
        'INSUFFICIENT_INVENTORY',
        `Only ${listing.availableQuantity} unreserved unit(s) available for donation`
      );
    }

    const nowStr = nowIso();
    listing.availableQuantity -= quantity;
    listing.donatedQuantity += quantity;
    listing.version += 1;
    listing.updatedAt = nowStr;
    if (listing.availableQuantity === 0) {
      listing.status = listing.soldQuantity > 0 ? 'SOLD_OUT' : 'DONATED';
    }

    const claimId = generateId('claim');
    const qrTokenCode = generateSecureToken('NGO');
    const otp = generateOtp(6);

    draft.pickupTokens[qrTokenCode] = {
      code: qrTokenCode,
      otp,
      type: 'NGO_DONATION',
      referenceId: claimId,
      sellerId: listing.sellerId,
      holderId: ngo.ownerId,
      used: false,
      expiresAt: listing.safeConsumptionDeadline,
      createdAt: nowStr,
    };

    const claim: DonationClaim = {
      id: claimId,
      listingId: listing.id,
      listingTitle: listing.title,
      batchId: listing.batchId,
      sellerId: listing.sellerId,
      sellerOwnerId: listing.ownerId,
      sellerName: listing.sellerName,
      festivalId: listing.festivalId,
      ngoId: ngo.id,
      ngoOwnerId: ngo.ownerId,
      ngoName: ngo.organizationName,
      quantity,
      qrTokenCode,
      otp,
      status: 'CLAIMED',
      claimedAt: nowStr,
      safeConsumptionDeadline: listing.safeConsumptionDeadline,
    };

    draft.donationClaims[claimId] = claim;

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'DONATION_CLAIMED',
      resourceType: 'DONATION_CLAIM',
      resourceId: claimId,
      metadata: { listingId, quantity, ngoId: ngo.id },
      timestamp: nowStr,
    });

    return claim;
  });
}

export function verifyDonationCollection(claimId: string, actor: User, otpOrToken: string) {
  return dbStore.runTransaction((draft) => {
    const claim = draft.donationClaims[claimId];
    if (!claim) throw new AppError(404, 'CLAIM_NOT_FOUND', 'Donation claim not found');

    if (actor.role !== 'ADMIN' && claim.sellerOwnerId !== actor.id) {
      throw new AppError(403, 'FORBIDDEN', 'Only the seller/organizer or Admin can verify NGO collection');
    }

    const token = draft.pickupTokens[claim.qrTokenCode];
    if (!token || token.used) {
      throw new AppError(409, 'TOKEN_ALREADY_USED', 'Donation QR/OTP has already been used');
    }
    if (otpOrToken.trim() !== token.otp && otpOrToken.trim() !== token.code) {
      throw new AppError(400, 'INVALID_OTP', 'Donation verification OTP/token mismatch');
    }

    const now = nowIso();
    token.used = true;
    token.usedAt = now;
    claim.status = 'COLLECTED';
    claim.collectedAt = now;

    recordImpactInTransaction(draft, {
      sourceType: 'DONATION',
      sourceId: claim.id,
      channel: 'DONATED',
      sellerId: claim.sellerId,
      festivalId: claim.festivalId,
      ngoId: claim.ngoId,
      mealsRescued: claim.quantity,
      customerSavingsInr: 0,
      sellerRecoveredInr: 0,
    });

    return claim;
  });
}
