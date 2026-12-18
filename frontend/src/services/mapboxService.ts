export interface GeocodeSuggestion {
  id: string;
  name: string;
  formattedAddress: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  lat: number;
  lng: number;
  isFallback?: boolean;
}

const PUNE_FALLBACK_PLACES: GeocodeSuggestion[] = [
  {
    id: 'pune_kp',
    name: 'Koregaon Park',
    formattedAddress: 'North Main Road, Koregaon Park, Pune, Maharashtra 411001, India',
    locality: 'Koregaon Park',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411001',
    country: 'India',
    lat: 18.5362,
    lng: 73.894,
    isFallback: true,
  },
  {
    id: 'pune_vn',
    name: 'Viman Nagar',
    formattedAddress: 'Datta Mandir Chowk, Viman Nagar, Pune, Maharashtra 411014, India',
    locality: 'Viman Nagar',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411014',
    country: 'India',
    lat: 18.5679,
    lng: 73.9143,
    isFallback: true,
  },
  {
    id: 'pune_sn',
    name: 'Shivajinagar / JM Road',
    formattedAddress: 'Jangli Maharaj Road, Shivajinagar, Pune, Maharashtra 411005, India',
    locality: 'Shivajinagar',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411005',
    country: 'India',
    lat: 18.5308,
    lng: 73.8475,
    isFallback: true,
  },
  {
    id: 'pune_baner',
    name: 'Baner / Balewadi High Street',
    formattedAddress: 'Balewadi High Street, Baner, Pune, Maharashtra 411045, India',
    locality: 'Baner',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411045',
    country: 'India',
    lat: 18.559,
    lng: 73.7868,
    isFallback: true,
  },
  {
    id: 'pune_kn',
    name: 'Kalyani Nagar',
    formattedAddress: 'Central Avenue, Kalyani Nagar, Pune, Maharashtra 411006, India',
    locality: 'Kalyani Nagar',
    city: 'Pune',
    state: 'Maharashtra',
    postalCode: '411006',
    country: 'India',
    lat: 18.5463,
    lng: 73.9033,
    isFallback: true,
  },
];

export function getMapboxToken(): string {
  const tok = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
  if (!tok || tok.startsWith('your_')) return '';
  return tok;
}

export function isMapboxConfigured(): boolean {
  return Boolean(getMapboxToken());
}

function parseMapboxFeatureContext(
  contexts: Array<{ id?: string; text?: string }> | undefined
): { locality: string; city: string; state: string; postalCode: string; country: string } {
  let locality = '';
  let city = 'Pune';
  let state = 'Maharashtra';
  let postalCode = '411001';
  let country = 'India';

  for (const ctx of contexts || []) {
    const id = ctx.id || '';
    const text = ctx.text || '';
    if (!text) continue;
    if (id.startsWith('neighborhood') || id.startsWith('locality')) locality = locality || text;
    else if (id.startsWith('place')) city = text;
    else if (id.startsWith('region')) state = text;
    else if (id.startsWith('postcode')) postalCode = text;
    else if (id.startsWith('country')) country = text;
  }

  return { locality: locality || city, city, state, postalCode, country };
}

export async function searchAddresses(
  query: string,
  proximity?: { lat: number; lng: number },
  signal?: AbortSignal
): Promise<GeocodeSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const localMatches = PUNE_FALLBACK_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(trimmed.toLowerCase()) ||
      p.formattedAddress.toLowerCase().includes(trimmed.toLowerCase())
  );

  const token = getMapboxToken();
  if (!token) return localMatches;

  try {
    const prox = proximity ? `&proximity=${proximity.lng},${proximity.lat}` : '&proximity=73.894,18.5362';
    const url =
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(trimmed)}.json` +
      `?country=IN&limit=5${prox}&types=address,poi,locality,neighborhood,place&access_token=${encodeURIComponent(token)}`;

    const res = await fetch(url, { signal });
    if (!res.ok) return localMatches;
    const json = (await res.json()) as {
      features?: Array<{
        id: string;
        text?: string;
        place_name?: string;
        center?: [number, number];
        context?: Array<{ id?: string; text?: string }>;
      }>;
    };

    const mapped = (json.features || [])
      .filter((f) => Array.isArray(f.center) && f.center.length >= 2)
      .map((f) => {
        const ctx = parseMapboxFeatureContext(f.context);
        return {
          id: f.id,
          name: f.text || f.place_name || trimmed,
          formattedAddress: f.place_name || trimmed,
          locality: ctx.locality || f.text || 'Pune',
          city: ctx.city,
          state: ctx.state,
          postalCode: ctx.postalCode,
          country: ctx.country,
          lng: Number(f.center![0].toFixed(6)),
          lat: Number(f.center![1].toFixed(6)),
        };
      });

    return mapped.length > 0 ? mapped : localMatches;
  } catch {
    return localMatches;
  }
}

export async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<GeocodeSuggestion> {
  const nearestFallback = [...PUNE_FALLBACK_PLACES].sort((a, b) => {
    const da = (a.lat - lat) ** 2 + (a.lng - lng) ** 2;
    const db = (b.lat - lat) ** 2 + (b.lng - lng) ** 2;
    return da - db;
  })[0];

  const token = getMapboxToken();
  if (!token) {
    return {
      ...nearestFallback,
      id: `rev_${lat.toFixed(4)}_${lng.toFixed(4)}`,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      formattedAddress: `Pinned near ${nearestFallback.locality}, Pune (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    };
  }

  try {
    const url =
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json` +
      `?limit=1&access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('Reverse geocode error');
    const json = (await res.json()) as {
      features?: Array<{
        id: string;
        text?: string;
        place_name?: string;
        context?: Array<{ id?: string; text?: string }>;
      }>;
    };
    const f = json.features?.[0];
    if (!f) throw new Error('No feature');
    const ctx = parseMapboxFeatureContext(f.context);
    return {
      id: f.id,
      name: f.text || ctx.locality,
      formattedAddress: f.place_name || `${ctx.locality}, ${ctx.city}`,
      locality: ctx.locality,
      city: ctx.city,
      state: ctx.state,
      postalCode: ctx.postalCode,
      country: ctx.country,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    };
  } catch {
    return {
      ...nearestFallback,
      id: `rev_${lat.toFixed(4)}_${lng.toFixed(4)}`,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      formattedAddress: `Pinned near ${nearestFallback.locality}, Pune`,
    };
  }
}
