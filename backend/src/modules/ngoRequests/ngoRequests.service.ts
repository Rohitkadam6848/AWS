import { config } from '../../config/env.js';
import { DatabaseState, dbStore } from '../../db/localStore.js';
import { emitToRoom } from '../../realtime/eventBus.js';
import {
  AppError,
  generateId,
  generateOtp,
  generateSecureToken,
  haversineDistanceKm,
  minutesBetween,
  nowIso,
} from '../../shared/utils.js';
import {
  BatchAllocation,
  DietaryType,
  DonationFulfillmentMethod,
  DonationOffer,
  FoodListing,
  FoodRequest,
  GeoLocation,
  NGOProfile,
  StorageCondition,
  User,
} from '../../types/domain.js';
import { recordImpactInTransaction } from '../analytics/analytics.service.js';
import { assertListingIsSafeForAction } from '../foodSafety/foodSafety.service.js';
import {
  createNotificationInTransaction,
  notifyAdminsInTransaction,
} from '../notifications/notification.service.js';

function isDietaryCompatible(
  offered: DietaryType,
  requested: DietaryType | 'ANY'
): boolean {
  if (requested === 'ANY') return true;
  if (requested === 'VEG') return offered === 'VEG' || offered === 'VEGAN' || offered === 'JAIN';
  if (requested === 'VEGAN') return offered === 'VEGAN';
  if (requested === 'JAIN') return offered === 'JAIN';
  return offered === requested;
}

function hasRestrictedAllergen(allergens: string[], restrictions: string[]): boolean {
  if (!restrictions.length || !allergens.length) return false;
  const restrictedSet = new Set(restrictions.map((r) => r.trim().toLowerCase()));
  return allergens.some((a) => restrictedSet.has(a.trim().toLowerCase()));
}

function getSellerLocationAndMeta(
  draft: DatabaseState,
  actor: User,
  sellerId?: string
): {
  sellerId: string;
  sellerOwnerId: string;
  sellerName: string;
  sellerType: 'RESTAURANT' | 'FESTIVAL';
  location: GeoLocation;
  donationConsent: boolean;
  verified: boolean;
} {
  if (actor.role === 'FESTIVAL_ORGANIZER') {
    const fest = sellerId
      ? draft.festivals[sellerId]
      : Object.values(draft.festivals).find((f) => f.organizerId === actor.id);
    if (!fest) throw new AppError(404, 'FESTIVAL_NOT_FOUND', 'Festival profile not found');
    if (fest.organizerId !== actor.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this festival');
    }
    return {
      sellerId: fest.id,
      sellerOwnerId: fest.organizerId,
      sellerName: fest.name,
      sellerType: 'FESTIVAL',
      location: fest.location,
      donationConsent: true,
      verified: fest.verificationStatus === 'APPROVED' && actor.verificationStatus === 'APPROVED',
    };
  }

  const rest = sellerId
    ? draft.restaurants[sellerId]
    : Object.values(draft.restaurants).find((r) => r.ownerId === actor.id);
  if (!rest) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant profile not found');
  if (rest.ownerId !== actor.id && actor.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'You do not own this restaurant');
  }
  return {
    sellerId: rest.id,
    sellerOwnerId: rest.ownerId,
    sellerName: rest.name,
    sellerType: 'RESTAURANT',
    location: rest.location,
    donationConsent: rest.donationConsent,
    verified: rest.verificationStatus === 'APPROVED' && actor.verificationStatus === 'APPROVED',
  };
}

export interface CreateFoodRequestInput {
  title: string;
  description: string;
  beneficiaryCount: number;
  requestedMealQuantity: number;
  foodCategory: string;
  dietaryPreference: DietaryType | 'ANY';
  allergenRestrictions?: string[];
  urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  requiredBefore: string;
  collectionAddress: string;
  city?: string;
  area: string;
  latitude?: number;
  longitude?: number;
  maximumCollectionDistance?: number;
  storageCapacity?: number;
  storageConditions?: StorageCondition[];
  transportationAvailable: boolean;
  preferredFulfillmentMethod: DonationFulfillmentMethod;
  contactPreference?: string;
}

export function createFoodRequest(actor: User, input: CreateFoodRequestInput) {
  return dbStore.runTransaction((draft) => {
    const ngo = Object.values(draft.ngos).find((n) => n.ownerId === actor.id);
    if (!ngo) {
      throw new AppError(404, 'NGO_NOT_FOUND', 'NGO profile not found for your account');
    }
    if (ngo.verificationStatus !== 'APPROVED' || actor.verificationStatus !== 'APPROVED') {
      throw new AppError(403, 'NGO_NOT_VERIFIED', 'Only verified NGOs can publish food requests');
    }

    const requiredMs = new Date(input.requiredBefore).getTime();
    if (Number.isNaN(requiredMs) || requiredMs <= Date.now()) {
      throw new AppError(400, 'INVALID_DEADLINE', 'Required-before deadline must be in the future');
    }
    if (input.requestedMealQuantity <= 0 || input.beneficiaryCount <= 0) {
      throw new AppError(400, 'INVALID_QUANTITY', 'Meal quantity and beneficiary count must be positive');
    }
    const effectiveStorage = input.storageCapacity ?? ngo.storageCapacityMeals;
    if (effectiveStorage > 0 && input.requestedMealQuantity > effectiveStorage * 2) {
      throw new AppError(
        400,
        'STORAGE_EXCEEDED',
        `Requested meals (${input.requestedMealQuantity}) far exceed declared storage capacity (${effectiveStorage})`
      );
    }

    const now = nowIso();
    const requestId = generateId('reqf');
    const foodRequest: FoodRequest = {
      id: requestId,
      ngoId: ngo.id,
      ngoName: ngo.organizationName,
      ngoVerified: true,
      createdBy: actor.id,
      title: input.title.trim(),
      description: input.description.trim(),
      beneficiaryCount: input.beneficiaryCount,
      requestedMealQuantity: input.requestedMealQuantity,
      committedMealQuantity: 0,
      receivedMealQuantity: 0,
      remainingUncommittedQuantity: input.requestedMealQuantity,
      foodCategory: input.foodCategory,
      dietaryPreference: input.dietaryPreference,
      allergenRestrictions: input.allergenRestrictions || [],
      urgencyLevel: input.urgencyLevel,
      requiredBefore: input.requiredBefore,
      collectionAddress: input.collectionAddress,
      city: input.city || ngo.location.city || 'Pune',
      area: input.area || ngo.location.area,
      latitude: input.latitude ?? ngo.location.lat,
      longitude: input.longitude ?? ngo.location.lng,
      maximumCollectionDistance: input.maximumCollectionDistance ?? 15,
      storageCapacity: effectiveStorage,
      storageConditions: input.storageConditions?.length
        ? input.storageConditions
        : ['HOT_HOLD', 'AMBIENT'],
      transportationAvailable: input.transportationAvailable,
      preferredFulfillmentMethod: input.preferredFulfillmentMethod,
      contactPreference: input.contactPreference || 'IN_APP_NOTIFICATION',
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    draft.foodRequests[requestId] = foodRequest;

    // Intelligent Matching: notify ONLY eligible nearby sellers (deduplicated)
    notifyEligibleSellersForRequestInTransaction(draft, foodRequest, ngo);

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'NGO_FOOD_REQUEST_CREATED',
      resourceType: 'FOOD_REQUEST',
      resourceId: requestId,
      metadata: { requestedMealQuantity: foodRequest.requestedMealQuantity, ngoId: ngo.id },
      timestamp: now,
    });

    return foodRequest;
  });
}

