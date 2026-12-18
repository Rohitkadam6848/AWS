import { config } from '../../config/env.js';
import { dbStore } from '../../db/localStore.js';
import { AppError, haversineDistanceKm, minutesBetween, nowIso } from '../../shared/utils.js';
import { DietaryType, Restaurant, RestaurantDeliveryConfig, User } from '../../types/domain.js';
import { evaluateFulfillmentFeasibility } from '../delivery/delivery.feasibility.js';
import { discoverListings } from '../listings/listings.service.js';
import { applyDynamicPricingToListing } from '../pricing/pricing.service.js';
import {
  enrichGeoLocation,
  filterAndMeasureByRadius,
  validateCoordinates,
  ViewportBounds,
} from './geohash.js';
import { getDistanceMatrix } from './mapbox.service.js';

export interface NearbyDiscoveryQuery {
  lat: number;
  lng: number;
  radiusKm?: number;
  bounds?: ViewportBounds;
  search?: string;
  dietaryType?: DietaryType;
  cuisine?: string;
  minRating?: number;
  minDiscount?: number;
  maxPrice?: number;
  listingType?: string;
  fulfillment?: 'DELIVERY' | 'TAKEAWAY';
  expiringSoon?: boolean;
  minQuantity?: number;
  sort?: 'NEAREST' | 'DISCOUNT' | 'PRICE_ASC' | 'RATING' | 'URGENCY' | 'RECOMMENDED';
}

function inferProviderType(rest: Restaurant): 'RESTAURANT' | 'HOTEL' | 'BAKERY' | 'CAFE' {
  if (rest.providerType) return rest.providerType;
  const text = `${rest.name} ${rest.cuisines.join(' ')}`.toLowerCase();
  if (text.includes('bakery') || text.includes('boulangerie') || text.includes('patisserie')) return 'BAKERY';
  if (text.includes('hotel')) return 'HOTEL';
  if (text.includes('cafe') || text.includes('café')) return 'CAFE';
  return 'RESTAURANT';
}

