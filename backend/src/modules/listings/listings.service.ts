import { dbStore } from '../../db/localStore.js';
import { AppError, generateId, haversineDistanceKm, minutesBetween, nowIso } from '../../shared/utils.js';
import {
  DietaryType,
  FoodBatch,
  FoodListing,
  ListingType,
  StorageCondition,
  User,
} from '../../types/domain.js';
import { evaluateFulfillmentFeasibility } from '../delivery/delivery.feasibility.js';
import { applyDynamicPricingToListing, evaluateDynamicPrice } from '../pricing/pricing.service.js';

export interface CreateListingInput {
  sellerId?: string;
  festivalId?: string;
  title: string;
  description: string;
  category: string;
  listingType: ListingType;
  dietaryType: DietaryType;
  imageUrl?: string;
  originalPrice: number;
  minSellingPrice: number;
  maxDiscountPercent?: number;
  totalQuantity: number;
  prepMinutes?: number;
  packagingMinutes?: number;
  preparedAt: string;
  safeConsumptionDeadline: string;
  latestPickupTime: string;
  donationCutoffTime?: string;
  deliveryEligible: boolean;
  takeawayEligible: boolean;
  donationConsent: boolean;
  storageCondition: StorageCondition;
  temperatureC?: number;
  packagingInfo: string;
  ingredients: string[];
  allergens: string[];
  isUnservedOnly: boolean;
}