function notifyEligibleSellersForRequestInTransaction(
  draft: DatabaseState,
  req: FoodRequest,
  ngo: NGOProfile
) {
  const notifiedOwnerIds = new Set<string>();
  const nowMs = Date.now();

  const candidateSellers: {
    ownerId: string;
    role: 'RESTAURANT_PARTNER' | 'FESTIVAL_ORGANIZER';
    name: string;
    location: GeoLocation;
    eligibleMeals: number;
  }[] = [];

  for (const rest of Object.values(draft.restaurants)) {
    if (rest.verificationStatus !== 'APPROVED' || !rest.donationConsent) continue;
    const owner = draft.users[rest.ownerId];
    if (!owner || owner.verificationStatus !== 'APPROVED') continue;

    const matchingListings = Object.values(draft.listings).filter((l) => {
      if (l.sellerId !== rest.id || l.status !== 'ACTIVE' || l.availableQuantity <= 0) return false;
      const batch = draft.batches[l.batchId];
      if (!batch || batch.status === 'RECALLED' || !batch.isUnservedOnly) return false;
      if (new Date(l.safeConsumptionDeadline).getTime() <= nowMs) return false;
      if (!isDietaryCompatible(l.dietaryType, req.dietaryPreference)) return false;
      if (hasRestrictedAllergen(l.allergens, req.allergenRestrictions)) return false;
      return true;
    });

    const eligibleMeals = matchingListings.reduce((s, l) => s + l.availableQuantity, 0);
    candidateSellers.push({
      ownerId: rest.ownerId,
      role: 'RESTAURANT_PARTNER',
      name: rest.name,
      location: rest.location,
      eligibleMeals,
    });
  }

  for (const fest of Object.values(draft.festivals)) {
    if (fest.verificationStatus !== 'APPROVED') continue;
    const owner = draft.users[fest.organizerId];
    if (!owner || owner.verificationStatus !== 'APPROVED') continue;
    const matchingListings = Object.values(draft.listings).filter((l) => {
      if (l.festivalId !== fest.id || l.status !== 'ACTIVE' || l.availableQuantity <= 0) return false;
      const batch = draft.batches[l.batchId];
      if (!batch || batch.status === 'RECALLED' || !batch.isUnservedOnly) return false;
      if (new Date(l.safeConsumptionDeadline).getTime() <= nowMs) return false;
      if (!isDietaryCompatible(l.dietaryType, req.dietaryPreference)) return false;
      if (hasRestrictedAllergen(l.allergens, req.allergenRestrictions)) return false;
      return true;
    });
    const eligibleMeals = matchingListings.reduce((s, l) => s + l.availableQuantity, 0);
    if (eligibleMeals > 0) {
      candidateSellers.push({
        ownerId: fest.organizerId,
        role: 'FESTIVAL_ORGANIZER',
        name: fest.name,
        location: fest.location,
        eligibleMeals,
      });
    }
  }

  for (const seller of candidateSellers) {
    if (notifiedOwnerIds.has(seller.ownerId)) continue;
    const distKm = haversineDistanceKm(
      seller.location.lat,
      seller.location.lng,
      req.latitude,
      req.longitude
    );
    if (distKm > req.maximumCollectionDistance) continue;
    // Notify sellers who either have matching surplus or are within 8 km verified radius
    if (seller.eligibleMeals === 0 && distKm > 8) continue;

    notifiedOwnerIds.add(seller.ownerId);
    createNotificationInTransaction(draft, {
      recipientUserId: seller.ownerId,
      recipientRole: seller.role,
      senderUserId: ngo.ownerId,
      type: 'NGO_FOOD_REQUEST_CREATED',
      title: `NGO Meal Request: ${req.title}`,
      message: `${req.ngoName} (${distKm} km away) needs ${req.requestedMealQuantity} ${req.dietaryPreference} meals before ${new Date(req.requiredBefore).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
      resourceType: 'FOOD_REQUEST',
      resourceId: req.id,
      actionUrl: seller.role === 'FESTIVAL_ORGANIZER' ? '/festival/ngo-requests' : '/restaurant/ngo-requests',
      priority: req.urgencyLevel === 'CRITICAL' || req.urgencyLevel === 'HIGH' ? 'HIGH' : 'MEDIUM',
      deduplicationKey: `ngo_req_${req.id}_${seller.ownerId}`,
      metadata: { requestId: req.id, distanceKm: distKm, eligibleMeals: seller.eligibleMeals },
    });
  }
}

export function listNgoOwnFoodRequests(actor: User) {
  const state = dbStore.getState();
  const ngo = Object.values(state.ngos).find((n) => n.ownerId === actor.id);
  if (!ngo && actor.role !== 'ADMIN') {
    throw new AppError(404, 'NGO_NOT_FOUND', 'NGO profile not found');
  }
  return Object.values(state.foodRequests)
    .filter((r) => actor.role === 'ADMIN' || r.ngoId === ngo!.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getFoodRequestById(requestId: string, actor: User) {
  const state = dbStore.getState();
  const req = state.foodRequests[requestId];
  if (!req) throw new AppError(404, 'FOOD_REQUEST_NOT_FOUND', 'NGO food request not found');
  if (
    actor.role === 'NGO_PARTNER' &&
    req.createdBy !== actor.id
  ) {
    throw new AppError(403, 'FORBIDDEN', 'You can only view your own NGO requests');
  }
  if (actor.role === 'CUSTOMER' || actor.role === 'DELIVERY_PARTNER') {
    throw new AppError(403, 'FORBIDDEN', 'Not authorized to view NGO food requests');
  }

  const offers = Object.values(state.donationOffers).filter((o) => {
    if (o.requestId !== req.id) return false;
    if (actor.role === 'ADMIN' || actor.role === 'NGO_PARTNER') return true;
    return o.sellerOwnerId === actor.id;
  });

  // Never expose private beneficiary PII to sellers
  const sanitizedReq =
    actor.role === 'RESTAURANT_PARTNER' || actor.role === 'FESTIVAL_ORGANIZER'
      ? { ...req, contactPreference: 'IN_APP_VERIFIED_ONLY' }
      : req;

  return { request: sanitizedReq, offers };
}

export function updateFoodRequest(
  requestId: string,
  actor: User,
  patch: Partial<Pick<CreateFoodRequestInput, 'title' | 'description' | 'urgencyLevel' | 'requiredBefore' | 'requestedMealQuantity'>>
) {
  return dbStore.runTransaction((draft) => {
    const req = draft.foodRequests[requestId];
    if (!req) throw new AppError(404, 'FOOD_REQUEST_NOT_FOUND', 'NGO food request not found');
    if (req.createdBy !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only the owning NGO can update this request');
    }
    if (['FULFILLED', 'CANCELLED', 'EXPIRED'].includes(req.status)) {
      throw new AppError(409, 'INVALID_STATE', `Cannot update request in status ${req.status}`);
    }

    if (patch.requestedMealQuantity !== undefined) {
      if (patch.requestedMealQuantity < req.committedMealQuantity) {
        throw new AppError(
          409,
          'BELOW_COMMITTED',
          `Requested quantity cannot be lower than already committed ${req.committedMealQuantity} meals`
        );
      }
      req.requestedMealQuantity = patch.requestedMealQuantity;
      req.remainingUncommittedQuantity = req.requestedMealQuantity - req.committedMealQuantity;
      if (req.remainingUncommittedQuantity === 0 && req.committedMealQuantity > 0) {
        req.status = 'FULLY_COMMITTED';
      } else if (req.committedMealQuantity > 0) {
        req.status = 'PARTIALLY_COMMITTED';
      } else {
        req.status = 'OPEN';
      }
    }
    if (patch.title) req.title = patch.title.trim();
    if (patch.description) req.description = patch.description.trim();
    if (patch.urgencyLevel) req.urgencyLevel = patch.urgencyLevel;
    if (patch.requiredBefore) req.requiredBefore = patch.requiredBefore;

    req.version += 1;
    req.updatedAt = nowIso();
    return req;
  });
}

export function cancelFoodRequest(requestId: string, actor: User, reason?: string) {
  return dbStore.runTransaction((draft) => {
    const req = draft.foodRequests[requestId];
    if (!req) throw new AppError(404, 'FOOD_REQUEST_NOT_FOUND', 'NGO food request not found');
    if (req.createdBy !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only the owning NGO can cancel this request');
    }
    if (req.status === 'FULFILLED' || req.status === 'CANCELLED') {
      throw new AppError(409, 'INVALID_STATE', `Cannot cancel request in status ${req.status}`);
    }

    const now = nowIso();
    req.status = 'CANCELLED';
    req.updatedAt = now;
    req.version += 1;

    // Cancel any open/pending offers on this request and safely release non-expired reservations
    for (const offer of Object.values(draft.donationOffers)) {
      if (offer.requestId !== req.id) continue;
      if (offer.status === 'PENDING') {
        offer.status = 'CANCELLED';
        offer.updatedAt = now;
      } else if (offer.status === 'ACCEPTED' || offer.status === 'READY_FOR_PICKUP') {
        releaseOfferReservationsInTransaction(draft, offer, 'CANCELLED', reason || 'NGO cancelled food request');
      }
    }

    return req;
  });
}

export interface SellerRequestFilters {
  area?: string;
  urgency?: string;
  dietaryPreference?: string;
  foodCategory?: string;
  fulfillmentMethod?: string;
  maxDistanceKm?: number;
  minQuantity?: number;
  status?: string;
  sort?: 'URGENCY' | 'DISTANCE' | 'REMAINING';
}

export function discoverNgoRequestsForSeller(actor: User, filters: SellerRequestFilters = {}) {
  const state = dbStore.getState();
  const sellerMeta = getSellerLocationAndMeta(state, actor);
  if (!sellerMeta.verified && actor.role !== 'ADMIN') {
    throw new AppError(403, 'PARTNER_NOT_VERIFIED', 'Only verified partners can view NGO requests');
  }

  const nowMs = Date.now();
  const urgencyRank = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

  const sellerListings = Object.values(state.listings).filter((l) => {
    const batch = state.batches[l.batchId];
    return (
      l.ownerId === actor.id &&
      l.status === 'ACTIVE' &&
      l.availableQuantity > 0 &&
      l.donationConsent &&
      batch?.status !== 'RECALLED' &&
      batch?.isUnservedOnly &&
      new Date(l.safeConsumptionDeadline).getTime() > nowMs
    );
  });

  const results = Object.values(state.foodRequests)
    .filter((r) => {
      if (new Date(r.requiredBefore).getTime() <= nowMs) return false;
      if (filters.status) {
        if (r.status !== filters.status) return false;
      } else if (r.status !== 'OPEN' && r.status !== 'PARTIALLY_COMMITTED') {
        return false;
      }
      if (r.remainingUncommittedQuantity <= 0) return false;
      if (filters.area && !r.area.toLowerCase().includes(filters.area.toLowerCase())) return false;
      if (filters.urgency && r.urgencyLevel !== filters.urgency) return false;
      if (filters.dietaryPreference && r.dietaryPreference !== filters.dietaryPreference) return false;
      if (filters.foodCategory && !r.foodCategory.toLowerCase().includes(filters.foodCategory.toLowerCase())) {
        return false;
      }
      if (filters.fulfillmentMethod && r.preferredFulfillmentMethod !== filters.fulfillmentMethod) {
        return false;
      }
      if (filters.minQuantity && r.remainingUncommittedQuantity < filters.minQuantity) return false;
      return true;
    })
    .map((r) => {
      const distanceKm = haversineDistanceKm(
        sellerMeta.location.lat,
        sellerMeta.location.lng,
        r.latitude,
        r.longitude
      );
      const matchingSurplus = sellerListings.filter(
        (l) =>
          isDietaryCompatible(l.dietaryType, r.dietaryPreference) &&
          !hasRestrictedAllergen(l.allergens, r.allergenRestrictions)
      );
      const eligibleSurplusMeals = matchingSurplus.reduce((s, l) => s + l.availableQuantity, 0);

      // Transparent rule-based matching score
      let matchScore = Math.max(0, 45 - distanceKm * 2.5);
      const matchReasons: string[] = [];
      if (distanceKm <= r.maximumCollectionDistance) {
        matchReasons.push(`Within ${r.maximumCollectionDistance} km collection radius (${distanceKm} km)`);
      }
      if (eligibleSurplusMeals > 0) {
        matchScore += Math.min(30, eligibleSurplusMeals);
        matchReasons.push(
          `Your kitchen has ${eligibleSurplusMeals} eligible ${r.dietaryPreference} surplus meals`
        );
      }
      if (r.urgencyLevel === 'CRITICAL' || r.urgencyLevel === 'HIGH') {
        matchScore += 15;
        matchReasons.push(`${r.urgencyLevel} urgency before ${new Date(r.requiredBefore).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
      }
      if (r.transportationAvailable) {
        matchScore += 5;
        matchReasons.push('NGO transport available for pickup');
      }

      return {
        ...r,
        contactPreference: 'IN_APP_VERIFIED_ONLY',
        distanceKm,
        remainingMinutes: Math.max(0, Math.round(minutesBetween(nowIso(), r.requiredBefore))),
        eligibleSurplusMeals,
        matchScore: Math.round(matchScore),
        matchReasons,
      };
    })
    .filter((item) => {
      const maxDist = filters.maxDistanceKm ?? item.maximumCollectionDistance;
      return item.distanceKm <= maxDist;
    });

  results.sort((a, b) => {
    if (filters.sort === 'DISTANCE') return a.distanceKm - b.distanceKm;
    if (filters.sort === 'REMAINING') return b.remainingUncommittedQuantity - a.remainingUncommittedQuantity;
    const uDiff = urgencyRank[b.urgencyLevel] - urgencyRank[a.urgencyLevel];
    if (uDiff !== 0) return uDiff;
    return b.matchScore - a.matchScore;
  });

  return results;
}

export interface CreateDonationOfferInput {
  requestId: string;
  sellerId?: string;
  foodListingIds?: string[];
  batchAllocations?: BatchAllocation[];
  offeredQuantity: number;
  foodDescription: string;
  dietaryType: DietaryType;
  preparedAt: string;
  storageCondition: StorageCondition;
  ingredients: string[];
  allergens?: string[];
  packagingInfo: string;
  safeConsumptionDeadline: string;
  latestPickupTime: string;
  fulfillmentMethod: DonationFulfillmentMethod;
  isUnservedOnly: boolean;
  idempotencyKey?: string;
}

/**
 * Seller creates a DonationOffer responding to an NGO FoodRequest.
 * Pending offers DO NOT permanently deduct inventory; they validate safety,
 * dietary compatibility, and live capacity before awaiting NGO acceptance.
 */
export function createDonationOffer(actor: User, input: CreateDonationOfferInput) {
  if (!input.isUnservedOnly) {
    throw new AppError(400, 'PROHIBITED_FOOD', 'Previously served leftovers cannot be donated');
  }
  if (input.offeredQuantity <= 0) {
    throw new AppError(400, 'INVALID_QUANTITY', 'Offered meal quantity must be positive');
  }
  if (!input.ingredients.length || !input.packagingInfo.trim()) {
    throw new AppError(400, 'MISSING_SAFETY_METADATA', 'Ingredients and packaging info are mandatory');
  }

  const now = new Date();
  const safeDeadlineMs = new Date(input.safeConsumptionDeadline).getTime();
  const pickupDeadlineMs = new Date(input.latestPickupTime).getTime();
  if (Number.isNaN(safeDeadlineMs) || safeDeadlineMs <= now.getTime()) {
    throw new AppError(400, 'FOOD_EXPIRED', 'Safe consumption deadline must be in the future');
  }
  if (Number.isNaN(pickupDeadlineMs) || pickupDeadlineMs > safeDeadlineMs) {
    throw new AppError(400, 'INVALID_PICKUP_TIME', 'Latest pickup time cannot exceed safety deadline');
  }

  const idemKey = input.idempotencyKey || generateId('offer_idem');

  return dbStore.runTransaction((draft) => {
    const existingOffer = Object.values(draft.donationOffers).find(
      (o) => o.idempotencyKey === idemKey && o.sellerOwnerId === actor.id
    );
    if (existingOffer) {
      return { offer: existingOffer, deduplicated: true };
    }

    const sellerMeta = getSellerLocationAndMeta(draft, actor, input.sellerId);
    if (!sellerMeta.verified && actor.role !== 'ADMIN') {
      throw new AppError(403, 'PARTNER_NOT_VERIFIED', 'Only verified partners can submit donation offers');
    }

    const req = draft.foodRequests[input.requestId];
    if (!req) throw new AppError(404, 'FOOD_REQUEST_NOT_FOUND', 'NGO food request not found');
    if (req.status !== 'OPEN' && req.status !== 'PARTIALLY_COMMITTED') {
      throw new AppError(409, 'REQUEST_NOT_OPEN', `NGO request is ${req.status}`);
    }
    if (new Date(req.requiredBefore).getTime() <= now.getTime()) {
      throw new AppError(409, 'REQUEST_EXPIRED', 'NGO food request has expired');
    }
    if (input.offeredQuantity > req.remainingUncommittedQuantity) {
      throw new AppError(
        409,
        'EXCEEDS_REMAINING_REQUIREMENT',
        `Offered quantity (${input.offeredQuantity}) exceeds remaining NGO requirement (${req.remainingUncommittedQuantity})`
      );
    }

    if (!isDietaryCompatible(input.dietaryType, req.dietaryPreference)) {
      throw new AppError(
        400,
        'DIETARY_MISMATCH',
        `Offered ${input.dietaryType} food does not match NGO preference (${req.dietaryPreference})`
      );
    }
    if (hasRestrictedAllergen(input.allergens || [], req.allergenRestrictions)) {
      throw new AppError(
        400,
        'ALLERGEN_CONFLICT',
        'Offered food contains an allergen restricted by this NGO request'
      );
    }

    const listingIds: string[] = [];
    const batchAllocations: BatchAllocation[] = [];

    if (input.batchAllocations?.length) {
      let totalAllocated = 0;
      for (const alloc of input.batchAllocations) {
        if (alloc.listingId) {
          const listing = draft.listings[alloc.listingId];
          if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', `Listing ${alloc.listingId} not found`);
          if (listing.ownerId !== actor.id && actor.role !== 'ADMIN') {
            throw new AppError(403, 'FORBIDDEN', 'You do not own the referenced food listing');
          }
          const batch = draft.batches[listing.batchId];
          assertListingIsSafeForAction(listing, batch, 'DONATE', now);
          if (listing.availableQuantity < alloc.quantity) {
            throw new AppError(
              409,
              'INSUFFICIENT_INVENTORY',
              `Only ${listing.availableQuantity} unreserved meals available in ${listing.title}`
            );
          }
          listingIds.push(listing.id);
          batchAllocations.push({ listingId: listing.id, batchId: listing.batchId, quantity: alloc.quantity });
          totalAllocated += alloc.quantity;
        }
      }
      if (totalAllocated !== input.offeredQuantity) {
        throw new AppError(
          400,
          'ALLOCATION_MISMATCH',
          'Sum of batch allocations must match offeredQuantity'
        );
      }
    } else if (input.foodListingIds?.length) {
      const listing = draft.listings[input.foodListingIds[0]];
      if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
      if (listing.ownerId !== actor.id && actor.role !== 'ADMIN') {
        throw new AppError(403, 'FORBIDDEN', 'You do not own this food listing');
      }
      const batch = draft.batches[listing.batchId];
      assertListingIsSafeForAction(listing, batch, 'DONATE', now);
      if (listing.availableQuantity < input.offeredQuantity) {
        throw new AppError(
          409,
          'INSUFFICIENT_INVENTORY',
          `Only ${listing.availableQuantity} unreserved meals available in ${listing.title}`
        );
      }
      listingIds.push(listing.id);
      batchAllocations.push({
        listingId: listing.id,
        batchId: listing.batchId,
        quantity: input.offeredQuantity,
      });
    } else {
      // Freshly prepared dedicated donation batch
      const batchId = generateId('batch');
      const nowStr = nowIso();
      draft.batches[batchId] = {
        id: batchId,
        sellerId: sellerMeta.sellerId,
        sellerType: sellerMeta.sellerType,
        preparedAt: input.preparedAt,
        storageCondition: input.storageCondition,
        packagingInfo: input.packagingInfo,
        ingredients: input.ingredients,
        allergens: input.allergens || [],
        isUnservedOnly: true,
        status: 'ACTIVE',
        createdAt: nowStr,
        updatedAt: nowStr,
      };
      batchAllocations.push({ batchId, quantity: input.offeredQuantity });
    }

    const nowStr = nowIso();
    const offerId = generateId('offer');
    const offer: DonationOffer = {
      id: offerId,
      requestId: req.id,
      ngoId: req.ngoId,
      ngoOwnerId: req.createdBy,
      ngoName: req.ngoName,
      sellerId: sellerMeta.sellerId,
      sellerOwnerId: sellerMeta.sellerOwnerId,
      sellerName: sellerMeta.sellerName,
      sellerType: sellerMeta.sellerType,
      foodListingIds: listingIds,
      batchAllocations,
      offeredQuantity: input.offeredQuantity,
      acceptedQuantity: 0,
      fulfilledQuantity: 0,
      foodDescription: input.foodDescription.trim(),
      dietaryType: input.dietaryType,
      preparedAt: input.preparedAt,
      storageCondition: input.storageCondition,
      ingredients: input.ingredients,
      allergens: input.allergens || [],
      packagingInfo: input.packagingInfo,
      safeConsumptionDeadline: input.safeConsumptionDeadline,
      latestPickupTime: input.latestPickupTime,
      fulfillmentMethod: input.fulfillmentMethod,
      offerExpiresAt: input.latestPickupTime,
      status: 'PENDING',
      idempotencyKey: idemKey,
      createdAt: nowStr,
      updatedAt: nowStr,
      version: 1,
    };

    draft.donationOffers[offerId] = offer;

    createNotificationInTransaction(draft, {
      recipientUserId: req.createdBy,
      recipientRole: 'NGO_PARTNER',
      senderUserId: actor.id,
      type: 'DONATION_OFFER_RECEIVED',
      title: `New Donation Offer: ${offer.offeredQuantity} meals from ${offer.sellerName}`,
      message: `${offer.sellerName} offered ${offer.offeredQuantity} ${offer.dietaryType} meals for "${req.title}".`,
      resourceType: 'DONATION_OFFER',
      resourceId: offerId,
      actionUrl: '/ngo/offers',
      priority: 'HIGH',
      deduplicationKey: `offer_new_${offerId}`,
      metadata: { offerId, requestId: req.id },
    });

    return { offer, deduplicated: false };
  });
}

export function listDonationOffersForUser(actor: User, requestId?: string) {
  const state = dbStore.getState();
  return Object.values(state.donationOffers)
    .filter((o) => {
      if (requestId && o.requestId !== requestId) return false;
      if (actor.role === 'ADMIN') return true;
      if (actor.role === 'NGO_PARTNER') return o.ngoOwnerId === actor.id;
      return o.sellerOwnerId === actor.id;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getDonationOfferById(offerId: string, actor: User) {
  const state = dbStore.getState();
  const offer = state.donationOffers[offerId];
  if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Donation offer not found');
  const delivery = offer.deliveryId ? state.deliveries[offer.deliveryId] : undefined;
  const isAuthorized =
    actor.role === 'ADMIN' ||
    offer.ngoOwnerId === actor.id ||
    offer.sellerOwnerId === actor.id ||
    delivery?.partnerId === actor.id;
  if (!isAuthorized) {
    throw new AppError(403, 'FORBIDDEN', 'You are not authorized to view this donation offer');
  }
  return { offer, delivery };
}

/**
 * Atomic NGO Offer Acceptance (Full or Partial).
 * Revalidates safety deadlines, recalls, unreserved listing inventory, and remaining NGO requirement,
 * then reserves inventory + commits NGO quantity + creates QR/OTP + optional DeliveryJob in ONE transaction.
 */
export function acceptDonationOfferAtomic(
  offerId: string,
  actor: User,
  input: { acceptQuantity?: number; scheduledCollectionAt?: string; idempotencyKey?: string } = {},
  now: Date = new Date()
) {
  return dbStore.runTransaction((draft) => {
    const offer = draft.donationOffers[offerId];
    if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Donation offer not found');

    if (offer.ngoOwnerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only the requesting NGO can accept this offer');
    }

    if (offer.status !== 'PENDING') {
      if (
        input.idempotencyKey &&
        offer.status === 'ACCEPTED'
      ) {
        return { offer, request: draft.foodRequests[offer.requestId], deduplicated: true };
      }
      throw new AppError(409, 'OFFER_NOT_PENDING', `Offer is already in status ${offer.status}`);
    }

    const req = draft.foodRequests[offer.requestId];
    if (!req) throw new AppError(404, 'FOOD_REQUEST_NOT_FOUND', 'Associated NGO request not found');
    if (req.status !== 'OPEN' && req.status !== 'PARTIALLY_COMMITTED') {
      throw new AppError(409, 'REQUEST_CLOSED', `Request is ${req.status}`);
    }
    if (new Date(req.requiredBefore).getTime() <= now.getTime()) {
      throw new AppError(409, 'REQUEST_EXPIRED', 'Request required-before deadline has passed');
    }

    if (new Date(offer.safeConsumptionDeadline).getTime() <= now.getTime()) {
      offer.status = 'EXPIRED';
      offer.updatedAt = nowIso();
      throw new AppError(409, 'FOOD_EXPIRED', 'Offered food has passed its safe consumption deadline');
    }

    const acceptQty = input.acceptQuantity ?? offer.offeredQuantity;
    if (acceptQty <= 0 || acceptQty > offer.offeredQuantity) {
      throw new AppError(
        400,
        'INVALID_ACCEPT_QUANTITY',
        `Accept quantity must be between 1 and ${offer.offeredQuantity}`
      );
    }
    if (acceptQty > req.remainingUncommittedQuantity) {
      throw new AppError(
        409,
        'EXCEEDS_REMAINING_REQUIREMENT',
        `Cannot accept ${acceptQty} meals; only ${req.remainingUncommittedQuantity} remaining for this request`
      );
    }

    // Revalidate and atomically deduct from linked food listings / batches
    let remainingToAllocate = acceptQty;
    for (const alloc of offer.batchAllocations) {
      const batch = draft.batches[alloc.batchId];
      if (!batch || batch.status === 'RECALLED' || !batch.isUnservedOnly) {
        throw new AppError(409, 'FOOD_RECALLED', 'Associated food batch is recalled or unsafe');
      }

      if (alloc.listingId) {
        const listing = draft.listings[alloc.listingId];
        if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Allocated listing missing');
        assertListingIsSafeForAction(listing, batch, 'DONATE', now);

        const deduct = Math.min(remainingToAllocate, alloc.quantity);
        if (deduct > 0) {
          if (listing.status !== 'ACTIVE' || listing.availableQuantity < deduct) {
            throw new AppError(
              409,
              'INSUFFICIENT_INVENTORY',
              `Concurrent reservation reduced available meals in ${listing.title} to ${listing.availableQuantity}`
            );
          }
          listing.availableQuantity -= deduct;
          listing.donatedQuantity += deduct;
          listing.version += 1;
          listing.updatedAt = nowIso();
          if (listing.availableQuantity === 0) {
            listing.status = listing.soldQuantity > 0 ? 'SOLD_OUT' : 'DONATED';
          }
          alloc.quantity = deduct;
          remainingToAllocate -= deduct;
        }
      }
    }

    const nowStr = nowIso();
    req.committedMealQuantity += acceptQty;
    req.remainingUncommittedQuantity = Math.max(0, req.requestedMealQuantity - req.committedMealQuantity);
    req.status = req.remainingUncommittedQuantity === 0 ? 'FULLY_COMMITTED' : 'PARTIALLY_COMMITTED';
    req.version += 1;
    req.updatedAt = nowStr;

    const qrTokenCode = generateSecureToken('NGO');
    const otp = generateOtp(6);
    draft.pickupTokens[qrTokenCode] = {
      code: qrTokenCode,
      otp,
      type: 'NGO_OFFER',
      referenceId: offer.id,
      sellerId: offer.sellerId,
      holderId: offer.ngoOwnerId,
      used: false,
      expiresAt: offer.safeConsumptionDeadline,
      createdAt: nowStr,
    };

    offer.acceptedQuantity = acceptQty;
    offer.status = 'ACCEPTED';
    offer.qrTokenCode = qrTokenCode;
    offer.otp = otp;
    offer.scheduledCollectionAt = input.scheduledCollectionAt || offer.latestPickupTime;
    offer.version += 1;
    offer.updatedAt = nowStr;

    // Create FeastSave Delivery Job if requested fulfillment uses platform Delivery Partner
    if (offer.fulfillmentMethod === 'FEASTSAVE_DELIVERY_PARTNER') {
      const sellerLoc =
        draft.restaurants[offer.sellerId]?.location ||
        draft.festivals[offer.sellerId]?.location || {
          area: 'Koregaon Park',
          city: 'Pune',
          addressLine: offer.sellerName,
          lat: 18.5362,
          lng: 73.894,
        };
      const distKm = haversineDistanceKm(sellerLoc.lat, sellerLoc.lng, req.latitude, req.longitude);
      const estMins = Math.max(15, Math.ceil((distKm / config.delivery.avgSpeedKmh) * 60 * 1.2) + 12);

      const deliveryId = generateId('del');
      draft.deliveries[deliveryId] = {
        id: deliveryId,
        orderId: offer.id,
        offerId: offer.id,
        jobType: 'DONATION_OFFER',
        sellerId: offer.sellerId,
        sellerName: offer.sellerName,
        customerId: offer.ngoOwnerId,
        customerName: offer.ngoName,
        pickupLocation: sellerLoc,
        dropLocation: {
          area: req.area,
          city: req.city,
          addressLine: req.collectionAddress,
          lat: req.latitude,
          lng: req.longitude,
        },
        safeDeadline: offer.safeConsumptionDeadline,
        estimatedMinutes: estMins,
        distanceKm: distKm,
        payoutInr: Math.max(40, Math.round(config.delivery.baseFeeInr + distKm * config.delivery.perKmFeeInr)),
        pickupOtp: generateOtp(4),
        deliveryOtp: otp,
        status: 'AVAILABLE',
        createdAt: nowStr,
        updatedAt: nowStr,
      };
      offer.deliveryId = deliveryId;
    }

    // Notifications
    createNotificationInTransaction(draft, {
      recipientUserId: offer.sellerOwnerId,
      recipientRole: offer.sellerType === 'FESTIVAL' ? 'FESTIVAL_ORGANIZER' : 'RESTAURANT_PARTNER',
      senderUserId: actor.id,
      type: offer.sellerType === 'FESTIVAL' ? 'DONATION_ACCEPTED' : 'DONATION_OFFER_ACCEPTED',
      title: `Donation Offer Accepted (${acceptQty} meals)`,
      message: `${offer.ngoName} accepted ${acceptQty} meals for "${req.title}". Fulfillment: ${offer.fulfillmentMethod}.`,
      resourceType: 'DONATION_OFFER',
      resourceId: offer.id,
      priority: 'HIGH',
      deduplicationKey: `offer_acc_seller_${offer.id}`,
    });

    createNotificationInTransaction(draft, {
      recipientUserId: offer.ngoOwnerId,
      recipientRole: 'NGO_PARTNER',
      type:
        req.status === 'FULLY_COMMITTED'
          ? 'FOOD_REQUEST_FULLY_COMMITTED'
          : 'FOOD_REQUEST_PARTIALLY_COMMITTED',
      title:
        req.status === 'FULLY_COMMITTED'
          ? `Food Request Fully Committed (${req.requestedMealQuantity} meals)`
          : `Request Partially Committed (${req.committedMealQuantity}/${req.requestedMealQuantity})`,
      message: `${offer.sellerName} committed ${acceptQty} meals. Single-use QR/OTP: ${otp}.`,
      resourceType: 'FOOD_REQUEST',
      resourceId: req.id,
      actionUrl: '/ngo/offers',
      priority: 'HIGH',
      deduplicationKey: `req_commit_${req.id}_${offer.id}`,
    });

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'DONATION_OFFER_ACCEPTED',
      resourceType: 'DONATION_OFFER',
      resourceId: offer.id,
      metadata: { requestId: req.id, acceptQty, requestStatus: req.status },
      timestamp: nowStr,
    });

    return { offer, request: req, deduplicated: false };
  });
}

export function rejectDonationOffer(offerId: string, actor: User, reason?: string) {
  return dbStore.runTransaction((draft) => {
    const offer = draft.donationOffers[offerId];
    if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Donation offer not found');
    if (offer.ngoOwnerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only the NGO can reject this offer');
    }
    if (offer.status !== 'PENDING') {
      throw new AppError(409, 'INVALID_STATE', `Cannot reject offer in status ${offer.status}`);
    }

    const now = nowIso();
    offer.status = 'REJECTED';
    offer.updatedAt = now;
    offer.version += 1;

    createNotificationInTransaction(draft, {
      recipientUserId: offer.sellerOwnerId,
      senderUserId: actor.id,
      type: 'DONATION_OFFER_REJECTED',
      title: `Donation Offer Declined`,
      message: `${offer.ngoName} declined your offer (${reason || 'requirements met elsewhere'}).`,
      resourceType: 'DONATION_OFFER',
      resourceId: offer.id,
      deduplicationKey: `offer_rej_${offer.id}`,
    });

    return offer;
  });
}

export function withdrawDonationOffer(offerId: string, actor: User) {
  return dbStore.runTransaction((draft) => {
    const offer = draft.donationOffers[offerId];
    if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Donation offer not found');
    if (offer.sellerOwnerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Only the seller can withdraw this pending offer');
    }
    if (offer.status !== 'PENDING') {
      throw new AppError(409, 'INVALID_STATE', 'Only PENDING offers can be withdrawn');
    }
    offer.status = 'WITHDRAWN';
    offer.updatedAt = nowIso();
    offer.version += 1;
    return offer;
  });
}

function releaseOfferReservationsInTransaction(
  draft: DatabaseState,
  offer: DonationOffer,
  targetStatus: 'CANCELLED' | 'EXPIRED',
  reason: string
) {
  const now = nowIso();
  const nowMs = Date.now();

  if (offer.acceptedQuantity > 0) {
    const req = draft.foodRequests[offer.requestId];
    if (req && req.status !== 'FULFILLED') {
      req.committedMealQuantity = Math.max(0, req.committedMealQuantity - offer.acceptedQuantity);
      req.remainingUncommittedQuantity = Math.max(
        0,
        req.requestedMealQuantity - req.committedMealQuantity
      );
      if (req.status !== 'CANCELLED' && req.status !== 'EXPIRED') {
        req.status = req.committedMealQuantity > 0 ? 'PARTIALLY_COMMITTED' : 'OPEN';
      }
      req.updatedAt = now;
      req.version += 1;
    }

    // Restore listing inventory ONLY if food is NOT expired and NOT recalled
    for (const alloc of offer.batchAllocations) {
      if (!alloc.listingId) continue;
      const listing = draft.listings[alloc.listingId];
      const batch = draft.batches[alloc.batchId];
      if (!listing || !batch) continue;

      const isSafeToRestore =
        batch.status !== 'RECALLED' &&
        listing.status !== 'RECALLED' &&
        new Date(listing.safeConsumptionDeadline).getTime() > nowMs &&
        new Date(listing.latestPickupTime).getTime() > nowMs;

      if (isSafeToRestore) {
        listing.availableQuantity += alloc.quantity;
        listing.donatedQuantity = Math.max(0, listing.donatedQuantity - alloc.quantity);
        if (listing.status === 'DONATED' || listing.status === 'SOLD_OUT') {
          listing.status = 'ACTIVE';
        }
        listing.version += 1;
        listing.updatedAt = now;
      }
    }
  }

  if (offer.deliveryId && draft.deliveries[offer.deliveryId]) {
    const job = draft.deliveries[offer.deliveryId];
    if (job.status !== 'DELIVERED') {
      job.status = 'CANCELLED';
      job.updatedAt = now;
    }
  }

  offer.status = targetStatus;
  offer.proofNote = reason;
  offer.updatedAt = now;
  offer.version += 1;
}

export function cancelDonationOffer(offerId: string, actor: User, reason?: string) {
  return dbStore.runTransaction((draft) => {
    const offer = draft.donationOffers[offerId];
    if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Donation offer not found');
    const isAllowed =
      actor.role === 'ADMIN' || offer.ngoOwnerId === actor.id || offer.sellerOwnerId === actor.id;
    if (!isAllowed) throw new AppError(403, 'FORBIDDEN', 'Not authorized to cancel this offer');

    if (['COLLECTED', 'DELIVERED', 'CANCELLED', 'REJECTED'].includes(offer.status)) {
      throw new AppError(409, 'INVALID_STATE', `Cannot cancel offer in status ${offer.status}`);
    }

    releaseOfferReservationsInTransaction(
      draft,
      offer,
      'CANCELLED',
      reason || 'Cancelled by participant'
    );

    const otherUserId = actor.id === offer.ngoOwnerId ? offer.sellerOwnerId : offer.ngoOwnerId;
    createNotificationInTransaction(draft, {
      recipientUserId: otherUserId,
      senderUserId: actor.id,
      type: 'DONATION_CANCELLED',
      title: `Donation Offer #${offer.id} Cancelled`,
      message: `${actor.name} cancelled the scheduled donation (${offer.acceptedQuantity || offer.offeredQuantity} meals).`,
      resourceType: 'DONATION_OFFER',
      resourceId: offer.id,
      deduplicationKey: `offer_cancel_${offer.id}`,
    });

    return offer;
  });
}

export function scheduleDonationOffer(
  offerId: string,
  actor: User,
  scheduledCollectionAt: string
) {
  return dbStore.runTransaction((draft) => {
    const offer = draft.donationOffers[offerId];
    if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Donation offer not found');
    if (
      actor.role !== 'ADMIN' &&
      offer.ngoOwnerId !== actor.id &&
      offer.sellerOwnerId !== actor.id
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to schedule collection');
    }
    if (!['ACCEPTED', 'READY_FOR_PICKUP'].includes(offer.status)) {
      throw new AppError(409, 'INVALID_STATE', `Cannot schedule offer in status ${offer.status}`);
    }

    if (new Date(scheduledCollectionAt).getTime() > new Date(offer.safeConsumptionDeadline).getTime()) {
      throw new AppError(
        400,
        'SCHEDULE_EXCEEDS_SAFETY_DEADLINE',
        'Collection schedule cannot exceed food safety deadline'
      );
    }

    const now = nowIso();
    offer.scheduledCollectionAt = scheduledCollectionAt;
    offer.status = 'READY_FOR_PICKUP';
    offer.updatedAt = now;
    offer.version += 1;

    createNotificationInTransaction(draft, {
      recipientUserId: offer.sellerOwnerId,
      senderUserId: actor.id,
      type: 'NGO_COLLECTION_SCHEDULED',
      title: `NGO Collection Scheduled`,
      message: `${offer.ngoName} scheduled collection for ${new Date(scheduledCollectionAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
      resourceType: 'DONATION_OFFER',
      resourceId: offer.id,
      deduplicationKey: `offer_sched_seller_${offer.id}_${scheduledCollectionAt}`,
    });

    createNotificationInTransaction(draft, {
      recipientUserId: offer.ngoOwnerId,
      senderUserId: actor.id,
      type: 'COLLECTION_SCHEDULED',
      title: `Pickup Ready from ${offer.sellerName}`,
      message: `Present QR/OTP ${offer.otp} before ${new Date(offer.latestPickupTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
      resourceType: 'DONATION_OFFER',
      resourceId: offer.id,
      deduplicationKey: `offer_sched_ngo_${offer.id}_${scheduledCollectionAt}`,
    });

    return offer;
  });
}

/**
 * Single-use QR/OTP verification for DonationOffer collection/delivery.
 * Updates offer to COLLECTED/DELIVERED, increments request.receivedMealQuantity,
 * transitions request to FULFILLED when all requested meals are received,
 * and records deterministic ImpactRecord once-only.
 */
export function verifyDonationOfferFulfillment(
  offerId: string,
  actor: User,
  input: { otpOrToken: string; proofNote?: string },
  now: Date = new Date()
) {
  return dbStore.runTransaction((draft) => {
    const offer = draft.donationOffers[offerId];
    if (!offer) throw new AppError(404, 'OFFER_NOT_FOUND', 'Donation offer not found');

    const delivery = offer.deliveryId ? draft.deliveries[offer.deliveryId] : undefined;
    const isAuthorized =
      actor.role === 'ADMIN' ||
      offer.sellerOwnerId === actor.id ||
      offer.ngoOwnerId === actor.id ||
      delivery?.partnerId === actor.id;
    if (!isAuthorized) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to verify this donation collection');
    }

    if (!['ACCEPTED', 'READY_FOR_PICKUP', 'PICKED_UP', 'IN_TRANSIT'].includes(offer.status)) {
      throw new AppError(409, 'INVALID_STATE', `Offer cannot be verified from status ${offer.status}`);
    }

    if (new Date(offer.safeConsumptionDeadline).getTime() <= now.getTime()) {
      throw new AppError(409, 'FOOD_EXPIRED', 'Food safety deadline has passed; unsafe handover blocked');
    }

    for (const alloc of offer.batchAllocations) {
      const batch = draft.batches[alloc.batchId];
      if (batch?.status === 'RECALLED') {
        throw new AppError(409, 'FOOD_RECALLED', 'Recalled food batch cannot be distributed');
      }
    }

    const token = offer.qrTokenCode ? draft.pickupTokens[offer.qrTokenCode] : undefined;
    if (!token || token.used) {
      throw new AppError(409, 'TOKEN_ALREADY_USED', 'Donation QR/OTP token has already been used');
    }
    const candidate = input.otpOrToken.trim();
    if (candidate !== token.otp && candidate !== token.code) {
      throw new AppError(400, 'INVALID_OTP', 'Invalid donation collection QR/OTP');
    }

    const nowStr = nowIso();
    token.used = true;
    token.usedAt = nowStr;

    const finalOfferStatus =
      offer.fulfillmentMethod === 'NGO_SELF_PICKUP' ? 'COLLECTED' : 'DELIVERED';
    offer.status = finalOfferStatus;
    offer.fulfilledQuantity = offer.acceptedQuantity;
    offer.proofNote = input.proofNote || 'Verified single-use QR/OTP handover';
    offer.updatedAt = nowStr;
    offer.version += 1;

    if (delivery && delivery.status !== 'DELIVERED') {
      delivery.status = 'DELIVERED';
      delivery.deliveredAt = nowStr;
      delivery.proofNote = offer.proofNote;
      delivery.updatedAt = nowStr;
      if (delivery.partnerId && draft.deliveryPartners[delivery.partnerId]) {
        draft.deliveryPartners[delivery.partnerId].totalDeliveries += 1;
        draft.deliveryPartners[delivery.partnerId].totalEarningsInr += delivery.payoutInr;
      }
    }

    const req = draft.foodRequests[offer.requestId];
    if (req) {
      req.receivedMealQuantity += offer.fulfilledQuantity;
      if (req.receivedMealQuantity >= req.requestedMealQuantity) {
        req.status = 'FULFILLED';
      }
      req.updatedAt = nowStr;
      req.version += 1;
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

    createNotificationInTransaction(draft, {
      recipientUserId: offer.sellerOwnerId,
      type: 'DONATION_COMPLETED',
      title: `Donation Completed (${offer.fulfilledQuantity} meals)`,
      message: `${offer.ngoName} confirmed collection/delivery of ${offer.fulfilledQuantity} meals.`,
      resourceType: 'DONATION_OFFER',
      resourceId: offer.id,
      deduplicationKey: `offer_done_seller_${offer.id}`,
    });

    createNotificationInTransaction(draft, {
      recipientUserId: offer.ngoOwnerId,
      type: 'DONATION_COMPLETED',
      title: `Meals Received (${offer.fulfilledQuantity} meals)`,
      message: `${offer.fulfilledQuantity} meals from ${offer.sellerName} verified and logged in Impact Analytics.`,
      resourceType: 'FOOD_REQUEST',
      resourceId: offer.requestId,
      deduplicationKey: `offer_done_ngo_${offer.id}`,
    });

    emitToRoom(`order:${offer.id}`, 'order:status:update', {
      orderId: offer.id,
      status: finalOfferStatus,
      trackingStopped: true,
    });

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'DONATION_OFFER_FULFILLED',
      resourceType: 'DONATION_OFFER',
      resourceId: offer.id,
      metadata: { fulfilledQuantity: offer.fulfilledQuantity, requestId: offer.requestId },
      timestamp: nowStr,
    });

    return { offer, request: req };
  });
}

export function reconcileExpiredRequestsAndOffers(now: Date = new Date()) {
  const nowMs = now.getTime();
  return dbStore.runTransaction((draft) => {
    let expiredRequests = 0;
    let expiredOffers = 0;

    for (const offer of Object.values(draft.donationOffers)) {
      if (
        ['PENDING', 'ACCEPTED', 'READY_FOR_PICKUP'].includes(offer.status) &&
        new Date(offer.safeConsumptionDeadline).getTime() <= nowMs
      ) {
        releaseOfferReservationsInTransaction(
          draft,
          offer,
          'EXPIRED',
          'Reconciled after safety deadline expiration'
        );
        expiredOffers += 1;
      }
    }

    for (const req of Object.values(draft.foodRequests)) {
      if (
        ['OPEN', 'PARTIALLY_COMMITTED', 'FULLY_COMMITTED'].includes(req.status) &&
        new Date(req.requiredBefore).getTime() <= nowMs
      ) {
        req.status = 'EXPIRED';
        req.updatedAt = nowIso();
        expiredRequests += 1;
      }
    }

    return { expiredRequests, expiredOffers };
  });
}

export function getNgoDashboardAnalytics(actor: User) {
  const state = dbStore.getState();
  const ngo = Object.values(state.ngos).find((n) => n.ownerId === actor.id);
  const requests = Object.values(state.foodRequests).filter(
    (r) => actor.role === 'ADMIN' || (ngo && r.ngoId === ngo.id)
  );
  const offers = Object.values(state.donationOffers).filter(
    (o) => actor.role === 'ADMIN' || o.ngoOwnerId === actor.id
  );
  const claims = Object.values(state.donationClaims).filter(
    (c) => actor.role === 'ADMIN' || c.ngoOwnerId === actor.id
  );

  const requestedMeals = requests.reduce((s, r) => s + r.requestedMealQuantity, 0);
  const committedMeals = requests.reduce((s, r) => s + r.committedMealQuantity, 0);
  const receivedFromRequests = requests.reduce((s, r) => s + r.receivedMealQuantity, 0);
  const receivedFromClaims = claims
    .filter((c) => c.status === 'COLLECTED')
    .reduce((s, c) => s + c.quantity, 0);

  return {
    ngo,
    measured: {
      totalMealsRequested: requestedMeals,
      mealsCommitted: committedMeals,
      mealsReceived: receivedFromRequests + receivedFromClaims,
      remainingRequirement: requests.reduce((s, r) => s + r.remainingUncommittedQuantity, 0),
      activeRequestsCount: requests.filter((r) =>
        ['OPEN', 'PARTIALLY_COMMITTED', 'FULLY_COMMITTED'].includes(r.status)
      ).length,
      fulfilledRequestsCount: requests.filter((r) => r.status === 'FULFILLED').length,
      pendingOffersCount: offers.filter((o) => o.status === 'PENDING').length,
      upcomingCollectionsCount: offers.filter((o) =>
        ['ACCEPTED', 'READY_FOR_PICKUP', 'IN_TRANSIT'].includes(o.status)
      ).length,
      beneficiariesCapacity: ngo?.beneficiaryCount || 0,
      storageCapacityMeals: ngo?.storageCapacityMeals || 0,
    },
    estimated: {
      foodWastePreventedKg: Number(
        ((receivedFromRequests + receivedFromClaims) * config.impactFactors.avgMealWeightKg).toFixed(2)
      ),
      co2eAvoidedKg: Number(
        (
          (receivedFromRequests + receivedFromClaims) *
          config.impactFactors.avgMealWeightKg *
          config.impactFactors.co2ePerKgFoodWaste
        ).toFixed(2)
      ),
    },
  };
}

export function getSellerDonationAnalytics(actor: User) {
  const state = dbStore.getState();
  const offers = Object.values(state.donationOffers).filter((o) => o.sellerOwnerId === actor.id);
  const claims = Object.values(state.donationClaims).filter((c) => c.sellerOwnerId === actor.id);

  const mealsFulfilledOffers = offers
    .filter((o) => o.status === 'COLLECTED' || o.status === 'DELIVERED')
    .reduce((s, o) => s + o.fulfilledQuantity, 0);
  const mealsFulfilledClaims = claims
    .filter((c) => c.status === 'COLLECTED')
    .reduce((s, c) => s + c.quantity, 0);
  const totalMealsDonated = mealsFulfilledOffers + mealsFulfilledClaims;

  const ngosSupported = new Set<string>([
    ...offers.filter((o) => o.status === 'COLLECTED' || o.status === 'DELIVERED').map((o) => o.ngoId),
    ...claims.filter((c) => c.status === 'COLLECTED').map((c) => c.ngoId),
  ]);

  return {
    measured: {
      totalMealsDonated,
      activeOffersCount: offers.filter((o) => o.status === 'PENDING').length,
      acceptedDonationsCount: offers.filter((o) =>
        ['ACCEPTED', 'READY_FOR_PICKUP', 'IN_TRANSIT'].includes(o.status)
      ).length,
      completedDonationsCount:
        offers.filter((o) => o.status === 'COLLECTED' || o.status === 'DELIVERED').length +
        claims.filter((c) => c.status === 'COLLECTED').length,
      ngosSupportedCount: ngosSupported.size,
    },
    estimated: {
      foodWastePreventedKg: Number((totalMealsDonated * config.impactFactors.avgMealWeightKg).toFixed(2)),
      co2eAvoidedKg: Number(
        (totalMealsDonated * config.impactFactors.avgMealWeightKg * config.impactFactors.co2ePerKgFoodWaste).toFixed(2)
      ),
    },
  };
}

export function getAdminDonationAnalytics() {
  const state = dbStore.getState();
  const requests = Object.values(state.foodRequests);
  const offers = Object.values(state.donationOffers);
  const claims = Object.values(state.donationClaims);

  const fulfilledMeals =
    offers
      .filter((o) => o.status === 'COLLECTED' || o.status === 'DELIVERED')
      .reduce((s, o) => s + o.fulfilledQuantity, 0) +
    claims.filter((c) => c.status === 'COLLECTED').reduce((s, c) => s + c.quantity, 0);

  const unfulfilledDemand = requests
    .filter((r) => ['OPEN', 'PARTIALLY_COMMITTED'].includes(r.status))
    .reduce((s, r) => s + r.remainingUncommittedQuantity, 0);

  const participatingSellers = new Set<string>([
    ...offers.map((o) => o.sellerId),
    ...claims.map((c) => c.sellerId),
  ]);

  const demandByArea: Record<string, number> = {};
  for (const r of requests) {
    demandByArea[r.area] = (demandByArea[r.area] || 0) + r.requestedMealQuantity;
  }

  const totalOffers = offers.length;
  const completedOffers = offers.filter(
    (o) => o.status === 'COLLECTED' || o.status === 'DELIVERED'
  ).length;

  return {
    measured: {
      activeNgoRequestsCount: requests.filter((r) =>
        ['OPEN', 'PARTIALLY_COMMITTED', 'FULLY_COMMITTED'].includes(r.status)
      ).length,
      completedNgoRequestsCount: requests.filter((r) => r.status === 'FULFILLED').length,
      totalFulfilledDonatedMeals: fulfilledMeals,
      unfulfilledMealDemand: unfulfilledDemand,
      participatingSellersCount: participatingSellers.size,
      donationCompletionRatePercent: totalOffers > 0 ? Math.round((completedOffers / totalOffers) * 100) : 0,
      demandByArea,
    },
    estimated: {
      foodWastePreventedKg: Number((fulfilledMeals * config.impactFactors.avgMealWeightKg).toFixed(2)),
      co2eAvoidedKg: Number(
        (fulfilledMeals * config.impactFactors.avgMealWeightKg * config.impactFactors.co2ePerKgFoodWaste).toFixed(2)
      ),
    },
  };
}

export function notifyAdminsOnVerificationOrSystem(
  draft: DatabaseState,
  title: string,
  message: string,
  type = 'NEW_VERIFICATION_REQUEST'
) {
  notifyAdminsInTransaction(draft, { type, title, message, priority: 'HIGH' });
}
