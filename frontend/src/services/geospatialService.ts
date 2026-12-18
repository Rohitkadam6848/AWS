import { apiRequest } from './api';
import {
  FestivalEvent,
  FoodListingView,
  NearbyProvider,
  Restaurant,
  RestaurantDeliveryConfig,
  RouteInfo,
} from '../types/api';

export interface NearbyQueryParams {
  lat: number;
  lng: number;
  radiusKm?: number;
  bounds?: { swLat: number; swLng: number; neLat: number; neLng: number };
  search?: string;
  dietaryType?: string;
  cuisine?: string;
  minRating?: number;
  minDiscount?: number;
  maxPrice?: number;
  listingType?: string;
  fulfillment?: string;
  expiringSoon?: boolean;
  minQuantity?: number;
  sort?: string;
}

export interface NearbyDiscoveryResult {
  center: { lat: number; lng: number; radiusKm: number };
  distanceMethodology: string;
  providers: NearbyProvider[];
  listings: FoodListingView[];
}

export function fetchNearbyDiscovery(params: NearbyQueryParams, signal?: AbortSignal) {
  const q = new URLSearchParams();
  q.set('lat', String(params.lat));
  q.set('lng', String(params.lng));
  if (params.radiusKm) q.set('radiusKm', String(params.radiusKm));
  if (params.bounds) {
    q.set('swLat', String(params.bounds.swLat));
    q.set('swLng', String(params.bounds.swLng));
    q.set('neLat', String(params.bounds.neLat));
    q.set('neLng', String(params.bounds.neLng));
  }
  if (params.search) q.set('search', params.search);
  if (params.dietaryType) q.set('dietaryType', params.dietaryType);
  if (params.cuisine) q.set('cuisine', params.cuisine);
  if (params.minRating) q.set('minRating', String(params.minRating));
  if (params.minDiscount) q.set('minDiscount', String(params.minDiscount));
  if (params.maxPrice) q.set('maxPrice', String(params.maxPrice));
  if (params.listingType) q.set('listingType', params.listingType);
  if (params.fulfillment) q.set('fulfillment', params.fulfillment);
  if (params.expiringSoon) q.set('expiringSoon', 'true');
  if (params.minQuantity) q.set('minQuantity', String(params.minQuantity));
  if (params.sort) q.set('sort', params.sort);

  return apiRequest<NearbyDiscoveryResult>(`/geo/nearby-restaurants?${q.toString()}`, { signal });
}

export function fetchFestivalGeo(category?: string, lat?: number, lng?: number) {
  const q = new URLSearchParams();
  if (category) q.set('category', category);
  if (lat !== undefined && lng !== undefined) {
    q.set('lat', String(lat));
    q.set('lng', String(lng));
  }
  return apiRequest<{
    festivals: Array<{
      festival: FestivalEvent;
      straightDistanceKm: number;
      availableMeals: number;
      startingPrice: number | null;
      maxDiscountPercent: number;
      earliestPickupDeadline: string | null;
      listings: FoodListingView[];
    }>;
  }>(`/geo/festivals?${q.toString()}`);
}

export function calculateRouteApi(
  token: string,
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  profile: 'driving' | 'walking' | 'cycling' = 'driving'
) {
  return apiRequest<{ route: RouteInfo }>('/geo/route', {
    method: 'POST',
    token,
    body: JSON.stringify({ from, to, profile, alternatives: true }),
  });
}

export function fetchRestaurantIsochrone(restaurantId: string) {
  return apiRequest<{
    restaurantId: string;
    deliveryConfig: RestaurantDeliveryConfig;
    isochrone: {
      provider: string;
      isSimulated: boolean;
      featureCollection: { type: 'FeatureCollection'; features: unknown[] };
    };
  }>(`/geo/isochrone/${restaurantId}`);
}

