import { useCallback, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getCurrentBrowserPosition } from '../services/geolocationService';
import { reverseGeocode } from '../services/mapboxService';
import { RootState, setActiveLocation, setLocationPermission } from '../store/store';

export function useGeolocation() {
  const dispatch = useDispatch();
  const { activeLocation, locationPermission } = useSelector((s: RootState) => s.auth);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectCurrentLocation = useCallback(async () => {
    // Do not repeatedly pester the user if permission was already explicitly denied
    if (locationPermission === 'denied') {
      setError('Location permission was denied. Enable browser location or pick an address below.');
      return null;
    }

    setDetecting(true);
    setError(null);
    try {
      const coords = await getCurrentBrowserPosition();
      dispatch(setLocationPermission('granted'));
      const geo = await reverseGeocode(coords.lat, coords.lng);
      const next = {
        label: geo.locality || geo.name,
        formattedAddress: geo.formattedAddress,
        locality: geo.locality,
        area: geo.locality,
        city: geo.city,
        state: geo.state,
        country: geo.country,
        postalCode: geo.postalCode,
        lat: coords.lat,
        lng: coords.lng,
        source: 'GPS' as const,
      };
      dispatch(setActiveLocation(next));
      return next;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to detect location';
      if (message === 'PERMISSION_DENIED') {
        dispatch(setLocationPermission('denied'));
        setError('Location access denied. Search or pick an address manually.');
      } else if (message === 'GEOLOCATION_UNAVAILABLE') {
        dispatch(setLocationPermission('unavailable'));
        setError('GPS / Geolocation is not supported in this browser.');
      } else {
        setError('GPS signal unavailable right now. Please select a Pune locality.');
      }
      return null;
    } finally {
      setDetecting(false);
    }
  }, [dispatch, locationPermission]);

  return {
    activeLocation,
    locationPermission,
    detecting,
    error,
    clearError: () => setError(null),
    detectCurrentLocation,
  };
}