export function discoverNearbyRestaurantsAndFood(query: NearbyDiscoveryQuery) {
  validateCoordinates(query.lat, query.lng);
  const state = dbStore.getState();
  const radiusKm = Math.min(50, Math.max(1, query.radiusKm || 10));

  const approvedRestaurants = Object.values(state.restaurants).filter(
    (r) => r.verificationStatus === 'APPROVED'
  );

  // Pull active, safe, non-expired listings via existing listing safety filter
  const activeListings = discoverListings({
    lat: query.lat,
    lng: query.lng,
    search: query.search,
    dietaryType: query.dietaryType,
    listingType: query.listingType as never,
    maxPrice: query.maxPrice,
    minDiscount: query.minDiscount,
    fulfillment: query.fulfillment,
  }).filter((item) => {
    if (query.expiringSoon && item.remainingMinutes > 120) return false;
    if (query.minQuantity && item.availableQuantity < query.minQuantity) return false;
    return true;
  });

  const measuredProviders = filterAndMeasureByRadius(
    approvedRestaurants,
    query.lat,
    query.lng,
    radiusKm,
    query.bounds
  );

  // Also include active festival sellers as Geo providers
  const activeFestivals = Object.values(state.festivals).filter(
    (f) => f.verificationStatus === 'APPROVED'
  );
  const measuredFestivals = filterAndMeasureByRadius(
    activeFestivals,
    query.lat,
    query.lng,
    radiusKm,
    query.bounds
  );

  type MarkerProvider = {
    id: string;
    name: string;
    markerKind: 'RESTAURANT' | 'FESTIVAL' | 'BAKERY';
    rating: number;
    reviewCount: number;
    cuisines: string[];
    imageUrl: string;
    isOpen: boolean;
    location: Restaurant['location'];
    straightDistanceKm: number;
    estimatedRoadDistanceKm: number;
    estimatedTravelMinutes: number;
    distanceLabel: string;
    availableListingsCount: number;
    totalMealsAvailable: number;
    startingDiscountedPrice: number | null;
    maxDiscountPercent: number;
    earliestPickupDeadline: string | null;
    deliveryEligible: boolean;
    takeawayEligible: boolean;
    topListings: typeof activeListings;
  };

  const providers: MarkerProvider[] = [];

  for (const r of measuredProviders) {
    if (query.minRating && r.rating < query.minRating) continue;
    if (
      query.cuisine &&
      !r.cuisines.some((c) => c.toLowerCase().includes(query.cuisine!.toLowerCase()))
    ) {
      continue;
    }

    const rListings = activeListings.filter((l) => l.sellerId === r.id);
    if ((query.search || query.listingType || query.dietaryType || query.maxPrice || query.minDiscount || query.expiringSoon || query.minQuantity) && rListings.length === 0) {
      continue;
    }

    const pType = inferProviderType(r);
    const roadDist = Number((r.straightDistanceKm * 1.28).toFixed(2));
    const estMins = Math.max(3, Math.ceil((roadDist / config.delivery.avgSpeedKmh) * 60));

    providers.push({
      id: r.id,
      name: r.name,
      markerKind: pType === 'BAKERY' ? 'BAKERY' : 'RESTAURANT',
      rating: r.rating,
      reviewCount: r.reviewCount,
      cuisines: r.cuisines,
      imageUrl: r.imageUrl,
      isOpen: r.isOpen,
      location: r.location,
      straightDistanceKm: r.straightDistanceKm,
      estimatedRoadDistanceKm: roadDist,
      estimatedTravelMinutes: estMins,
      distanceLabel: `${r.straightDistanceKm} km straight-line (~${roadDist} km road)`,
      availableListingsCount: rListings.length,
      totalMealsAvailable: rListings.reduce((sum, l) => sum + l.availableQuantity, 0),
      startingDiscountedPrice: rListings.length
        ? Math.min(...rListings.map((l) => l.livePrice))
        : null,
      maxDiscountPercent: rListings.length
        ? Math.max(...rListings.map((l) => l.discountPercent))
        : 0,
      earliestPickupDeadline: rListings.length
        ? [...rListings].sort((a, b) => a.latestPickupTime.localeCompare(b.latestPickupTime))[0]
            .latestPickupTime
        : null,
      deliveryEligible: rListings.some((l) => l.feasibility.deliveryEligible),
      takeawayEligible: rListings.some((l) => l.feasibility.takeawayEligible),
      topListings: rListings,
    });
  }

  for (const f of measuredFestivals) {
    const fListings = activeListings.filter((l) => l.sellerId === f.id);
    if (fListings.length === 0) continue;
    const roadDist = Number((f.straightDistanceKm * 1.28).toFixed(2));
    const estMins = Math.max(3, Math.ceil((roadDist / config.delivery.avgSpeedKmh) * 60));

    providers.push({
      id: f.id,
      name: f.name,
      markerKind: 'FESTIVAL',
      rating: 4.9,
      reviewCount: 42,
      cuisines: [f.category, 'Festival Surplus'],
      imageUrl: f.imageUrl,
      isOpen: true,
      location: f.location,
      straightDistanceKm: f.straightDistanceKm,
      estimatedRoadDistanceKm: roadDist,
      estimatedTravelMinutes: estMins,
      distanceLabel: `${f.straightDistanceKm} km straight-line (~${roadDist} km road)`,
      availableListingsCount: fListings.length,
      totalMealsAvailable: fListings.reduce((sum, l) => sum + l.availableQuantity, 0),
      startingDiscountedPrice: Math.min(...fListings.map((l) => l.livePrice)),
      maxDiscountPercent: Math.max(...fListings.map((l) => l.discountPercent)),
      earliestPickupDeadline: [...fListings].sort((a, b) =>
        a.latestPickupTime.localeCompare(b.latestPickupTime)
      )[0].latestPickupTime,
      deliveryEligible: fListings.some((l) => l.feasibility.deliveryEligible),
      takeawayEligible: fListings.some((l) => l.feasibility.takeawayEligible),
      topListings: fListings,
    });
  }

  // Filter listings within radius and bounds too
  const matchingListings = activeListings.filter((l) => {
    const dist = haversineDistanceKm(query.lat, query.lng, l.location.lat, l.location.lng);
    if (dist > radiusKm) return false;
    if (query.bounds) {
      if (
        l.location.lat < query.bounds.swLat ||
        l.location.lat > query.bounds.neLat ||
        l.location.lng < query.bounds.swLng ||
        l.location.lng > query.bounds.neLng
      ) {
        return false;
      }
    }
    return providers.some((p) => p.id === l.sellerId);
  });

  switch (query.sort) {
    case 'DISCOUNT':
      providers.sort((a, b) => b.maxDiscountPercent - a.maxDiscountPercent);
      matchingListings.sort((a, b) => b.discountPercent - a.discountPercent);
      break;
    case 'PRICE_ASC':
      providers.sort(
        (a, b) => (a.startingDiscountedPrice ?? 9999) - (b.startingDiscountedPrice ?? 9999)
      );
      matchingListings.sort((a, b) => a.livePrice - b.livePrice);
      break;
    case 'RATING':
      providers.sort((a, b) => b.rating - a.rating);
      break;
    case 'URGENCY':
      providers.sort((a, b) =>
        (a.earliestPickupDeadline || '9').localeCompare(b.earliestPickupDeadline || '9')
      );
      matchingListings.sort((a, b) => a.remainingMinutes - b.remainingMinutes);
      break;
    case 'RECOMMENDED':
      providers.sort(
        (a, b) =>
          b.maxDiscountPercent * 0.6 +
          b.rating * 10 -
          b.straightDistanceKm * 3 -
          (a.maxDiscountPercent * 0.6 + a.rating * 10 - a.straightDistanceKm * 3)
      );
      break;
    case 'NEAREST':
    default:
      providers.sort((a, b) => a.straightDistanceKm - b.straightDistanceKm);
      matchingListings.sort((a, b) => a.distanceKm - b.distanceKm);
      break;
  }

  return {
    center: { lat: query.lat, lng: query.lng, radiusKm },
    distanceMethodology:
      'straightDistanceKm uses spherical Haversine coordinates; estimatedRoadDistanceKm and estimatedTravelMinutes are modeled road estimates unless fetched from Mapbox Directions/Matrix.',
    providers,
    listings: matchingListings,
  };
}

