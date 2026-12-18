import React, { useState } from 'react';
import { Clock, MapPin, ShieldCheck, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Restaurant } from '../../types/api';

interface RestaurantCardProps {
  restaurant: Restaurant;
  offerLabel?: string;
  surplusCount?: number;
}

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80';

export const RestaurantCard: React.FC<RestaurantCardProps> = ({
  restaurant,
  offerLabel,
  surplusCount,
}) => {
  const [imgSrc, setImgSrc] = useState(restaurant.imageUrl || FALLBACK_IMG);

  return (
    <Link
      to={`/restaurants/${restaurant.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#E8E8E8] bg-white p-3 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-elevated"
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#F8F8F8]">
        <img
          src={imgSrc}
          alt={restaurant.name}
          loading="lazy"
          onError={() => setImgSrc(FALLBACK_IMG)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        {offerLabel && (
          <span className="absolute bottom-2.5 left-2.5 rounded-lg bg-[#E23744] px-2.5 py-1 text-xs font-bold text-white shadow-sm">
            {offerLabel}
          </span>
        )}
        {!restaurant.isOpen && (
          <span className="absolute right-2.5 top-2.5 rounded-md bg-[#1C1C1C]/85 px-2.5 py-1 text-[11px] font-semibold text-white">
            Currently Closed
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-1.5 px-1 pb-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate font-display text-base font-bold text-[#1C1C1C] group-hover:text-[#E23744]">
            {restaurant.name}
          </h3>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#24963F] px-1.5 py-0.5 text-xs font-bold text-white">
            {restaurant.rating.toFixed(1)}
            <Star className="h-3 w-3 fill-current" />
          </span>
        </div>

        <p className="truncate text-xs text-[#696969]">{restaurant.cuisines.join(', ')}</p>

        <div className="mt-1 flex items-center justify-between text-xs text-[#696969]">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E23744]" />
            {restaurant.location.area}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#1C1C1C]">
            <Clock className="h-3.5 w-3.5 text-[#696969]" />
            {restaurant.avgPrepMinutes + 12} mins
          </span>
        </div>

        <div className="mt-1 flex items-center justify-between border-t border-[#F0F0F0] pt-2 text-[11px]">
          <span className="inline-flex items-center gap-1 text-[#24963F] font-medium">
            <ShieldCheck className="h-3.5 w-3.5" /> FSSAI Verified
          </span>
          {typeof surplusCount === 'number' && surplusCount > 0 && (
            <span className="font-semibold text-[#E23744]">
              {surplusCount} rescue deal{surplusCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};
