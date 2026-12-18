import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { getMapboxToken } from '../services/mapboxService';

export interface UseMapboxOptions {
  center: [number, number]; // [lng, lat]
  zoom?: number;
  style?: string;
  interactive?: boolean;
  onMoveEnd?: (bounds: { swLat: number; swLng: number; neLat: number; neLng: number }) => void;
}

export function useMapbox(
  containerRef: React.RefObject<HTMLDivElement>,
  options: UseMapboxOptions
) {
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const token = getMapboxToken();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    if (!token) {
      setMapError('Mapbox access token not configured. Displaying fallback location card.');
      return;
    }

    try {
      mapboxgl.accessToken = token;
      const map = new mapboxgl.Map({
        container: el,
        style: options.style || 'mapbox://styles/mapbox/light-v11',
        center: options.center,
        zoom: options.zoom ?? 12.5,
        interactive: options.interactive ?? true,
        attributionControl: true,
      });

      map.addControl(new mapboxgl.NavigationControl({ visualizePitch: false }), 'top-right');
      map.addControl(new mapboxgl.FullscreenControl(), 'top-right');

      map.on('load', () => setLoaded(true));
      map.on('error', () => {
        // Graceful fallback if tiles fail to load in offline environments
        setMapError((prev) => prev || 'Map tiles temporarily unavailable; using interactive controls.');
      });
      if (options.onMoveEnd) {
        map.on('moveend', () => {
          const b = map.getBounds();
          if (b) {
            options.onMoveEnd?.({
              swLat: Number(b.getSouth().toFixed(6)),
              swLng: Number(b.getWest().toFixed(6)),
              neLat: Number(b.getNorth().toFixed(6)),
              neLng: Number(b.getEast().toFixed(6)),
            });
          }
        });
      }

      mapRef.current = map;

      return () => {
        map.remove();
        mapRef.current = null;
        setLoaded(false);
      };
    } catch {
      setMapError('Unable to initialize WebGL Mapbox canvas in this environment.');
    }
  }, [token]);

  return { mapRef, loaded, mapError, hasToken: Boolean(token) };
}
