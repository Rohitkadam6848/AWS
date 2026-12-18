import React, { useState } from 'react';
import { Calendar, Clock, MapPin, Sparkles } from 'lucide-react';
import { FestivalEvent, FoodListingView } from '../../types/api';
import { MapboxMap, MapMarkerConfig } from './MapboxMap';
import { MapLegend } from './MapLegend';

export interface FestivalGeoItem {
  festival: FestivalEvent;
  straightDistanceKm: number;
  availableMeals: number;
  startingPrice: number | null;
  maxDiscountPercent: number;
  earliestPickupDeadline: string | null;
  listings: FoodListingView[];
}

interface FestivalFoodMapProps {
  center: { lat: number; lng: number };
  items: FestivalGeoItem[];
  heightClassName?: string;
}

export const FestivalFoodMap: React.FC<FestivalFoodMapProps> = ({
  center,
  items,
  heightClassName = 'h-80',
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.festival.id || null);
  const selected = items.find((i) => i.festival.id === selectedId) || items[0] || null;

  const markers: MapMarkerConfig[] = [
    {
      id: 'festival_viewer',
      lat: center.lat,
      lng: center.lng,
      color: '#2563EB',
      title: 'Your Location',
    },
    ...items.map((item) => ({
      id: `fest_${item.festival.id}`,
      lat: item.festival.location.lat,
      lng: item.festival.location.lng,
      color: '#F97316',
      badgeText: String(item.availableMeals || 0),
      title: `${item.festival.name} (${item.availableMeals} meals)`,
      selected: item.festival.id === selected?.festival.id,
      onClick: () => setSelectedId(item.festival.id),
    })),
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <MapboxMap
          center={[center.lng, center.lat]}
          zoom={12.2}
          heightClassName={heightClassName}
          markers={markers}
          bottomLeftOverlay={
            <MapLegend
              items={[
                { label: 'Festival & Event Surplus', color: '#F97316' },
                { label: 'Your Location', color: '#2563EB' },
              ]}
            />
          }
        />
      </div>

      <div className="rounded-2xl border border-[#E8E8E8] bg-white p-4 shadow-card">
        {selected ? (
          <div className="space-y-2.5 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0F1] px-2.5 py-0.5 text-[11px] font-bold text-[#E23744]">
              <Sparkles className="h-3 w-3" /> {selected.festival.category}
            </span>
            <h3 className="font-display text-base font-bold text-[#1C1C1C]">
              {selected.festival.name}
            </h3>
            <p className="text-[#696969]">{selected.festival.description}</p>
            <div className="space-y-1 rounded-xl bg-[#F8F8F8] p-3 text-[11px]">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#E23744]" />
                <span>
                  {selected.festival.collectionPoint} ({selected.straightDistanceKm} km away)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#24963F]" />
                <span>
                  Available Meals: <strong>{selected.availableMeals}</strong>{' '}
                  {selected.startingPrice !== null && `• From ₹${selected.startingPrice}`}
                </span>
              </div>
              {selected.earliestPickupDeadline && (
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#F5A623]" />
                  <span>
                    Safe Collection Before{' '}
                    {new Date(selected.earliestPickupDeadline).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-[#696969]">
            Select a festival marker on the map to inspect event surplus details.
          </div>
        )}
      </div>
    </div>
  );
};
