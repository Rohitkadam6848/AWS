import { config } from '../../config/env.js';
import { AppError, haversineDistanceKm, minutesBetween } from '../../shared/utils.js';
import { validateCoordinates } from './geohash.js';

export type MapboxProfile = 'driving' | 'walking' | 'cycling';

export interface RouteAlternative {
  distanceKm: number;
  durationMinutes: number;
  coordinates: [number, number][]; // [lat, lng]
  geoJson: {
    type: 'Feature';
    geometry: { type: 'LineString'; coordinates: [number, number][] }; // [lng, lat]
    properties: { distanceKm: number; durationMinutes: number; summary: string };
  };
  summary: string;
}

export interface DirectionsResult {
  provider: 'mapbox-directions' | 'simulated-pune-road-route';
  isSimulated: boolean;
  isEstimatedDurationOnly: true;
  profile: MapboxProfile;
  distanceKm: number;
  durationMinutes: number;
  coordinates: [number, number][]; // [lat, lng]
  geoJson: RouteAlternative['geoJson'];
  alternatives: RouteAlternative[];
}

export interface MatrixEntry {
  destinationIndex: number;
  distanceKm: number;
  durationMinutes: number;
  isSimulated: boolean;
}

export interface OptimizationStop {
  id: string;
  label: string;
  lat: number;
  lng: number;
  safeDeadline?: string;
  pickupDeadline?: string;
  priorityScore?: number;
}

export interface OptimizedRouteResult {
  provider: 'mapbox-optimization' | 'safety-deadline-greedy';
  isSimulated: boolean;
  safetyPrioritized: true;
  orderedStops: Array<OptimizationStop & { orderIndex: number; legDistanceKm: number; legDurationMinutes: number }>;
  totalDistanceKm: number;
  totalDurationMinutes: number;
  routeCoordinates: [number, number][];
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

const usageStats = {
  apiCalls: 0,
  cacheHits: 0,
  fallbackCount: 0,
  rateLimitedCount: 0,
};

export function getMapboxUsageStats() {
  return {
    ...usageStats,
    cacheSize: cache.size,
    configured: Boolean(config.mapbox.accessToken),
  };
}

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  usageStats.cacheHits += 1;
  return entry.value as T;
}

function setCached<T>(key: string, value: T): void {
  if (cache.size > 400) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + config.mapbox.cacheTtlMs });
}

function buildSimulatedRoutePoints(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): [number, number][] {
  const points: [number, number][] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const curve = Math.sin(t * Math.PI) * 0.0022;
    const lat = Number((from.lat + (to.lat - from.lat) * t + curve).toFixed(6));
    const lng = Number((from.lng + (to.lng - from.lng) * t - curve * 0.7).toFixed(6));
    points.push([lat, lng]);
  }
  return points;
}

function profileSpeedKmh(profile: MapboxProfile): number {
  if (profile === 'walking') return 4.8;
  if (profile === 'cycling') return 14;
  return config.delivery.avgSpeedKmh; // 22 km/h Pune arterial speed
}

function isLiveNetworkAllowed(): boolean {
  if (!config.mapbox.accessToken) return false;
  if (config.mapbox.accessToken.startsWith('your_')) return false;
  if (process.env.VITEST === 'true' && process.env.ENABLE_LIVE_MAPBOX_IN_TESTS !== 'true') {
    return false;
  }
  return true;
}