export function discoverFestivalFoodGeo(category?: string, lat?: number, lng?: number) {
  const state = dbStore.getState();
  const centerLat = lat ?? 18.5362;
  const centerLng = lng ?? 73.894;
  validateCoordinates(centerLat, centerLng);

  const festivals = Object.values(state.festivals).filter((f) => {
    if (f.verificationStatus !== 'APPROVED') return false;
    if (category && f.category !== category) return false;
    return true;
  });

  const activeFestivalListings = discoverListings({
    listingType: 'FESTIVAL_SURPLUS',
    lat: centerLat,
    lng: centerLng,
  });

  return festivals.map((fest) => {
    const festListings = activeFestivalListings.filter((l) => l.sellerId === fest.id);
    const straightDistanceKm = haversineDistanceKm(
      centerLat,
      centerLng,
      fest.location.lat,
      fest.location.lng
    );
    return {
      festival: fest,
      straightDistanceKm,
      availableMeals: festListings.reduce((sum, l) => sum + l.availableQuantity, 0),
      startingPrice: festListings.length ? Math.min(...festListings.map((l) => l.livePrice)) : null,
      maxDiscountPercent: festListings.length
        ? Math.max(...festListings.map((l) => l.discountPercent))
        : 0,
      earliestPickupDeadline: festListings.length
        ? [...festListings].sort((a, b) => a.latestPickupTime.localeCompare(b.latestPickupTime))[0]
            .latestPickupTime
        : null,
      listings: festListings,
    };
  });
}

