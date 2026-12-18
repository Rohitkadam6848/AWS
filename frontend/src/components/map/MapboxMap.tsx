import React, { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { AlertCircle, MapPin } from 'lucide-react';
import { useMapbox } from '../../hooks/useMapbox';

export interface MapMarkerConfig {
  id: string;
  lat: number;
  lng: number;
  color: string;
  title?: string;
  badgeText?: string;
  selected?: boolean;
  draggable?: boolean;
  onClick?: () => void;
  onDragEnd?: (lat: number, lng: number) => void;
}

interface MapboxMapProps {
  center: [number, number]; // [lng, lat]
  zoom?: number;
  heightClassName?: string;
  markers?: MapMarkerConfig[];
  routeCoordinates?: [number, number][]; // [lat, lng]
  alternativeRoutes?: [number, number][][]; // array of [lat, lng][]
  polygonGeoJson?: { type: 'FeatureCollection'; features: unknown[] } | null;
  clusterFeatureCollection?: {
    type: 'FeatureCollection';
    features: Array<{
      type: 'Feature';
      geometry: { type: 'Point'; coordinates: [number, number] };
      properties: Record<string, unknown>;
    }>;
  } | null;
  showHeatmap?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  onBoundsMoved?: (bounds: { swLat: number; swLng: number; neLat: number; neLng: number }) => void;
  topLeftOverlay?: React.ReactNode;
  bottomLeftOverlay?: React.ReactNode;
  bottomRightOverlay?: React.ReactNode;
  className?: string;
}

export const MapboxMap: React.FC<MapboxMapProps> = ({
  center,
  zoom = 12.5,
  heightClassName = 'h-80',
  markers = [],
  routeCoordinates,
  alternativeRoutes = [],
  polygonGeoJson,
  clusterFeatureCollection,
  showHeatmap = false,
  onMapClick,
  onBoundsMoved,
  topLeftOverlay,
  bottomLeftOverlay,
  bottomRightOverlay,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const markerObjsRef = useRef<mapboxgl.Marker[]>([]);
  const { mapRef, loaded, mapError, hasToken } = useMapbox(containerRef, {
    center,
    zoom,
    onMoveEnd: onBoundsMoved,
  });

  // Recenter smoothly when target center updates explicitly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    map.easeTo({ center, duration: 500 });
  }, [center[0], center[1], loaded]);

  // Map click handler
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onMapClick) return;
    const handler = (e: mapboxgl.MapMouseEvent) => {
      onMapClick(Number(e.lngLat.lat.toFixed(6)), Number(e.lngLat.lng.toFixed(6)));
    };
    map.on('click', handler);
    return () => {
      map.off('click', handler);
    };
  }, [onMapClick, loaded]);

  // Render DOM markers with Zomato/FeastSave styling
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markerObjsRef.current.forEach((m) => m.remove());
    markerObjsRef.current = [];

    markers.forEach((cfg) => {
      const el = document.createElement('div');
      el.className = 'feastsave-map-pin cursor-pointer transition-transform';
      el.style.width = cfg.selected ? '32px' : '24px';
      el.style.height = cfg.selected ? '32px' : '24px';
      el.style.borderRadius = '9999px';
      el.style.backgroundColor = cfg.color;
      el.style.border = cfg.selected ? '3px solid #1C1C1C' : '2.5px solid #FFFFFF';
      el.style.boxShadow = cfg.selected
        ? '0 6px 16px rgba(226, 55, 68, 0.4)'
        : '0 2px 8px rgba(0,0,0,0.28)';
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.color = '#FFFFFF';
      el.style.fontSize = '10px';
      el.style.fontWeight = '700';
      if (cfg.badgeText) {
        el.textContent = cfg.badgeText;
      }
      if (cfg.title) {
        el.title = cfg.title;
      }

      if (cfg.onClick) {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          cfg.onClick?.();
        });
      }

      const marker = new mapboxgl.Marker({
        element: el,
        draggable: Boolean(cfg.draggable),
      })
        .setLngLat([cfg.lng, cfg.lat])
        .addTo(map);

      if (cfg.draggable && cfg.onDragEnd) {
        marker.on('dragend', () => {
          const ll = marker.getLngLat();
          cfg.onDragEnd?.(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
        });
      }

      markerObjsRef.current.push(marker);
    });
  }, [markers, loaded]);

  // Render Routes, Polygons, Clustering & Heatmap layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;

    // 1. Isochrone / Coverage polygon layer
    const polySourceId = 'feastsave-coverage-source';
    const polyFillId = 'feastsave-coverage-fill';
    const polyLineId = 'feastsave-coverage-line';

    if (polygonGeoJson && polygonGeoJson.features?.length) {
      const existing = map.getSource(polySourceId) as mapboxgl.GeoJSONSource | undefined;
      if (existing) {
        existing.setData(polygonGeoJson as GeoJSON.FeatureCollection);
      } else {
        map.addSource(polySourceId, {
          type: 'geojson',
          data: polygonGeoJson as GeoJSON.FeatureCollection,
        });
        map.addLayer({
          id: polyFillId,
          type: 'fill',
          source: polySourceId,
          paint: {
            'fill-color': '#E23744',
            'fill-opacity': 0.14,
          },
        });
        map.addLayer({
          id: polyLineId,
          type: 'line',
          source: polySourceId,
          paint: {
            'line-color': '#E23744',
            'line-width': 2,
          },
        });
      }
    } else if (map.getLayer(polyFillId)) {
      map.removeLayer(polyFillId);
      if (map.getLayer(polyLineId)) map.removeLayer(polyLineId);
      if (map.getSource(polySourceId)) map.removeSource(polySourceId);
    }

    // 2. Alternative + Primary Route Polylines
    const altSourceId = 'feastsave-alt-routes-source';
    const altLayerId = 'feastsave-alt-routes-line';
    if (alternativeRoutes.length > 0) {
      const altData: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: alternativeRoutes.map((coords) => ({
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: coords.map(([lat, lng]) => [lng, lat]),
          },
        })),
      };
      const src = map.getSource(altSourceId) as mapboxgl.GeoJSONSource | undefined;
      if (src) src.setData(altData);
      else {
        map.addSource(altSourceId, { type: 'geojson', data: altData });
        map.addLayer({
          id: altLayerId,
          type: 'line',
          source: altSourceId,
          paint: { 'line-color': '#696969', 'line-width': 3, 'line-dasharray': [2, 2], 'line-opacity': 0.65 },
        });
      }
    } else if (map.getLayer(altLayerId)) {
      map.removeLayer(altLayerId);
      if (map.getSource(altSourceId)) map.removeSource(altSourceId);
    }

    const routeSourceId = 'feastsave-route-source';
    const routeLayerId = 'feastsave-route-line';
    if (routeCoordinates && routeCoordinates.length > 1) {
      const routeData: GeoJSON.Feature = {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: routeCoordinates.map(([lat, lng]) => [lng, lat]),
        },
      };
      const src = map.getSource(routeSourceId) as mapboxgl.GeoJSONSource | undefined;
      if (src) src.setData(routeData);
      else {
        map.addSource(routeSourceId, { type: 'geojson', data: routeData });
        map.addLayer({
          id: routeLayerId,
          type: 'line',
          source: routeSourceId,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#E23744', 'line-width': 4.5 },
        });
      }
    } else if (map.getLayer(routeLayerId)) {
      map.removeLayer(routeLayerId);
      if (map.getSource(routeSourceId)) map.removeSource(routeSourceId);
    }

    // 3. Clustered GeoJSON & Optional Heatmap Layer
    const clusterSrcId = 'feastsave-cluster-source';
    const clusterLayerId = 'feastsave-clusters';
    const clusterCountId = 'feastsave-cluster-count';
    const heatLayerId = 'feastsave-heatmap';

    if (clusterFeatureCollection && clusterFeatureCollection.features.length > 0) {
      const src = map.getSource(clusterSrcId) as mapboxgl.GeoJSONSource | undefined;
      if (src) {
        src.setData(clusterFeatureCollection as GeoJSON.FeatureCollection);
      } else {
        map.addSource(clusterSrcId, {
          type: 'geojson',
          data: clusterFeatureCollection as GeoJSON.FeatureCollection,
          cluster: !showHeatmap,
          clusterMaxZoom: 14,
          clusterRadius: 42,
        });
        if (showHeatmap) {
          map.addLayer({
            id: heatLayerId,
            type: 'heatmap',
            source: clusterSrcId,
            paint: {
              'heatmap-weight': ['coalesce', ['get', 'weight'], 1],
              'heatmap-intensity': 1.1,
              'heatmap-radius': 28,
              'heatmap-opacity': 0.65,
              'heatmap-color': [
                'interpolate',
                ['linear'],
                ['heatmap-density'],
                0,
                'rgba(255,255,255,0)',
                0.3,
                '#24963F',
                0.65,
                '#F5A623',
                1,
                '#E23744',
              ],
            },
          });
        } else {
          map.addLayer({
            id: clusterLayerId,
            type: 'circle',
            source: clusterSrcId,
            filter: ['has', 'point_count'],
            paint: {
              'circle-color': '#E23744',
              'circle-radius': ['step', ['get', 'point_count'], 16, 5, 22, 15, 28],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#FFFFFF',
            },
          });
          map.addLayer({
            id: clusterCountId,
            type: 'symbol',
            source: clusterSrcId,
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['get', 'point_count_abbreviated'],
              'text-size': 11,
            },
            paint: { 'text-color': '#FFFFFF' },
          });
        }
      }
    }
  }, [
    loaded,
    polygonGeoJson,
    routeCoordinates,
    alternativeRoutes,
    clusterFeatureCollection,
    showHeatmap,
  ]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[#E8E8E8] bg-[#F8F8F8] shadow-card ${className}`}
    >
      {hasToken && !mapError ? (
        <div ref={containerRef} className={`w-full ${heightClassName}`} />
      ) : (
        <div
          className={`flex w-full flex-col items-center justify-center bg-[#F8F8F8] p-6 text-center ${heightClassName}`}
        >
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF0F1] text-[#E23744]">
            {hasToken ? <MapPin className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
          </div>
          <p className="text-sm font-bold text-[#1C1C1C]">
            {hasToken ? 'Interactive Mapbox Preview Ready' : 'Mapbox Access Token Missing'}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#696969]">
            {mapError ||
              'Set VITE_MAPBOX_ACCESS_TOKEN in frontend/.env to enable full vector tiles. Showing coordinate summary.'}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2 text-[11px]">
            {markers.slice(0, 6).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={m.onClick}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E8E8] bg-white px-3 py-1 font-semibold text-[#1C1C1C] hover:border-[#E23744]"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                {m.title || `${m.lat.toFixed(3)}, ${m.lng.toFixed(3)}`}
              </button>
            ))}
          </div>
        </div>
      )}

      {topLeftOverlay && (
        <div className="pointer-events-auto absolute left-3 top-3 z-10">{topLeftOverlay}</div>
      )}
      {bottomLeftOverlay && (
        <div className="pointer-events-auto absolute bottom-3 left-3 z-10">{bottomLeftOverlay}</div>
      )}
      {bottomRightOverlay && (
        <div className="pointer-events-auto absolute bottom-8 right-3 z-10">
          {bottomRightOverlay}
        </div>
      )}
    </div>
  );
};
