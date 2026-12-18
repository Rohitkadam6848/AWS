import React, { useEffect, useState } from 'react';
import {
  FiClock,
  FiHeart,
  FiMapPin,
  FiMinus,
  FiPlus,
  FiShield,
  FiStar,
  FiTruck,
} from 'react-icons/fi';
import { LuStore } from 'react-icons/lu';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { addToCart, RootState, toggleFavoriteLocal, updateQuantity } from '../store/store';
import { FoodListingView } from '../types/api';

interface Props {
  listing: FoodListingView;
  onAdded?: (title: string) => void;
}

function formatCountdown(deadlineIso: string): string {
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Closed';
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m left`;
}

export const FoodCard: React.FC<Props> = ({ listing, onAdded }) => {
  const dispatch = useDispatch();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const cartItem = useSelector((s: RootState) =>
    s.cart.items.find((i) => i.itemId === listing.id)
  );
  const [countdown, setCountdown] = useState(() => formatCountdown(listing.latestPickupTime));

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(formatCountdown(listing.latestPickupTime));
    }, 30000);
    return () => clearInterval(id);
  }, [listing.latestPickupTime]);

  const isFav = Boolean(
    user?.favorites?.includes(listing.id) || user?.favorites?.includes(listing.sellerId)
  );

  const orderType =
    listing.listingType === 'FESTIVAL_SURPLUS'
      ? 'FESTIVAL_SURPLUS'
      : listing.listingType === 'SURPRISE_BOX'
        ? 'SURPRISE_BOX'
        : listing.listingType === 'GROCERY_SURPLUS'
          ? 'GROCERY_SURPLUS'
          : 'SURPLUS';

  const savings = Math.max(0, listing.originalPrice - listing.livePrice);
  const pickupUntilTime = new Date(listing.latestPickupTime).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const handleAdd = () => {
    dispatch(
      addToCart({
        itemId: listing.id,
        title: listing.title,
        sellerId: listing.sellerId,
        sellerName: listing.sellerName,
        orderType,
        unitOriginalPrice: listing.originalPrice,
        unitPrice: listing.livePrice,
        quantity: 1,
        maxQuantity: listing.availableQuantity,
        dietaryType: listing.dietaryType,
        imageUrl: listing.imageUrl,
      })
    );
    onAdded?.(listing.title);
  };

  const handleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user || !token) return;
    dispatch(toggleFavoriteLocal(listing.id));
    apiRequest(`/users/favorites/${listing.id}`, { method: 'POST', token }).catch(() => {});
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/food/${listing.id}`} className="relative block aspect-[16/10] overflow-hidden bg-emerald-50">
        <img
          src={listing.imageUrl}
          alt={listing.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-bold text-white shadow-sm">
            {listing.discountPercent}% OFF
          </span>
          {listing.listingType === 'FESTIVAL_SURPLUS' && (
            <span className="rounded-lg bg-primary-dark px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
              Festival Special
            </span>
          )}
          {listing.listingType === 'SURPRISE_BOX' && (
            <span className="rounded-lg bg-emerald-900/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
              Surprise Box
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleFavorite}
          aria-label="Toggle favorite"
          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-105 ${
            isFav ? 'text-red-500' : 'text-muted hover:text-red-500'
          }`}
        >
          <FiHeart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
        </button>

        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
            <FiClock className="h-3 w-3 text-amber-300" />
            {countdown}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
              listing.dietaryType === 'VEG' || listing.dietaryType === 'VEGAN' || listing.dietaryType === 'JAIN'
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-orange-100 text-orange-900'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                listing.dietaryType === 'NON_VEG' ? 'bg-red-600' : 'bg-emerald-600'
              }`}
            />
            {listing.dietaryType}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted">
          <Link
            to={listing.sellerType === 'RESTAURANT' ? `/restaurants/${listing.sellerId}` : `/food/${listing.id}`}
            className="truncate font-semibold text-primary-dark hover:underline"
          >
            {listing.sellerName}
          </Link>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-ink">
            <FiStar className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            4.7
          </span>
        </div>

        <Link
          to={`/food/${listing.id}`}
          className="mb-1.5 line-clamp-2 font-display text-[15px] font-bold leading-snug text-ink hover:text-primary"
        >
          {listing.title}
        </Link>

        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <FiMapPin className="h-3.5 w-3.5 text-primary" />
            {listing.distanceKm} km
          </span>
          {listing.feasibility.deliveryEligible ? (
            <span className="inline-flex items-center gap-1 text-emerald-800">
              <FiTruck className="h-3.5 w-3.5" /> ~{listing.feasibility.estimatedDeliveryMinutes}m delivery
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-secondary">
              <LuStore className="h-3.5 w-3.5" /> Takeaway only
            </span>
          )}
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
            {listing.availableQuantity <= 5
              ? `Only ${listing.availableQuantity} meals left`
              : `${listing.availableQuantity} meals left`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
            <FiShield className="h-3 w-3 text-primary" />
            Pickup until {pickupUntilTime}
          </span>
        </div>

        <div className="mt-auto flex items-end justify-between border-t border-[#E5E7EB] pt-3">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-lg font-extrabold text-ink">
                ₹{listing.livePrice}
              </span>
              <span className="text-xs text-muted line-through">₹{listing.originalPrice}</span>
            </div>
            {savings > 0 && (
              <div className="text-[11px] font-semibold text-primary">
                Save ₹{savings} on this meal
              </div>
            )}
          </div>

          {cartItem ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-primary bg-primary-light px-1.5 py-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() =>
                  dispatch(
                    updateQuantity({ itemId: listing.id, quantity: cartItem.quantity - 1 })
                  )
                }
                className="rounded-lg p-1 text-primary-dark hover:bg-white"
              >
                <FiMinus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[18px] text-center text-xs font-bold text-primary-dark">
                {cartItem.quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={cartItem.quantity >= listing.availableQuantity}
                onClick={() =>
                  dispatch(
                    updateQuantity({ itemId: listing.id, quantity: cartItem.quantity + 1 })
                  )
                }
                className="rounded-lg p-1 text-primary-dark hover:bg-white disabled:opacity-40"
              >
                <FiPlus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={listing.availableQuantity <= 0}
              className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add +
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