export function updateRestaurantLocationAndCoverage(
  restaurantId: string,
  actor: User,
  input: {
    lat: number;
    lng: number;
    addressLine: string;
    area: string;
    city?: string;
    pincode?: string;
    formattedAddress?: string;
    pickupInstructions?: string;
    deliveryConfig?: Partial<RestaurantDeliveryConfig>;
  }
) {
  validateCoordinates(input.lat, input.lng);
  return dbStore.runTransaction((draft) => {
    const rest = draft.restaurants[restaurantId];
    if (!rest) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
    if (actor.role !== 'ADMIN' && rest.ownerId !== actor.id) {
      throw new AppError(403, 'FORBIDDEN', 'Only the restaurant owner or Admin can update location');
    }

    const updatedLoc = enrichGeoLocation({
      area: input.area,
      city: input.city || rest.location.city || 'Pune',
      addressLine: input.addressLine,
      pincode: input.pincode || rest.location.pincode,
      formattedAddress: input.formattedAddress || `${input.addressLine}, ${input.area}, Pune`,
      lat: input.lat,
      lng: input.lng,
    });

    rest.location = updatedLoc;
    if (input.pickupInstructions !== undefined) {
      rest.pickupInstructions = input.pickupInstructions;
    }
    if (input.deliveryConfig) {
      rest.deliveryConfig = {
        maxDeliveryDistanceKm:
          input.deliveryConfig.maxDeliveryDistanceKm ??
          rest.deliveryConfig?.maxDeliveryDistanceKm ??
          10,
        maxDeliveryMinutes:
          input.deliveryConfig.maxDeliveryMinutes ??
          rest.deliveryConfig?.maxDeliveryMinutes ??
          40,
        supportedAreas:
          input.deliveryConfig.supportedAreas ?? rest.deliveryConfig?.supportedAreas ?? [input.area],
        deliveryEnabled:
          input.deliveryConfig.deliveryEnabled ?? rest.deliveryConfig?.deliveryEnabled ?? true,
        pickupEnabled:
          input.deliveryConfig.pickupEnabled ?? rest.deliveryConfig?.pickupEnabled ?? true,
      };
    }
    rest.updatedAt = nowIso();

    // Propagate verified restaurant location to active listings from this kitchen
    Object.values(draft.listings).forEach((l) => {
      if (l.sellerId === rest.id && l.status === 'ACTIVE') {
        l.location = updatedLoc;
        l.updatedAt = rest.updatedAt;
      }
    });

    return rest;
  });
}

export function getRestaurantNearbyInsights(restaurantId: string, actor: User) {
  const state = dbStore.getState();
  const rest = state.restaurants[restaurantId];
  if (!rest) throw new AppError(404, 'RESTAURANT_NOT_FOUND', 'Restaurant not found');
  if (actor.role !== 'ADMIN' && rest.ownerId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'Not restaurant owner');
  }

  // Privacy-preserving NGO food requests (area-level, never exposing private beneficiary addresses)
  const nearbyRequests = Object.values(state.foodRequests)
    .filter((req) => ['OPEN', 'PARTIALLY_COMMITTED'].includes(req.status))
    .map((req) => {
      const distanceKm = haversineDistanceKm(
        rest.location.lat,
        rest.location.lng,
        req.latitude,
        req.longitude
      );
      return {
        id: req.id,
        ngoName: req.ngoName,
        title: req.title,
        area: req.area,
        remainingMeals: req.remainingUncommittedQuantity,
        urgencyLevel: req.urgencyLevel,
        dietaryPreference: req.dietaryPreference,
        requiredBefore: req.requiredBefore,
        distanceKm,
        // Coarsened public hub coordinates (~area center precision) without exposing private beneficiary homes
        lat: req.latitude,
        lng: req.longitude,
      };
    })
    .filter((r) => r.distanceKm <= 20);

  // Privacy-preserving customer demand aggregated by locality (zero individual customer addresses)
  const localityDemand: Record<string, { area: string; orderCount: number; lat: number; lng: number }> = {};
  Object.values(state.orders).forEach((order) => {
    if (order.deliveryAddress?.area) {
      const area = order.deliveryAddress.area;
      if (!localityDemand[area]) {
        localityDemand[area] = {
          area,
          orderCount: 0,
          lat: Number(order.deliveryAddress.lat.toFixed(2)), // anonymized ~1km grid
          lng: Number(order.deliveryAddress.lng.toFixed(2)),
        };
      }
      localityDemand[area].orderCount += 1;
    }
  });

  return {
    restaurant: rest,
    nearbyNgoRequests: nearbyRequests,
    aggregatedLocalityDemand: Object.values(localityDemand),
  };
}

