import { useEffect, useState } from 'react';
import {
  fetchNearbyDiscovery,
  NearbyDiscoveryResult,
  NearbyQueryParams,
} from '../services/geospatialService';

export function useNearbyRestaurants(params: NearbyQueryParams) {
  const [data, setData] = useState<NearbyDiscoveryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);

    fetchNearbyDiscovery(params, controller.signal)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active && err?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load nearby food');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    params.lat,
    params.lng,
    params.radiusKm,
    params.bounds?.swLat,
    params.bounds?.swLng,
    params.bounds?.neLat,
    params.bounds?.neLng,
    params.search,
    params.dietaryType,
    params.cuisine,
    params.minRating,
    params.minDiscount,
    params.maxPrice,
    params.listingType,
    params.fulfillment,
    params.expiringSoon,
    params.minQuantity,
    params.sort,
  ]);

  return {
    providers: data?.providers ?? [],
    listings: data?.listings ?? [],
    distanceMethodology: data?.distanceMethodology ?? '',
    loading,
    error,
  };
}
