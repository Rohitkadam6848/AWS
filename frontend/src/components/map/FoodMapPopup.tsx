import React from 'react';
import { Clock, MapPin, Navigation, Star, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NearbyProvider } from '../../types/api';

interface FoodMapPopupProps {
  provider: NearbyProvider;
  onClose?: () => void;
  onCalculateRoute?: (provider: NearbyProvider) => void;
}

export const FoodMapPopup: React.FC<FoodMapPopupProps> = ({
  provider,
  onClose,
  onCalculateRoute,
}) => {
  const pickupDeadlineLabel = provider.earliestPickupDeadline
    ? new Date(provider.earliestPickupDeadline).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'See menu';

  const targetHref =
    provider.markerKind === 'FESTIVAL'
      ? `/festivals`
      : provider.topListings[0]
        ? `/restaurants/${provider.id}`
        : `/restaurants/${provider.id}`;

  return (
    <div className="w-72 overflow-hidden rounded-2xl border border-[#E8E8E8] bg-white shadow-elevated sm:w-80">
      <div className="relative h-28 bg-[#F8F8F8]">
        <img
          src={provider.imageUrl}
          alt={provider.name}
          className="h-full w-full object-cover"
        />
        {provider.maxDiscountPercent > 0 && (
          <span className="absolute bottom-2 left-2 rounded-md bg-[#E23744] px-2 py-0.5 text-[11px] font-bold text-white shadow">
            Up to {provider.maxDiscountPercent}% OFF
          </span>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close provider popup"
            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-[#1C1C1C] shadow hover:bg-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="space-y-2 p-3.5 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="truncate font-display text-sm font-bold text-[#1C1C1C]">
              {provider.name}
            </h4>
            <p className="truncate text-[11px] text-[#696969]">{provider.cuisines.join(', ')}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#24963F] px-1.5 py-0.5 text-[11px] font-bold text-white">
            {provider.rating.toFixed(1)} <Star className="h-2.5 w-2.5 fill-current" />
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F8F8F8] p-2 text-[11px]">
          <div>
            <span className="text-[#696969]">Available:</span>{' '}
            <strong className="text-[#1C1C1C]">{provider.totalMealsAvailable} meals</strong>
          </div>
          <div>
            <span className="text-[#696969]">From:</span>{' '}
            <strong className="text-[#24963F]">
              {provider.startingDiscountedPrice !== null
                ? `₹${provider.startingDiscountedPrice}`
                : 'Regular'}
            </strong>
          </div>
          <div className="col-span-2 flex items-center gap-1 text-[#696969]">
            <MapPin className="h-3 w-3 shrink-0 text-[#E23744]" />
            <span>
              {provider.straightDistanceKm} km straight (~{provider.estimatedRoadDistanceKm} km /{' '}
              {provider.estimatedTravelMinutes}m est.)
            </span>
          </div>
          <div className="col-span-2 flex items-center gap-1 text-[#696969]">
            <Clock className="h-3 w-3 shrink-0 text-[#F5A623]" />
            <span>Pickup before {pickupDeadlineLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <Link
            to={targetHref}
            className="flex-1 rounded-xl bg-[#E23744] py-2 text-center text-xs font-bold text-white transition hover:bg-[#CB202D]"
          >
            View Food
          </Link>
          {onCalculateRoute && (
            <button
              type="button"
              onClick={() => onCalculateRoute(provider)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs font-semibold text-[#1C1C1C] hover:border-[#E23744] hover:text-[#E23744]"
            >
              <Navigation className="h-3.5 w-3.5" /> Route
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