export function createFoodListing(actor: User, input: CreateListingInput) {
  if (actor.verificationStatus !== 'APPROVED' && actor.role !== 'ADMIN') {
    throw new AppError(403, 'PARTNER_NOT_VERIFIED', 'Seller must be verified by Admin before listing food');
  }

  if (!input.isUnservedOnly) {
    throw new AppError(400, 'PROHIBITED_FOOD', 'Previously served plate leftovers are strictly prohibited');
  }

  if (input.originalPrice <= 0 || input.minSellingPrice <= 0 || input.minSellingPrice > input.originalPrice) {
    throw new AppError(400, 'INVALID_PRICING', 'Minimum selling price must be > 0 and <= original price');
  }

  if (input.totalQuantity <= 0) {
    throw new AppError(400, 'INVALID_QUANTITY', 'Total quantity must be positive');
  }

  const now = new Date();
  const safeDeadline = new Date(input.safeConsumptionDeadline);
  const pickupDeadline = new Date(input.latestPickupTime);

  if (Number.isNaN(safeDeadline.getTime()) || safeDeadline.getTime() <= now.getTime()) {
    throw new AppError(400, 'INVALID_DEADLINE', 'Safe consumption deadline must be in the future');
  }
  if (Number.isNaN(pickupDeadline.getTime()) || pickupDeadline.getTime() > safeDeadline.getTime()) {
    throw new AppError(400, 'INVALID_PICKUP_TIME', 'Latest pickup time must not exceed safe consumption deadline');
  }
  if (!input.ingredients.length || !input.packagingInfo.trim()) {
    throw new AppError(400, 'MISSING_SAFETY_METADATA', 'Ingredients and packaging information are mandatory');
  }

  return dbStore.runTransaction((draft) => {
    let sellerId = '';
    let sellerName = '';
    let sellerType: 'RESTAURANT' | 'FESTIVAL' = 'RESTAURANT';
    let location = {
      area: 'Koregaon Park',
      city: 'Pune',
      addressLine: 'Lane 6, Koregaon Park, Pune',
      lat: 18.5362,
      lng: 73.894,
    };

    if (actor.role === 'FESTIVAL_ORGANIZER' || input.festivalId) {
      const festival = input.festivalId
        ? draft.festivals[input.festivalId]
        : Object.values(draft.festivals).find((f) => f.organizerId === actor.id);
      if (!festival) {
        throw new AppError(404, 'FESTIVAL_NOT_FOUND', 'Festival event not found for organizer');
      }
      if (actor.role !== 'ADMIN' && festival.organizerId !== actor.id) {
        throw new AppError(403, 'FORBIDDEN', 'You do not own this festival event');
      }
      sellerId = festival.id;
      sellerName = festival.name;
      sellerType = 'FESTIVAL';
      location = festival.location;
      festival.status = 'SURPLUS_ACTIVE';
      festival.updatedAt = nowIso();
    } else {
      const restaurant = input.sellerId
        ? draft.restaurants[input.sellerId]
        : Object.values(draft.restaurants).find((r) => r.ownerId === actor.id);
      if (!restaurant) {
        throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant profile not found');
      }
      if (actor.role !== 'ADMIN' && restaurant.ownerId !== actor.id) {
        throw new AppError(403, 'FORBIDDEN', 'You do not own this restaurant');
      }
      if (restaurant.verificationStatus !== 'APPROVED' && actor.role !== 'ADMIN') {
        throw new AppError(403, 'RESTAURANT_NOT_VERIFIED', 'Restaurant must be verified to publish listings');
      }
      sellerId = restaurant.id;
      sellerName = restaurant.name;
      sellerType = 'RESTAURANT';
      location = restaurant.location;
    }

    const nowStr = nowIso();
    const batchId = generateId('batch');
    const listingId = generateId('lst');

    const batch: FoodBatch = {
      id: batchId,
      sellerId,
      sellerType,
      preparedAt: input.preparedAt,
      storageCondition: input.storageCondition,
      temperatureC: input.temperatureC,
      packagingInfo: input.packagingInfo,
      ingredients: input.ingredients,
      allergens: input.allergens,
      isUnservedOnly: true,
      status: 'ACTIVE',
      createdAt: nowStr,
      updatedAt: nowStr,
    };

    const donationCutoff =
      input.donationCutoffTime ||
      new Date(pickupDeadline.getTime() - 45 * 60000).toISOString();

    const listing: FoodListing = {
      id: listingId,
      sellerId,
      ownerId: actor.id,
      sellerName,
      sellerType,
      festivalId: sellerType === 'FESTIVAL' ? sellerId : undefined,
      batchId,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      listingType: input.listingType,
      dietaryType: input.dietaryType,
      imageUrl:
        input.imageUrl ||
        'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800',
      originalPrice: input.originalPrice,
      currentPrice: input.originalPrice,
      minSellingPrice: input.minSellingPrice,
      maxDiscountPercent: input.maxDiscountPercent ?? 80,
      totalQuantity: input.totalQuantity,
      availableQuantity: input.totalQuantity,
      reservedQuantity: 0,
      soldQuantity: 0,
      donatedQuantity: 0,
      prepMinutes: input.prepMinutes ?? 10,
      packagingMinutes: input.packagingMinutes ?? 5,
      preparedAt: input.preparedAt,
      safeConsumptionDeadline: input.safeConsumptionDeadline,
      latestPickupTime: input.latestPickupTime,
      donationCutoffTime: donationCutoff,
      deliveryEligible: input.deliveryEligible,
      takeawayEligible: input.takeawayEligible,
      donationConsent: input.donationConsent,
      storageCondition: input.storageCondition,
      packagingInfo: input.packagingInfo,
      ingredients: input.ingredients,
      allergens: input.allergens,
      location,
      status: 'ACTIVE',
      priceHistory: [],
      version: 1,
      createdAt: nowStr,
      updatedAt: nowStr,
    };

    applyDynamicPricingToListing(listing, 0.45, now);

    draft.batches[batchId] = batch;
    draft.listings[listingId] = listing;

    draft.auditLogs.push({
      id: generateId('audit'),
      actorId: actor.id,
      actorRole: actor.role,
      action: 'LISTING_CREATED',
      resourceType: 'LISTING',
      resourceId: listingId,
      metadata: { batchId, totalQuantity: input.totalQuantity, initialPrice: listing.currentPrice },
      timestamp: nowStr,
    });

    return { listing, batch };
  });
}

export interface ListingSearchParams {
  search?: string;
  listingType?: ListingType;
  dietaryType?: DietaryType;
  area?: string;
  maxPrice?: number;
  minDiscount?: number;
  fulfillment?: 'DELIVERY' | 'TAKEAWAY';
  sort?: 'URGENCY' | 'DISCOUNT' | 'PRICE_ASC' | 'DISTANCE';
  lat?: number;
  lng?: number;
  includeInactive?: boolean;
}