async function fetchMapboxJson<T>(url: string): Promise<T | null> {
  if (!isLiveNetworkAllowed()) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.mapbox.requestTimeoutMs);
  try {
    usageStats.apiCalls += 1;
    const res = await fetch(url, { signal: controller.signal });
    if (res.status === 429) {
      usageStats.rateLimitedCount += 1;
      return null;
    }
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function getDirectionsRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  profile: MapboxProfile = 'driving',
  alternatives = true
): Promise<DirectionsResult> {
  validateCoordinates(from.lat, from.lng);
  validateCoordinates(to.lat, to.lng);

  const key = `dir:${profile}:${alternatives}:${from.lat.toFixed(4)},${from.lng.toFixed(4)}->${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
  const cached = getCached<DirectionsResult>(key);
  if (cached) return cached;

  const token = config.mapbox.accessToken;
  const url =
    `${config.mapbox.apiBaseUrl}/directions/v5/mapbox/${profile}/` +
    `${from.lng},${from.lat};${to.lng},${to.lat}` +
    `?geometries=geojson&overview=full&alternatives=${alternatives ? 'true' : 'false'}&access_token=${encodeURIComponent(token)}`;

  const data = await fetchMapboxJson<{
    routes?: Array<{
      distance: number;
      duration: number;
      weight_name?: string;
      geometry: { coordinates: [number, number][] };
    }>;
  }>(url);

  if (data?.routes && data.routes.length > 0) {
    const mapped: RouteAlternative[] = data.routes.map((r, idx) => {
      const distanceKm = Number((r.distance / 1000).toFixed(2));
      const durationMinutes = Math.max(1, Math.ceil(r.duration / 60));
      const coordsLatLng: [number, number][] = r.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
      const summary = idx === 0 ? 'Recommended Road Route' : `Alternative Route ${idx + 1}`;
      return {
        distanceKm,
        durationMinutes,
        coordinates: coordsLatLng,
        geoJson: {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: r.geometry.coordinates },
          properties: { distanceKm, durationMinutes, summary },
        },
        summary,
      };
    });

    const primary = mapped[0];
    const result: DirectionsResult = {
      provider: 'mapbox-directions',
      isSimulated: false,
      isEstimatedDurationOnly: true,
      profile,
      distanceKm: primary.distanceKm,
      durationMinutes: primary.durationMinutes,
      coordinates: primary.coordinates,
      geoJson: primary.geoJson,
      alternatives: mapped,
    };
    setCached(key, result);
    return result;
  }

  usageStats.fallbackCount += 1;
  const straightKm = haversineDistanceKm(from.lat, from.lng, to.lat, to.lng);
  const detour = profile === 'walking' ? 1.15 : 1.28;
  const distanceKm = Number(Math.max(0.2, straightKm * detour).toFixed(2));
  const durationMinutes = Math.max(2, Math.ceil((distanceKm / profileSpeedKmh(profile)) * 60));
  const coordsLatLng = buildSimulatedRoutePoints(from, to);
  const coordsLngLat: [number, number][] = coordsLatLng.map(([lat, lng]) => [lng, lat]);
  const geoJson: RouteAlternative['geoJson'] = {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: coordsLngLat },
    properties: {
      distanceKm,
      durationMinutes,
      summary: 'Simulated Pune road estimate (Mapbox offline fallback)',
    },
  };

  const fallback: DirectionsResult = {
    provider: 'simulated-pune-road-route',
    isSimulated: true,
    isEstimatedDurationOnly: true,
    profile,
    distanceKm,
    durationMinutes,
    coordinates: coordsLatLng,
    geoJson,
    alternatives: [{ distanceKm, durationMinutes, coordinates: coordsLatLng, geoJson, summary: geoJson.properties.summary }],
  };
  setCached(key, fallback);
  return fallback;
}

export async function getDistanceMatrix(
  origin: { lat: number; lng: number },
  destinations: Array<{ lat: number; lng: number }>,
  profile: MapboxProfile = 'driving'
): Promise<MatrixEntry[]> {
  validateCoordinates(origin.lat, origin.lng);
  if (destinations.length === 0) return [];
  // Respect Mapbox Matrix coordinate limits and control API costs by capping at 10 shortlisted candidates
  const shortlisted = destinations.slice(0, 10);
  shortlisted.forEach((d) => validateCoordinates(d.lat, d.lng));

  const key = `mat:${profile}:${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}:${shortlisted
    .map((d) => `${d.lat.toFixed(3)},${d.lng.toFixed(3)}`)
    .join('|')}`;
  const cached = getCached<MatrixEntry[]>(key);
  if (cached) return cached;

  const coordStr = [`${origin.lng},${origin.lat}`, ...shortlisted.map((d) => `${d.lng},${d.lat}`)].join(';');
  const destIndices = shortlisted.map((_, i) => i + 1).join(';');
  const url =
    `${config.mapbox.apiBaseUrl}/directions-matrix/v1/mapbox/${profile}/${coordStr}` +
    `?sources=0&destinations=${destIndices}&annotations=distance,duration&access_token=${encodeURIComponent(config.mapbox.accessToken)}`;

  const data = await fetchMapboxJson<{
    distances?: Array<Array<number | null>>;
    durations?: Array<Array<number | null>>;
  }>(url);

  if (data?.distances?.[0] && data?.durations?.[0]) {
    const entries: MatrixEntry[] = shortlisted.map((d, idx) => {
      const rawDist = data.distances?.[0]?.[idx];
      const rawDur = data.durations?.[0]?.[idx];
      if (typeof rawDist === 'number' && typeof rawDur === 'number') {
        return {
          destinationIndex: idx,
          distanceKm: Number((rawDist / 1000).toFixed(2)),
          durationMinutes: Math.max(1, Math.ceil(rawDur / 60)),
          isSimulated: false,
        };
      }
      const fallbackKm = Number((haversineDistanceKm(origin.lat, origin.lng, d.lat, d.lng) * 1.28).toFixed(2));
      return {
        destinationIndex: idx,
        distanceKm: fallbackKm,
        durationMinutes: Math.max(2, Math.ceil((fallbackKm / profileSpeedKmh(profile)) * 60)),
        isSimulated: true,
      };
    });
    setCached(key, entries);
    return entries;
  }

  usageStats.fallbackCount += 1;
  const fallbackEntries: MatrixEntry[] = shortlisted.map((d, idx) => {
    const roadKm = Number((haversineDistanceKm(origin.lat, origin.lng, d.lat, d.lng) * 1.28).toFixed(2));
    return {
      destinationIndex: idx,
      distanceKm: roadKm,
      durationMinutes: Math.max(2, Math.ceil((roadKm / profileSpeedKmh(profile)) * 60)),
      isSimulated: true,
    };
  });
  setCached(key, fallbackEntries);
  return fallbackEntries;
}

export async function getIsochronePolygon(
  center: { lat: number; lng: number },
  contoursMinutes: number[] = [15, 25],
  profile: MapboxProfile = 'driving'
) {
  validateCoordinates(center.lat, center.lng);
  const mins = contoursMinutes.slice(0, 3).map((m) => Math.max(5, Math.min(60, Math.round(m))));
  const key = `iso:${profile}:${center.lat.toFixed(4)},${center.lng.toFixed(4)}:${mins.join(',')}`;
  const cached = getCached<{
    provider: string;
    isSimulated: boolean;
    featureCollection: { type: 'FeatureCollection'; features: unknown[] };
  }>(key);
  if (cached) return cached;

  const url =
    `${config.mapbox.apiBaseUrl}/isochrone/v1/mapbox/${profile}/${center.lng},${center.lat}` +
    `?contours_minutes=${mins.join(',')}&polygons=true&access_token=${encodeURIComponent(config.mapbox.accessToken)}`;

  const data = await fetchMapboxJson<{ type: 'FeatureCollection'; features: unknown[] }>(url);
  if (data?.type === 'FeatureCollection' && Array.isArray(data.features)) {
    const result = {
      provider: 'mapbox-isochrone',
      isSimulated: false,
      featureCollection: data,
    };
    setCached(key, result);
    return result;
  }

  usageStats.fallbackCount += 1;
  // Build clean GeoJSON approximate road-reach polygons labeled isSimulated: true
  const features = mins.map((m) => {
    const radiusKm = (profileSpeedKmh(profile) * (m / 60)) / 1.25;
    const coords: [number, number][] = [];
    const steps = 28;
    const latDeg = radiusKm / 111.32;
    const lngDeg = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * 2 * Math.PI;
      coords.push([
        Number((center.lng + lngDeg * Math.cos(angle)).toFixed(6)),
        Number((center.lat + latDeg * Math.sin(angle)).toFixed(6)),
      ]);
    }
    return {
      type: 'Feature',
      properties: { contour: m, metric: 'time', isSimulated: true },
      geometry: { type: 'Polygon', coordinates: [coords] },
    };
  });

  const fallback = {
    provider: 'simulated-isochrone-polygon',
    isSimulated: true,
    featureCollection: { type: 'FeatureCollection' as const, features },
  };
  setCached(key, fallback);
  return fallback;
}

/**
 * Multi-stop Optimization combining Mapbox Optimization API with backend food-safety deadline priority.
 * Never overrides safeConsumptionDeadline order in favor of raw distance minimization.
 */
export async function optimizeDeliveryStops(
  start: { lat: number; lng: number },
  stops: OptimizationStop[],
  profile: MapboxProfile = 'driving'
): Promise<OptimizedRouteResult> {
  validateCoordinates(start.lat, start.lng);
  if (stops.length === 0) {
    return {
      provider: 'safety-deadline-greedy',
      isSimulated: true,
      safetyPrioritized: true,
      orderedStops: [],
      totalDistanceKm: 0,
      totalDurationMinutes: 0,
      routeCoordinates: [],
    };
  }
  if (stops.length > 11) {
    throw new AppError(400, 'TOO_MANY_STOPS', 'Maximum 11 stops supported per route optimization call');
  }
  stops.forEach((s) => validateCoordinates(s.lat, s.lng));

  // If any stops carry food safety deadlines, sort first by earliest deadline urgency before distance tie-breakers
  const nowIsoStr = new Date().toISOString();
  const hasSafetyDeadlines = stops.some((s) => Boolean(s.safeDeadline || s.pickupDeadline));

  let ordered: OptimizationStop[] = [];
  let isSimulated = true;
  let provider: OptimizedRouteResult['provider'] = 'safety-deadline-greedy';
  let routeCoordinates: [number, number][] = [];

  if (!hasSafetyDeadlines && stops.length >= 2 && isLiveNetworkAllowed()) {
    const coords = [`${start.lng},${start.lat}`, ...stops.map((s) => `${s.lng},${s.lat}`)].join(';');
    const url =
      `${config.mapbox.apiBaseUrl}/optimized-trips/v1/mapbox/${profile}/${coords}` +
      `?source=first&roundtrip=false&geometries=geojson&overview=full&access_token=${encodeURIComponent(config.mapbox.accessToken)}`;

    const data = await fetchMapboxJson<{
      code?: string;
      waypoints?: Array<{ waypoint_index: number }>;
      trips?: Array<{ geometry: { coordinates: [number, number][] } }>;
    }>(url);

    if (data?.code === 'Ok' && data.waypoints && data.trips?.[0]) {
      const stopWaypoints = data.waypoints.slice(1);
      ordered = stopWaypoints
        .map((wp, idx) => ({ stop: stops[idx], order: wp.waypoint_index }))
        .sort((a, b) => a.order - b.order)
        .map((item) => item.stop);
      routeCoordinates = data.trips[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
      provider = 'mapbox-optimization';
      isSimulated = false;
    }
  }

  if (ordered.length === 0) {
    // Safety-deadline-aware nearest-feasible greedy heuristic
    const remaining = [...stops];
    let cur = start;
    while (remaining.length > 0) {
      remaining.sort((a, b) => {
        const aDeadline = a.safeDeadline || a.pickupDeadline;
        const bDeadline = b.safeDeadline || b.pickupDeadline;
        if (aDeadline && bDeadline) {
          const diff = minutesBetween(nowIsoStr, aDeadline) - minutesBetween(nowIsoStr, bDeadline);
          if (Math.abs(diff) > 20) return diff; // Prioritize tighter safety deadline first
        } else if (aDeadline && !bDeadline) {
          return -1;
        } else if (!aDeadline && bDeadline) {
          return 1;
        }
        const distA = haversineDistanceKm(cur.lat, cur.lng, a.lat, a.lng);
        const distB = haversineDistanceKm(cur.lat, cur.lng, b.lat, b.lng);
        return distA - distB;
      });
      const nextStop = remaining.shift()!;
      ordered.push(nextStop);
      cur = { lat: nextStop.lat, lng: nextStop.lng };
    }

    let prev = start;
    for (const s of ordered) {
      const seg = buildSimulatedRoutePoints(prev, s);
      routeCoordinates = routeCoordinates.concat(routeCoordinates.length > 0 ? seg.slice(1) : seg);
      prev = s;
    }
  }

  let totalDistanceKm = 0;
  let totalDurationMinutes = 0;
  let prevPoint = start;
  const enrichedStops = ordered.map((s, idx) => {
    const legDistanceKm = Number((haversineDistanceKm(prevPoint.lat, prevPoint.lng, s.lat, s.lng) * 1.28).toFixed(2));
    const legDurationMinutes = Math.max(2, Math.ceil((legDistanceKm / profileSpeedKmh(profile)) * 60));
    totalDistanceKm = Number((totalDistanceKm + legDistanceKm).toFixed(2));
    totalDurationMinutes += legDurationMinutes;
    prevPoint = s;
    return {
      ...s,
      orderIndex: idx + 1,
      legDistanceKm,
      legDurationMinutes,
    };
  });

  return {
    provider,
    isSimulated,
    safetyPrioritized: true,
    orderedStops: enrichedStops,
    totalDistanceKm,
    totalDurationMinutes,
    routeCoordinates,
  };
}
