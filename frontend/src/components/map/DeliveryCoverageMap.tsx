import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { fetchRestaurantIsochrone } from '../../services/geospatialService';
import { RestaurantDeliveryConfig } from '../../types/api';
import { MapboxMap } from './MapboxMap';
import { MapLegend } from './MapLegend';

interface DeliveryCoverageMapProps {
  restaurantId: string;
  restaurantName: string;
  lat: number;
  lng: number;
  heightClassName?: string;
}

export const DeliveryCoverageMap: React.FC<DeliveryCoverageMapProps> = ({
  restaurantId,
  restaurantName,
  lat,
  lng,
  heightClassName = 'h-64',
}) => {
  const [polygon, setPolygon] = useState<{ type: 'FeatureCollection'; features: unknown[] } | null>(
    null
  );
  const [config, setConfig] = useState<RestaurantDeliveryConfig | null>(null);
  const [isSimulated, setIsSimulated] = useState(true);

  useEffect(() => {
    if (!restaurantId) return;
    fetchRestaurantIsochrone(restaurantId)
      .then((res) => {
        setPolygon(res.isochrone.featureCollection);
        setConfig(res.deliveryConfig);
        setIsSimulated(res.isochrone.isSimulated);
      })
      .catch(() => {});
  }, [restaurantId, lat, lng]);

  return (
    <div className="space-y-2">
      <MapboxMap
        center={[lng, lat]}
        zoom={11.8}
        heightClassName={heightClassName}
        polygonGeoJson={polygon}
        markers={[
          {
            id: `cov_${restaurantId}`,
            lat,
            lng,
            color: '#E23744',
            title: restaurantName,
            selected: true,
          },
        ]}
        bottomLeftOverlay={
          <MapLegend
            items={[
              { label: restaurantName, color: '#E23744' },
              {
                label: `${config?.maxDeliveryMinutes ?? 30} min Isochrone Coverage`,
                color: '#F87171',
              },
            ]}
          />
        }
      />

      {config && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8E8] bg-[#F8F8F8] px-3.5 py-2 text-[11px] text-[#696969]">
          <span className="inline-flex items-center gap-1 font-medium text-[#1C1C1C]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#24963F]" />
            Max Delivery: {config.maxDeliveryDistanceKm} km / {config.maxDeliveryMinutes} min •
            Supported: {config.supportedAreas.join(', ')}
          </span>
          <span>
            {isSimulated ? 'Simulated coverage contour' : 'Mapbox Isochrone'} (backend validates all
            orders)
          </span>
        </div>
      )}
    </div>
  );
};
