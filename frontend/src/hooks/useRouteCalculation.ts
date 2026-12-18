import { useCallback, useState } from 'react';
import { useSelector } from 'react-redux';
import { calculateRouteApi } from '../services/geospatialService';
import { RootState } from '../store/store';
import { RouteInfo } from '../types/api';

export function useRouteCalculation() {
  const { token } = useSelector((s: RootState) => s.auth);
  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculateRoute = useCallback(
    async (
      from: { lat: number; lng: number },
      to: { lat: number; lng: number },
      profile: 'driving' | 'walking' | 'cycling' = 'driving'
    ) => {
      if (!token) {
        setError('Sign in required to calculate road route');
        return null;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await calculateRouteApi(token, from, to, profile);
        setRoute(res.route);
        return res.route;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Route calculation failed');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  return { route, loading, error, calculateRoute, clearRoute: () => setRoute(null) };
}