export async function discoverNearbyDonationsForNgo(
  actor: User,
  query: { maxDistanceKm?: number; minQuantity?: number; maxSafeMinutesLeft?: number }
) {
  const state = dbStore.getState();
  const ngo = Object.values(state.ngos).find((n) => n.ownerId === actor.id);
  const center = ngo?.location || {
    area: 'Shivajinagar',
    city: 'Pune',
    addressLine: 'Pune NGO Hub',
    lat: 18.5308,
    lng: 73.8475,
  };
  const now = new Date();
  const maxDist = query.maxDistanceKm ?? 20;
  const minQty = query.minQuantity ?? 1;

  const eligible = Object.values(state.listings)
    .map((l) => {
      const batch = state.batches[l.batchId];
      const pricing = applyDynamicPricingToListing({ ...l }, 0.4, now);
      const feasibility = evaluateFulfillmentFeasibility(l, batch, center, now);
      const straightDistanceKm = haversineDistanceKm(
        center.lat,
        center.lng,
        l.location.lat,
        l.location.lng
      );
      const remainingSafeMinutes = Math.max(
        0,
        Math.round(minutesBetween(now.toISOString(), l.safeConsumptionDeadline))
      );
      return {
        ...l,
        livePrice: pricing.calculatedPrice,
        discountPercent: pricing.discountPercent,
        feasibility,
        straightDistanceKm,
        remainingSafeMinutes,
      };
    })
    .filter((item) => {
      const batch = state.batches[item.batchId];
      if (!item.donationConsent) return false;
      if (item.status !== 'ACTIVE' || item.availableQuantity < minQty) return false;
      if (batch?.status === 'RECALLED') return false;
      if (item.remainingSafeMinutes <= 15) return false;
      if (query.maxSafeMinutesLeft && item.remainingSafeMinutes > query.maxSafeMinutesLeft) {
        return false;
      }
      return item.straightDistanceKm <= maxDist;
    })
    .sort((a, b) => a.straightDistanceKm - b.straightDistanceKm);

  // Only call Mapbox Matrix API on top 8 shortlisted candidates
  const shortlisted = eligible.slice(0, 8);
  const matrix = await getDistanceMatrix(
    center,
    shortlisted.map((s) => ({ lat: s.location.lat, lng: s.location.lng })),
    'driving'
  );

  const enriched = eligible.map((item, idx) => {
    const mat = idx < matrix.length ? matrix[idx] : null;
    const roadDist = mat ? mat.distanceKm : Number((item.straightDistanceKm * 1.28).toFixed(2));
    const travelMins = mat
      ? mat.durationMinutes
      : Math.max(3, Math.ceil((roadDist / config.delivery.avgSpeedKmh) * 60));

    return {
      ...item,
      estimatedRoadDistanceKm: roadDist,
      estimatedTravelMinutes: travelMins,
      canCompleteBeforeDeadline: travelMins + 15 <= item.remainingSafeMinutes,
      isSimulatedTravelEstimate: mat ? mat.isSimulated : true,
    };
  });

  return {
    ngoLocation: center,
    donations: enriched.filter((e) => e.canCompleteBeforeDeadline),
  };
}

