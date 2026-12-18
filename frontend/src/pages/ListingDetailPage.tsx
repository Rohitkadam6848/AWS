import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { CountdownTimer, DiscountBadge, LoadingSkeleton, PriceDisplay } from '../components/ui';
import { apiRequest } from '../services/api';
import { addToCart } from '../store/store';
import { FeasibilityResult, FoodListingView } from '../types/api';

export const ListingDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [data, setData] = useState<{
    listing: FoodListingView;
    pricing: { calculatedPrice: number; discountPercent: number; reason: string };
    feasibility: FeasibilityResult;
  } | null>(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (!id) return;
    apiRequest<NonNullable<typeof data>>(`/listings/${id}`).then(setData);
  }, [id]);

  if (!data) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <LoadingSkeleton count={2} variant="card" />
      </div>
    );
  }

  const { listing, pricing, feasibility } = data;
  const orderType =
    listing.listingType === 'FESTIVAL_SURPLUS'
      ? 'FESTIVAL_SURPLUS'
      : listing.listingType === 'SURPRISE_BOX'
        ? 'SURPRISE_BOX'
        : 'SURPLUS';

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="grid gap-8 rounded-3xl border border-[#E8E8E8] bg-white p-6 shadow-card md:grid-cols-2">
        <div className="relative overflow-hidden rounded-2xl bg-[#F8F8F8]">
          <img
            src={listing.imageUrl}
            alt={listing.title}
            className="h-80 w-full object-cover"
          />
          <div className="absolute left-3 top-3">
            <DiscountBadge discountPercent={pricing.discountPercent} variant="red" size="md" />
          </div>
          <div className="absolute bottom-3 left-3">
            <CountdownTimer deadlineIso={listing.latestPickupTime} />
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#EAF7EE] px-3 py-1 text-xs font-bold text-[#24963F]">
              {listing.dietaryType}
            </span>
            <span className="text-xs font-semibold text-[#696969]">Batch: {listing.batchId}</span>
          </div>

          <h1 className="font-display text-2xl font-bold text-[#1C1C1C]">{listing.title}</h1>
          <p className="text-sm leading-relaxed text-[#696969]">{listing.description}</p>

          <div className="rounded-2xl border border-[#E8E8E8] bg-[#F8F8F8] p-4">
            <div className="flex items-center justify-between gap-2">
              <PriceDisplay
                currentPrice={pricing.calculatedPrice}
                originalPrice={listing.originalPrice}
                size="lg"
              />
              <span className="rounded-full bg-[#FFF0F1] px-3 py-1 text-xs font-bold text-[#E23744]">
                {listing.availableQuantity} meals left
              </span>
            </div>
            <p className="mt-2 text-xs text-[#696969]">
              <strong className="text-[#1C1C1C]">Dynamic Pricing Reason:</strong> {pricing.reason}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E8E8] p-3.5 text-xs">
            <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[#1C1C1C]">
              <Truck className="h-4 w-4 text-[#E23744]" /> Deadline-Aware Fulfillment Check
            </div>
            <div className="flex flex-wrap gap-4">
              <span
                className={
                  feasibility.deliveryEligible
                    ? 'font-semibold text-[#24963F]'
                    : 'font-semibold text-[#DC2626]'
                }
              >
                {feasibility.deliveryEligible ? '✓ Delivery Eligible' : '✕ Delivery Infeasible'}
              </span>
              <span
                className={
                  feasibility.takeawayEligible
                    ? 'font-semibold text-[#24963F]'
                    : 'font-semibold text-[#DC2626]'
                }
              >
                {feasibility.takeawayEligible ? '✓ Takeaway Eligible' : '✕ Takeaway Closed'}
              </span>
            </div>
            <p className="mt-1 text-[#696969]">{feasibility.reasons.join(' ')}</p>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <input
              type="number"
              min={1}
              max={listing.availableQuantity}
              value={qty}
              onChange={(e) =>
                setQty(Math.max(1, Math.min(listing.availableQuantity, Number(e.target.value))))
              }
              className="w-20 rounded-xl border border-[#E8E8E8] px-3 py-2.5 text-center font-bold text-[#1C1C1C]"
            />
            <button
              type="button"
              disabled={
                listing.availableQuantity <= 0 || feasibility.recommendedFulfillment === 'BLOCKED'
              }
              onClick={() => {
                dispatch(
                  addToCart({
                    itemId: listing.id,
                    title: listing.title,
                    sellerId: listing.sellerId,
                    sellerName: listing.sellerName,
                    orderType,
                    unitOriginalPrice: listing.originalPrice,
                    unitPrice: pricing.calculatedPrice,
                    quantity: qty,
                    maxQuantity: listing.availableQuantity,
                    dietaryType: listing.dietaryType,
                    imageUrl: listing.imageUrl,
                  })
                );
                navigate('/cart');
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#E23744] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#CB202D] disabled:opacity-50"
            >
              <ShoppingCart className="h-4 w-4" /> Reserve &amp; Checkout
            </button>
          </div>
        </div>
      </div>

      {/* Food Safety & Traceability Card */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <ShieldCheck className="h-5 w-5 text-[#24963F]" /> Food Safety &amp; Batch Traceability
          </h2>
          <ul className="space-y-2 text-xs text-[#696969]">
            <li>
              <strong className="text-[#1C1C1C]">Storage Condition:</strong>{' '}
              {listing.storageCondition}
            </li>
            <li>
              <strong className="text-[#1C1C1C]">Packaging:</strong> {listing.packagingInfo}
            </li>
            <li>
              <strong className="text-[#1C1C1C]">Prepared At:</strong>{' '}
              {new Date(listing.preparedAt).toLocaleString()}
            </li>
            <li>
              <strong className="text-[#1C1C1C]">Latest Pickup:</strong>{' '}
              {new Date(listing.latestPickupTime).toLocaleString()}
            </li>
            <li>
              <strong className="text-[#1C1C1C]">Safe Consumption Deadline:</strong>{' '}
              {new Date(listing.safeConsumptionDeadline).toLocaleString()}
            </li>
            <li>
              <strong className="text-[#1C1C1C]">Ingredients:</strong>{' '}
              {listing.ingredients.join(', ')}
            </li>
            <li className="flex items-center gap-1 text-[#F5A623]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <strong>Allergens:</strong>{' '}
              {listing.allergens.length ? listing.allergens.join(', ') : 'None declared'}
            </li>
          </ul>
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Clock className="h-5 w-5 text-[#E23744]" /> Dynamic Price History Audit
          </h2>
          {listing.priceHistory.length === 0 ? (
            <p className="text-xs text-[#696969]">
              Initial dynamic price applied at listing creation.
            </p>
          ) : (
            <div className="space-y-2">
              {listing.priceHistory.map((p, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 rounded-xl bg-[#F8F8F8] p-3 text-xs"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#24963F]" />
                  <div>
                    <div className="font-semibold text-[#1C1C1C]">
                      ₹{p.oldPrice} &rarr; ₹{p.newPrice} ({p.discountPercent}% off)
                    </div>
                    <div className="text-[#696969]">{p.reason}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
