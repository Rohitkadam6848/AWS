import React, { useState } from 'react';
import {
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { addToCart, RootState, toggleFavoriteLocal, updateQuantity } from '../store/store';
import { FoodListingView } from '../types/api';
import { CountdownTimer } from './ui/CountdownTimer';
import { DiscountBadge } from './ui/DiscountBadge';
import { PriceDisplay } from './ui/PriceDisplay';

interface Props {
  listing: FoodListingView;
  onAdded?: (title: string) => void;
}

const FALLBACK_FOOD_IMG =
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80';

export const FoodCard: React.FC<Props> = ({ listing, onAdded }) => {
  const dispatch = useDispatch();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const cartItem = useSelector((s: RootState) =>
    s.cart.items.find((i) => i.itemId === listing.id)
  );
  const [imgSrc, setImgSrc] = useState(listing.imageUrl || FALLBACK_FOOD_IMG);

  const isFav = Boolean(
    user?.favorites?.includes(listing.id) || user?.favorites?.includes(listing.sellerId)
  );

  const isVeg =
    listing.dietaryType === 'VEG' ||
    listing.dietaryType === 'VEGAN' ||
    listing.dietaryType === 'JAIN';

  const orderType =
    listing.listingType === 'FESTIVAL_SURPLUS'
      ? 'FESTIVAL_SURPLUS'
      : listing.listingType === 'SURPRISE_BOX'
        ? 'SURPRISE_BOX'
        : listing.listingType === 'GROCERY_SURPLUS'
          ? 'GROCERY_SURPLUS'
          : 'SURPLUS';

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
        imageUrl: imgSrc,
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
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E8E8E8] bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated">
      <Link
        to={`/food/${listing.id}`}
        className="relative block aspect-[16/10] overflow-hidden bg-[#F8F8F8]"
      >
        <img
          src={imgSrc}
          alt={listing.title}
          loading="lazy"
          onError={() => setImgSrc(FALLBACK_FOOD_IMG)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <DiscountBadge discountPercent={listing.discountPercent} variant="red" size="md" />
          {listing.listingType === 'FESTIVAL_SURPLUS' && (
            <DiscountBadge
              discountPercent={listing.discountPercent}
              label="Festival Special"
              variant="amber"
            />
          )}
          {listing.listingType === 'SURPRISE_BOX' && (
            <DiscountBadge
              discountPercent={listing.discountPercent}
              label="Surprise Box"
              variant="dark"
            />
          )}
        </div>

        <button
          type="button"
          onClick={handleFavorite}
          aria-label="Toggle favorite"
          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-105 ${
            isFav ? 'text-[#E23744]' : 'text-[#696969] hover:text-[#E23744]'
          }`}
        >
          <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
        </button>

        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
          <CountdownTimer deadlineIso={listing.latestPickupTime} compact />
          <span
            className={`inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold shadow-sm ${
              isVeg ? 'text-[#24963F]' : 'text-[#DC2626]'
            }`}
          >
            <span
              className={`inline-flex h-3 w-3 items-center justify-center rounded-sm border ${
                isVeg ? 'border-[#24963F]' : 'border-[#DC2626]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${isVeg ? 'bg-[#24963F]' : 'bg-[#DC2626]'}`}
              />
            </span>
            {listing.dietaryType}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2 text-xs">
          <Link
            to={
              listing.sellerType === 'RESTAURANT'
                ? `/restaurants/${listing.sellerId}`
                : `/food/${listing.id}`
            }
            className="truncate font-semibold text-[#696969] transition hover:text-[#E23744]"
          >
            {listing.sellerName}
          </Link>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#24963F] px-1.5 py-0.5 text-[11px] font-bold text-white">
            4.7
            <Star className="h-2.5 w-2.5 fill-current" />
          </span>
        </div>

        <Link
          to={`/food/${listing.id}`}
          className="mb-1.5 line-clamp-2 font-display text-[15px] font-bold leading-snug text-[#1C1C1C] transition hover:text-[#E23744]"
        >
          {listing.title}
        </Link>

        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#696969]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[#E23744]" />
            {listing.distanceKm} km
          </span>
          {listing.feasibility.deliveryEligible ? (
            <span className="inline-flex items-center gap-1 text-[#24963F] font-medium">
              <Truck className="h-3.5 w-3.5" /> ~{listing.feasibility.estimatedDeliveryMinutes}m
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#F5A623] font-medium">
              <Store className="h-3.5 w-3.5" /> Takeaway only
            </span>
          )}
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5 text-[11px]">
          <span
            className={`rounded-md px-2 py-0.5 font-semibold ${
              listing.availableQuantity <= 5
                ? 'bg-[#FFF0F1] text-[#E23744]'
                : 'bg-[#EAF7EE] text-[#24963F]'
            }`}
          >
            {listing.availableQuantity <= 5
              ? `Only ${listing.availableQuantity} meals left`
              : `${listing.availableQuantity} meals left`}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#F8F8F8] px-2 py-0.5 text-[#696969]">
            <ShieldCheck className="h-3 w-3 text-[#24963F]" />
            Until {pickupUntilTime}
          </span>
        </div>

        <div className="mt-auto flex items-end justify-between border-t border-[#F0F0F0] pt-3">
          <PriceDisplay
            currentPrice={listing.livePrice}
            originalPrice={listing.originalPrice}
            size="md"
          />

          {cartItem ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-[#E23744] bg-[#FFF0F1] px-1.5 py-1">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() =>
                  dispatch(
                    updateQuantity({ itemId: listing.id, quantity: cartItem.quantity - 1 })
                  )
                }
                className="rounded-lg p-1 text-[#E23744] transition hover:bg-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[18px] text-center text-xs font-bold text-[#E23744]">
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
                className="rounded-lg p-1 text-[#E23744] transition hover:bg-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={listing.availableQuantity <= 0}
              className="rounded-xl border border-[#E23744] bg-[#FFF0F1] px-4 py-2 text-xs font-bold text-[#E23744] transition hover:bg-[#E23744] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Add +
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