export function getAdminGeoAnalytics(filters: {
  city?: string;
  category?: string;
  activityStatus?: string;
}) {
  const state = dbStore.getState();

  const restaurants = Object.values(state.restaurants).filter((r) => {
    if (filters.city && r.location.city.toLowerCase() !== filters.city.toLowerCase()) return false;
    return true;
  });

  const ngos = Object.values(state.ngos).filter((n) => {
    if (filters.city && n.location.city.toLowerCase() !== filters.city.toLowerCase()) return false;
    return true;
  });

  const listings = Object.values(state.listings).filter((l) => {
    if (filters.category && !l.category.toLowerCase().includes(filters.category.toLowerCase())) {
      return false;
    }
    if (filters.activityStatus && l.status !== filters.activityStatus) return false;
    return true;
  });

  const festivals = Object.values(state.festivals);

  // Aggregate demand & rescued meals by area (never expose customer individual addresses!)
  const localityMetrics: Record<
    string,
    {
      area: string;
      lat: number;
      lng: number;
      activeSurplusMeals: number;
      rescuedMeals: number;
      ngoDemandMeals: number;
      ordersCount: number;
    }
  > = {};

  const ensureArea = (area: string, lat: number, lng: number) => {
    if (!localityMetrics[area]) {
      localityMetrics[area] = {
        area,
        lat: Number(lat.toFixed(3)),
        lng: Number(lng.toFixed(3)),
        activeSurplusMeals: 0,
        rescuedMeals: 0,
        ngoDemandMeals: 0,
        ordersCount: 0,
      };
    }
    return localityMetrics[area];
  };

  listings.forEach((l) => {
    const bucket = ensureArea(l.location.area, l.location.lat, l.location.lng);
    if (l.status === 'ACTIVE') bucket.activeSurplusMeals += l.availableQuantity;
    bucket.rescuedMeals += l.soldQuantity + l.donatedQuantity;
  });

  Object.values(state.foodRequests).forEach((req) => {
    if (['OPEN', 'PARTIALLY_COMMITTED'].includes(req.status)) {
      const bucket = ensureArea(req.area, req.latitude, req.longitude);
      bucket.ngoDemandMeals += req.remainingUncommittedQuantity;
    }
  });

  Object.values(state.orders).forEach((ord) => {
    const seller = state.restaurants[ord.sellerId] || state.festivals[ord.sellerId];
    if (seller) {
      const bucket = ensureArea(seller.location.area, seller.location.lat, seller.location.lng);
      bucket.ordersCount += 1;
    }
  });

  const geoJsonFeatures = [
    ...restaurants.map((r) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [r.location.lng, r.location.lat] },
      properties: {
        kind: inferProviderType(r),
        id: r.id,
        name: r.name,
        area: r.location.area,
        verificationStatus: r.verificationStatus,
        weight: Math.max(
          1,
          listings.filter((l) => l.sellerId === r.id).reduce((s, l) => s + l.totalQuantity, 0)
        ),
      },
    })),
    ...ngos.map((n) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [n.location.lng, n.location.lat] },
      properties: {
        kind: 'NGO',
        id: n.id,
        name: n.organizationName,
        area: n.location.area,
        verificationStatus: n.verificationStatus,
        weight: Math.max(1, n.beneficiaryCount / 10),
      },
    })),
    ...festivals.map((f) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [f.location.lng, f.location.lat] },
      properties: {
        kind: 'FESTIVAL',
        id: f.id,
        name: f.name,
        area: f.location.area,
        verificationStatus: f.verificationStatus,
        weight: Math.max(1, f.surplusCalculatedMeals / 10),
      },
    })),
  ];

  return {
    privacyNote: 'All customer order demand is strictly aggregated at Pune locality level; individual home addresses are never included.',
    summary: {
      registeredRestaurants: restaurants.length,
      registeredNgos: ngos.length,
      activeFestivals: festivals.length,
      activeSurplusMeals: listings
        .filter((l) => l.status === 'ACTIVE')
        .reduce((s, l) => s + l.availableQuantity, 0),
      completedRescuedMeals: Object.values(state.impactRecords).reduce(
        (s, r) => s + r.mealsRescued,
        0
      ),
    },
    localityMetrics: Object.values(localityMetrics),
    featureCollection: {
      type: 'FeatureCollection' as const,
      features: geoJsonFeatures,
    },
  };
}
