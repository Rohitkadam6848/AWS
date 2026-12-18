import React from 'react';
import { SlidersHorizontal } from 'lucide-react';

interface MapFilterPanelProps {
  radiusKm: number;
  onRadiusChange: (km: number) => void;
  sort: string;
  onSortChange: (sort: string) => void;
  dietaryType: string;
  onDietaryChange: (diet: string) => void;
  listingType: string;
  onListingTypeChange: (type: string) => void;
  fulfillment: string;
  onFulfillmentChange: (mode: string) => void;
  minRating: string;
  onMinRatingChange: (rating: string) => void;
  expiringSoon: boolean;
  onExpiringSoonToggle: () => void;
}

export const MapFilterPanel: React.FC<MapFilterPanelProps> = ({
  radiusKm,
  onRadiusChange,
  sort,
  onSortChange,
  dietaryType,
  onDietaryChange,
  listingType,
  onListingTypeChange,
  fulfillment,
  onFulfillmentChange,
  minRating,
  onMinRatingChange,
  expiringSoon,
  onExpiringSoonToggle,
}) => {
  return (
    <div className="rounded-2xl border border-[#E8E8E8] bg-white p-3.5 shadow-card space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#696969]">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#E23744]" />
          Location &amp; Food Filters
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {[1, 3, 5, 10, 20].map((km) => (
            <button
              key={km}
              type="button"
              onClick={() => onRadiusChange(km)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                radiusKm === km
                  ? 'bg-[#E23744] text-white'
                  : 'border border-[#E8E8E8] bg-[#F8F8F8] text-[#1C1C1C] hover:border-[#E23744]'
              }`}
            >
              {km} km
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Sort nearby results"
          value={sort}
          onChange={(e) => onSortChange(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="NEAREST">Nearest First</option>
          <option value="DISCOUNT">Highest Discount</option>
          <option value="PRICE_ASC">Lowest Price</option>
          <option value="RATING">Highest Rating</option>
          <option value="URGENCY">Earliest Pickup Deadline</option>
          <option value="RECOMMENDED">Recommended</option>
        </select>

        <select
          aria-label="Filter dietary type"
          value={dietaryType}
          onChange={(e) => onDietaryChange(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="">All Dietary</option>
          <option value="VEG">Pure Veg</option>
          <option value="NON_VEG">Non-Veg</option>
          <option value="VEGAN">Vegan</option>
          <option value="JAIN">Jain</option>
        </select>

        <select
          aria-label="Filter listing type"
          value={listingType}
          onChange={(e) => onListingTypeChange(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="">All Food Types</option>
          <option value="SURPLUS">Restaurant Surplus</option>
          <option value="FESTIVAL_SURPLUS">Festival Surplus</option>
          <option value="SURPRISE_BOX">Surprise Boxes</option>
          <option value="BAKERY_SURPLUS">Bakery Rescue</option>
        </select>

        <select
          aria-label="Filter fulfillment mode"
          value={fulfillment}
          onChange={(e) => onFulfillmentChange(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="">Pickup &amp; Delivery</option>
          <option value="DELIVERY">Delivery Eligible</option>
          <option value="TAKEAWAY">Takeaway Available</option>
        </select>

        <select
          aria-label="Filter minimum rating"
          value={minRating}
          onChange={(e) => onMinRatingChange(e.target.value)}
          className="rounded-xl border border-[#E8E8E8] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1C1C]"
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5★ &amp; above</option>
          <option value="4.7">4.7★ &amp; above</option>
        </select>

        <button
          type="button"
          onClick={onExpiringSoonToggle}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            expiringSoon
              ? 'bg-[#F5A623] text-white'
              : 'border border-[#E8E8E8] bg-[#F8F8F8] text-[#1C1C1C]'
          }`}
        >
          Expiring Soon (&lt;2h)
        </button>
      </div>
    </div>
  );
};