export function updateRestaurantLocationApi(
  token: string,
  restaurantId: string,
  payload: {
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
  return apiRequest<{ restaurant: Restaurant }>(`/restaurants/${restaurantId}/location`, {
    method: 'PATCH',
    token,
    body: JSON.stringify(payload),
  });
}

export function fetchRestaurantNearbyInsights(token: string, restaurantId: string) {
  return apiRequest<{
    restaurant: Restaurant;
    nearbyNgoRequests: Array<{
      id: string;
      ngoName: string;
      title: string;
      area: string;
      remainingMeals: number;
      urgencyLevel: string;
      dietaryPreference: string;
      requiredBefore: string;
      distanceKm: number;
      lat: number;
      lng: number;
    }>;
    aggregatedLocalityDemand: Array<{ area: string; orderCount: number; lat: number; lng: number }>;
  }>(`/restaurants/${restaurantId}/nearby-insights`, { token });
}

export function fetchNgoNearbyDonations(
  token: string,
  params?: { maxDistanceKm?: number; minQuantity?: number; maxSafeMinutesLeft?: number }
) {
  const q = new URLSearchParams();
  if (params?.maxDistanceKm) q.set('maxDistanceKm', String(params.maxDistanceKm));
  if (params?.minQuantity) q.set('minQuantity', String(params.minQuantity));
  if (params?.maxSafeMinutesLeft) q.set('maxSafeMinutesLeft', String(params.maxSafeMinutesLeft));
  return apiRequest<{
    ngoLocation: { lat: number; lng: number; area: string; addressLine: string };
    donations: Array<
      FoodListingView & {
        straightDistanceKm: number;
        estimatedRoadDistanceKm: number;
        estimatedTravelMinutes: number;
        remainingSafeMinutes: number;
        canCompleteBeforeDeadline: boolean;
        isSimulatedTravelEstimate: boolean;
      }
    >;
  }>(`/ngo/nearby-donations?${q.toString()}`, { token });
}

export function optimizeRouteApi(
  token: string,
  start: { lat: number; lng: number },
  stops: Array<{
    id: string;
    label: string;
    lat: number;
    lng: number;
    safeDeadline?: string;
    pickupDeadline?: string;
  }>,
  profile: 'driving' | 'walking' | 'cycling' = 'driving'
) {
  return apiRequest<{
    optimized: {
      provider: string;
      isSimulated: boolean;
      safetyPrioritized: boolean;
      orderedStops: Array<{
        id: string;
        label: string;
        lat: number;
        lng: number;
        orderIndex: number;
        legDistanceKm: number;
        legDurationMinutes: number;
      }>;
      totalDistanceKm: number;
      totalDurationMinutes: number;
      routeCoordinates: [number, number][];
    };
  }>('/geo/optimize-route', {
    method: 'POST',
    token,
    body: JSON.stringify({ start, stops, profile }),
  });
}

export function fetchAdminGeoAnalytics(
  token: string,
  filters?: { city?: string; category?: string; activityStatus?: string }
) {
  const q = new URLSearchParams();
  if (filters?.city) q.set('city', filters.city);
  if (filters?.category) q.set('category', filters.category);
  if (filters?.activityStatus) q.set('activityStatus', filters.activityStatus);
  return apiRequest<{
    privacyNote: string;
    summary: {
      registeredRestaurants: number;
      registeredNgos: number;
      activeFestivals: number;
      activeSurplusMeals: number;
      completedRescuedMeals: number;
    };
    localityMetrics: Array<{
      area: string;
      lat: number;
      lng: number;
      activeSurplusMeals: number;
      rescuedMeals: number;
      ngoDemandMeals: number;
      ordersCount: number;
    }>;
    featureCollection: {
      type: 'FeatureCollection';
      features: Array<{
        type: 'Feature';
        geometry: { type: 'Point'; coordinates: [number, number] };
        properties: {
          kind: string;
          id: string;
          name: string;
          area: string;
          verificationStatus: string;
          weight: number;
        };
      }>;
    };
  }>(`/admin/geo-analytics?${q.toString()}`, { token });
}
