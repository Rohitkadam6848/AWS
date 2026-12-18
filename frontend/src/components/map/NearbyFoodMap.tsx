import React from 'react';
import { RefreshCw } from 'lucide-react';
import { NearbyProvider, RouteInfo } from '../../types/api';
import { CurrentLocationButton } from './CurrentLocationButton';
import { FoodMapPopup } from './FoodMapPopup';
import { MapboxMap, MapMarkerConfig } from './MapboxMap';
import { MapLegend } from './MapLegend';
import { toRestaurantMarker } from './RestaurantMarker';

interface NearbyFoodMapProps {
  center: { lat: number; lng: number };
  providers: NearbyProvider[];
  selectedProviderId: string | null;
  onSelectProvider: (provider: NearbyProvider | null) => void;
  onSearchThisArea?: (bounds: { swLat: number; swLng: number; neLat: number; neLng: number }) => void;
  onCalculateRoute?: (provider: NearbyProvider) => void;
  activeRoute?: RouteInfo | null;
  heightClassName?: string;
}

export const NearbyFoodMap: React.FC<NearbyFoodMapProps> = ({
  center,
  providers,
  selectedProviderId,
  onSelectProvider,
  onSearchThisArea,
  onCalculateRoute,
  activeRoute,
  heightClassName = 'h-[480px]',
}) => {
  const [movedBounds, setMovedBounds] = React.useState<{
    swLat: number;
    swLng: number;
    neLat: number;
    neLng: number;
  } | null>(null);

  const selectedProvider = providers.find((p) => p.id === selectedProviderId) || null;

  const markers: MapMarkerConfig[] = [
    {
      id: 'user_center',
      lat: center.lat,
      lng: center.lng,
      color: '#2563EB',
      title: 'Your Location',
    },
    ...providers.map((p) =>
      toRestaurantMarker(p, p.id === selectedProviderId, (prov) => onSelectProvider(prov))
    ),
  ];

  const clusterGeoJson =
    providers.length > 0
      ? {
          type: 'FeatureCollection' as const,
          features: providers.map((p) => ({
            type: 'Feature' as const,
            geometry: {
              type: 'Point' as const,
              coordinates: [p.location.lng, p.location.lat] as [number, number],
            },
            properties: { id: p.id, name: p.name, kind: p.markerKind },
          })),
        }
      : null;

  return (
    <div className="relative space-y-2">
      <MapboxMap
        center={[center.lng, center.lat]}
        zoom={12.3}
        heightClassName={heightClassName}
        markers={markers}
        routeCoordinates={activeRoute?.coordinates}
        alternativeRoutes={activeRoute?.alternatives?.slice(1).map((a) => a.coordinates) || []}
        clusterFeatureCollection={clusterGeoJson}
        onBoundsMoved={(b) => setMovedBounds(b)}
        topLeftOverlay={
          <div className="flex flex-wrap items-center gap-2">
            <CurrentLocationButton compact />
            {movedBounds && onSearchThisArea && (
              <button
                type="button"
                onClick={() => {
                  onSearchThisArea(movedBounds);
                  setMovedBounds(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E23744] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#CB202D]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Search This Area
              </button>
            )}
          </div>
        }
        bottomLeftOverlay={<MapLegend />}
      />

      {selectedProvider && (
        <div className="absolute right-3 top-3 z-20">
          <FoodMapPopup
            provider={selectedProvider}
            onClose={() => onSelectProvider(null)}
            onCalculateRoute={onCalculateRoute}
          />
        </div>
      )}

      {activeRoute && (
        <div className="rounded-xl border border-[#E8E8E8] bg-white px-3.5 py-2 text-xs text-[#696969] shadow-sm">
          <strong className="text-[#1C1C1C]">Route Preview:</strong> {activeRoute.distanceKm} km road
          distance • Est. {activeRoute.durationMinutes} min ({activeRoute.profile || 'driving'}) —{' '}
          <span>
            {activeRoute.isSimulated
              ? 'Simulated Pune road estimate'
              : 'Mapbox Directions (estimated duration only, not a guaranteed ETA)'}
          </span>
        </div>
      )}
    </div>
  );
};
