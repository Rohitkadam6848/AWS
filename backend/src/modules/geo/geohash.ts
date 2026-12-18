import { AppError, haversineDistanceKm } from '../../shared/utils.js';
import { GeoJSONPoint, GeoLocation } from '../../types/domain.js';

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function validateCoordinates(lat: number, lng: number): void {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    Number.isNaN(lat) ||
    Number.isNaN(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    throw new AppError(400, 'INVALID_COORDINATES', 'Coordinates must be valid lat [-90,90] and lng [-180,180]');
  }
}

export function toGeoJSONPoint(lat: number, lng: number): GeoJSONPoint {
  validateCoordinates(lat, lng);
  return {
    type: 'Point',
    coordinates: [Number(lng.toFixed(6)), Number(lat.toFixed(6))], // [longitude, latitude]
  };
}

export function encodeGeohash(lat: number, lng: number, precision = 6): string {
  validateCoordinates(lat, lng);
  let idx = 0;
  let bit = 0;
  let evenBit = true;
  let geohash = '';
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;

  while (geohash.length < precision) {
    if (evenBit) {
      const lngMid = (lngMin + lngMax) / 2;
      if (lng >= lngMid) {
        idx = idx * 2 + 1;
        lngMin = lngMid;
      } else {
        idx = idx * 2;
        lngMax = lngMid;
      }
    } else {
      const latMid = (latMin + latMax) / 2;
      if (lat >= latMid) {
        idx = idx * 2 + 1;
        latMin = latMid;
      } else {
        idx = idx * 2;
        latMax = latMid;
      }
    }
    evenBit = !evenBit;
    if (++bit === 5) {
      geohash += BASE32.charAt(idx);
      bit = 0;
      idx = 0;
    }
  }
  return geohash;
}

export function enrichGeoLocation(loc: GeoLocation): GeoLocation {
  validateCoordinates(loc.lat, loc.lng);
  return {
    ...loc,
    locality: loc.locality || loc.area,
    state: loc.state || 'Maharashtra',
    country: loc.country || 'India',
    postalCode: loc.postalCode || loc.pincode,
    formattedAddress: loc.formattedAddress || `${loc.addressLine}, ${loc.area}, ${loc.city}`,
    geohash: encodeGeohash(loc.lat, loc.lng, 6),
    geoPoint: toGeoJSONPoint(loc.lat, loc.lng),
  };
}

export interface ViewportBounds {
  swLat: number;
  swLng: number;
  neLat: number;
  neLng: number;
}

export function isWithinBounds(lat: number, lng: number, bounds?: ViewportBounds): boolean {
  if (!bounds) return true;
  return (
    lat >= bounds.swLat &&
    lat <= bounds.neLat &&
    lng >= bounds.swLng &&
    lng <= bounds.neLng
  );
}

export function filterAndMeasureByRadius<T extends { location: GeoLocation }>(
  entities: T[],
  centerLat: number,
  centerLng: number,
  radiusKm: number,
  bounds?: ViewportBounds
): Array<T & { straightDistanceKm: number; geohashPrefix: string }> {
  validateCoordinates(centerLat, centerLng);
  const centerHash4 = encodeGeohash(centerLat, centerLng, 4);

  return entities
    .map((entity) => {
      const straightDistanceKm = haversineDistanceKm(
        centerLat,
        centerLng,
        entity.location.lat,
        entity.location.lng
      );
      const geohashPrefix = entity.location.geohash || encodeGeohash(entity.location.lat, entity.location.lng, 6);
      return {
        ...entity,
        straightDistanceKm,
        geohashPrefix,
      };
    })
    .filter((item) => {
      if (bounds && !isWithinBounds(item.location.lat, item.location.lng, bounds)) {
        return false;
      }
      // For wider searches keep exact Haversine radius check; geohash prefix aids DynamoDB GSI partitioning
      void centerHash4;
      return item.straightDistanceKm <= radiusKm;
    })
    .sort((a, b) => a.straightDistanceKm - b.straightDistanceKm);
}