export function discoverListings(params: ListingSearchParams = {}) {
  const state = dbStore.getState();
  const now = new Date();
  const nowMs = now.getTime();
  const customerLoc =
    params.lat && params.lng
      ? { area: params.area || 'Pune', city: 'Pune', addressLine: 'Customer Pin', lat: params.lat, lng: params.lng }
      : undefined;

  const items = Object.values(state.listings)
    .filter((l) => {
      const batch = state.batches[l.batchId];
      const notExpired =
        new Date(l.safeConsumptionDeadline).getTime() > nowMs &&
        new Date(l.latestPickupTime).getTime() > nowMs;
      const isSafeAndActive =
        l.status === 'ACTIVE' &&
        l.availableQuantity > 0 &&
        batch?.status !== 'RECALLED' &&
        notExpired;

      if (!params.includeInactive && !isSafeAndActive) return false;

      if (params.listingType && l.listingType !== params.listingType) return false;
      if (params.dietaryType && l.dietaryType !== params.dietaryType) return false;
      if (params.area && params.area !== 'All Pune' && !l.location.area.toLowerCase().includes(params.area.toLowerCase())) {
        return false;
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        const match =
          l.title.toLowerCase().includes(q) ||
          l.sellerName.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    })
    .map((l) => {
      const batch = state.batches[l.batchId];
      const pricing = evaluateDynamicPrice(l, 0.5, now);
      const feasibility = evaluateFulfillmentFeasibility(l, batch, customerLoc, now);
      const distanceKm = customerLoc
        ? haversineDistanceKm(l.location.lat, l.location.lng, customerLoc.lat, customerLoc.lng)
        : feasibility.distanceKm;

      return {
        ...l,
        livePrice: pricing.isFeasible ? pricing.calculatedPrice : l.currentPrice,
        discountPercent: pricing.discountPercent,
        pricingReason: pricing.reason,
        remainingMinutes: Math.max(0, Math.round(minutesBetween(now.toISOString(), l.latestPickupTime))),
        distanceKm,
        feasibility,
      };
    })
    .filter((item) => {
      if (!params.includeInactive && item.feasibility.recommendedFulfillment === 'BLOCKED') {
        return false;
      }
      if (params.maxPrice && item.livePrice > params.maxPrice) return false;
      if (params.minDiscount && item.discountPercent < params.minDiscount) return false;
      if (params.fulfillment === 'DELIVERY' && !item.feasibility.deliveryEligible) return false;
      if (params.fulfillment === 'TAKEAWAY' && !item.feasibility.takeawayEligible) return false;
      return true;
    });

  items.sort((a, b) => {
    switch (params.sort) {
      case 'DISCOUNT':
        return b.discountPercent - a.discountPercent;
      case 'PRICE_ASC':
        return a.livePrice - b.livePrice;
      case 'DISTANCE':
        return a.distanceKm - b.distanceKm;
      case 'URGENCY':
      default:
        return a.remainingMinutes - b.remainingMinutes;
    }
  });

  return items;
}

export function getRecommendedListings(user?: User, maxBudget?: number) {
  const active = discoverListings({ maxPrice: maxBudget });
  return active
    .map((item) => {
      let score = item.discountPercent * 0.6;
      const reasons: string[] = [`${item.discountPercent}% savings`];

      if (user && user.dietaryPreferences.includes(item.dietaryType)) {
        score += 20;
        reasons.push(`matches your ${item.dietaryType} preference`);
      }
      if (item.listingType === 'FESTIVAL_SURPLUS') {
        score += 12;
        reasons.push('featured festival surplus rescue');
      }
      if (item.remainingMinutes <= 90) {
        score += 15;
        reasons.push('urgent rescue window');
      }
      if (item.livePrice <= 99) {
        score += 10;
        reasons.push('budget meal under ₹99');
      }

      return {
        ...item,
        recommendationScore: Math.round(score),
        recommendationExplanation: reasons.join(' • '),
      };
    })
    .sort((a, b) => b.recommendationScore - a.recommendationScore)
    .slice(0, 8);
}
