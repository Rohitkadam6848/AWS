import React from 'react';
import { NearbyProvider } from '../../types/api';
import { FoodMapPopup } from './FoodMapPopup';
import { MapboxMap, MapMarkerConfig } from './MapboxMap';
import { MapLegend } from './MapLegend';
import { toRestaurantMarker } from './RestaurantMarker';

interface RestaurantMapProps {
  center: { lat: number; lng: number };
  providers: NearbyProvider[];
  selectedProviderId?: string | null;
  onSelectProvider?: (provider: NearbyProvider | null) => void;
  onCalculateRoute?: (provider: NearbyProvider) => void;
  heightClassName?: string;
}

export const RestaurantMap: React.FC<RestaurantMapProps> = ({
  center,
  providers,
  selectedProviderId,
  onSelectProvider,
  onCalculateRoute,
  heightClassName = 'h-[420px]',
}) => {
  const markers: MapMarkerConfig[] = [
    {
      id: 'customer_pin',
      lat: center.lat,
      lng: center.lng,
      color: '#2563EB', // Blue: Customer location
      title: 'Your Selected Location',
    },
    ...providers.map((p) =>
      toRestaurantMarker(p, p.id === selectedProviderId, (prov) => onSelectProvider?.(prov))
    ),
  ];

  const selected = providers.find((p) => p.id === selectedProviderId) || null;

  return (
    <div className="relative">
      <MapboxMap
        center={[center.lng, center.lat]}
        zoom={12.4}
        heightClassName={heightClassName}
        markers={markers}
        bottomLeftOverlay={<MapLegend />}
      />
      {selected && (
        <div className="absolute right-3 top-3 z-20">
          <FoodMapPopup
            provider={selected}
            onClose={() => onSelectProvider?.(null)}
            onCalculateRoute={onCalculateRoute}
          />
        </div>
      )}
    </div>
  );
};
