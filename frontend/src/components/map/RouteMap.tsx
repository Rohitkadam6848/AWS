import React from 'react';
import { Info, Navigation } from 'lucide-react';
import { RouteInfo } from '../../types/api';
import { MapboxMap } from './MapboxMap';
import { MapLegend } from './MapLegend';

interface RouteMapProps {
  from: { lat: number; lng: number; label: string };
  to: { lat: number; lng: number; label: string };
  route: RouteInfo;
  heightClassName?: string;
}

export const RouteMap: React.FC<RouteMapProps> = ({
  from,
  to,
  route,
  heightClassName = 'h-72',
}) => {
  return (
    <div className="space-y-2">
      <MapboxMap
        center={[(from.lng + to.lng) / 2, (from.lat + to.lat) / 2]}
        zoom={12.5}
        heightClassName={heightClassName}
        markers={[
          { id: 'route_from', lat: from.lat, lng: from.lng, color: '#E23744', title: from.label },
          { id: 'route_to', lat: to.lat, lng: to.lng, color: '#24963F', title: to.label },
        ]}
        routeCoordinates={route.coordinates}
        alternativeRoutes={route.alternatives?.slice(1).map((a) => a.coordinates) || []}
        bottomLeftOverlay={
          <MapLegend
            items={[
              { label: from.label, color: '#E23744' },
              { label: to.label, color: '#24963F' },
            ]}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8E8] bg-white px-3.5 py-2 text-xs text-[#696969]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C1C1C]">
          <Navigation className="h-3.5 w-3.5 text-[#E23744]" />
          {route.distanceKm} km road distance • Est. {route.durationMinutes} min (
          {route.profile || 'driving'})
        </span>
        <span className="inline-flex items-center gap-1 text-[11px]">
          <Info className="h-3 w-3 text-[#696969]" />
          {route.isSimulated
            ? 'Simulated Pune estimate (estimated duration only)'
            : 'Mapbox Directions (estimated duration, not guaranteed)'}
        </span>
      </div>
    </div>
  );
};
