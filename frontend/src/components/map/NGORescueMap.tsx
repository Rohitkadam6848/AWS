import React, { useState } from 'react';
import { Clock, MapPin, Navigation } from 'lucide-react';
import { RouteInfo } from '../../types/api';
import { MapboxMap, MapMarkerConfig } from './MapboxMap';
import { MapLegend } from './MapLegend';
import { NgoRequirementMapItem, toNgoRequirementMarker } from './NGORequirementMarker';

export interface NgoDonationMapCandidate {
  id: string;
  title: string;
  sellerName: string;
  availableQuantity: number;
  estimatedRoadDistanceKm: number;
  estimatedTravelMinutes: number;
  remainingSafeMinutes: number;
  location: { lat: number; lng: number; area: string };
}

interface NGORescueMapProps {
  center: { lat: number; lng: number; label?: string };
  donations?: NgoDonationMapCandidate[];
  requirements?: NgoRequirementMapItem[];
  activeRoute?: RouteInfo | null;
  onSelectDonation?: (item: NgoDonationMapCandidate) => void;
  onSelectRequirement?: (req: NgoRequirementMapItem) => void;
  onShowRouteTo?: (lat: number, lng: number) => void;
  heightClassName?: string;
}

export const NGORescueMap: React.FC<NGORescueMapProps> = ({
  center,
  donations = [],
  requirements = [],
  activeRoute,
  onSelectDonation,
  onSelectRequirement,
  onShowRouteTo,
  heightClassName = 'h-72',
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const markers: MapMarkerConfig[] = [
    {
      id: 'anchor_hub',
      lat: center.lat,
      lng: center.lng,
      color: '#2563EB',
      title: center.label || 'Active Hub Location',
    },
    ...donations.map((d) => ({
      id: `don_${d.id}`,
      lat: d.location.lat,
      lng: d.location.lng,
      color: '#E23744',
      badgeText: String(d.availableQuantity),
      title: `${d.sellerName}: ${d.title} (${d.availableQuantity} meals)`,
      selected: selectedId === d.id,
      onClick: () => {
        setSelectedId(d.id);
        onSelectDonation?.(d);
      },
    })),
    ...requirements.map((r) =>
      toNgoRequirementMarker(r, selectedId === r.id, (req) => {
        setSelectedId(req.id);
        onSelectRequirement?.(req);
      })
    ),
  ];

  const selectedDonation = donations.find((d) => d.id === selectedId);
  const selectedReq = requirements.find((r) => r.id === selectedId);

  return (
    <div className="space-y-2">
      <MapboxMap
        center={[center.lng, center.lat]}
        zoom={12.3}
        heightClassName={heightClassName}
        markers={markers}
        routeCoordinates={activeRoute?.coordinates}
        bottomLeftOverlay={
          <MapLegend
            items={[
              { label: 'Active Hub', color: '#2563EB' },
              ...(donations.length ? [{ label: 'Surplus Food Sources', color: '#E23744' }] : []),
              ...(requirements.length ? [{ label: 'NGO Meal Needs (Area)', color: '#24963F' }] : []),
            ]}
          />
        }
      />

      {selectedDonation && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E8E8] bg-white p-3 text-xs shadow-sm">
          <div>
            <div className="font-bold text-[#1C1C1C]">
              {selectedDonation.sellerName} &mdash; {selectedDonation.title}
            </div>
            <div className="mt-0.5 flex flex-wrap gap-3 text-[#696969]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#E23744]" />{' '}
                {selectedDonation.estimatedRoadDistanceKm} km (~
                {selectedDonation.estimatedTravelMinutes}m)
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#F5A623]" />{' '}
                {selectedDonation.remainingSafeMinutes}m safe window
              </span>
            </div>
          </div>
          {onShowRouteTo && (
            <button
              type="button"
              onClick={() =>
                onShowRouteTo(selectedDonation.location.lat, selectedDonation.location.lng)
              }
              className="inline-flex items-center gap-1 rounded-xl bg-[#E23744] px-3 py-1.5 font-bold text-white"
            >
              <Navigation className="h-3.5 w-3.5" /> View Pickup Route
            </button>
          )}
        </div>
      )}

      {selectedReq && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#24963F]/30 bg-[#EAF7EE] p-3 text-xs">
          <div>
            <div className="font-bold text-[#1C1C1C]">
              {selectedReq.ngoName}: {selectedReq.title}
            </div>
            <div className="text-[#696969]">
              Area: {selectedReq.area} ({selectedReq.distanceKm} km) • Needs{' '}
              <strong>{selectedReq.remainingMeals}</strong> meals • Urgency:{' '}
              {selectedReq.urgencyLevel}
            </div>
          </div>
          {onShowRouteTo && (
            <button
              type="button"
              onClick={() => onShowRouteTo(selectedReq.lat, selectedReq.lng)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#24963F] px-3 py-1.5 font-bold text-white"
            >
              <Navigation className="h-3.5 w-3.5" /> Route to NGO
            </button>
          )}
        </div>
      )}
    </div>
  );
};
