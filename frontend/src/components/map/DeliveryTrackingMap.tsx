import React from 'react';
import { Crosshair, Info } from 'lucide-react';
import { MapboxMap, MapMarkerConfig } from './MapboxMap';
import { MapLegend } from './MapLegend';

interface DeliveryTrackingMapProps {
  pickup: { lat: number; lng: number; label: string };
  drop: { lat: number; lng: number; label: string };
  driver?: { lat: number; lng: number; label: string } | null;
  routeCoordinates: [number, number][];
  isSimulatedRoute: boolean;
}

export const DeliveryTrackingMap: React.FC<DeliveryTrackingMapProps> = ({
  pickup,
  drop,
  driver,
  routeCoordinates,
  isSimulatedRoute,
}) => {
  const markers: MapMarkerConfig[] = [
    {
      id: 'pickup',
      lat: pickup.lat,
      lng: pickup.lng,
      color: '#E23744',
      title: `Pickup: ${pickup.label}`,
    },
    {
      id: 'drop',
      lat: drop.lat,
      lng: drop.lng,
      color: '#2563EB',
      title: `Drop-off: ${drop.label}`,
    },
  ];

  if (driver) {
    markers.push({
      id: 'driver',
      lat: driver.lat,
      lng: driver.lng,
      color: '#24963F',
      title: `Partner: ${driver.label}`,
      selected: true,
    });
  }

  const centerLng = driver ? driver.lng : (pickup.lng + drop.lng) / 2;
  const centerLat = driver ? driver.lat : (pickup.lat + drop.lat) / 2;

  return (
    <div className="space-y-2">
      <MapboxMap
        center={[centerLng, centerLat]}
        zoom={13}
        heightClassName="h-80 md:h-96"
        markers={markers}
        routeCoordinates={routeCoordinates}
        topLeftOverlay={
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-white/95 px-3 py-1.5 text-xs font-bold text-[#1C1C1C] shadow-sm">
            <Crosshair className="h-3.5 w-3.5 text-[#E23744]" />
            Live Delivery Map
          </div>
        }
        bottomLeftOverlay={
          <MapLegend
            items={[
              { label: 'Kitchen Pickup', color: '#E23744' },
              { label: 'Delivery Partner', color: '#24963F' },
              { label: 'Customer Drop-off', color: '#2563EB' },
            ]}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8E8] bg-white px-3.5 py-2 text-[11px] text-[#696969]">
        <span className="inline-flex items-center gap-1">
          <Info className="h-3.5 w-3.5 text-[#E23744]" />
          {isSimulatedRoute
            ? 'Simulated Pune Road Route (Mapbox Directions ready when live credentials are active)'
            : 'Mapbox Directions Road Route • Estimated duration only'}
        </span>
      </div>
    </div>
  );
};
