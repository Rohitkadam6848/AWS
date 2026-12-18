import React, { useEffect, useState } from 'react';
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiShield,
  FiShoppingCart,
  FiTruck,
} from 'react-icons/fi';
import { useDispatch } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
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
    return <div className="mx-auto max-w-5xl p-8 text-sm text-ink/60">Loading food batch details...</div>;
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
      <div className="grid gap-8 rounded-3xl border border-emerald-950/10 bg-white p-6 shadow-sm md:grid-cols-2">
        <img
          src={listing.imageUrl}
          alt={listing.title}
          className="h-80 w-full rounded-2xl object-cover"
        />

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-white">
              {pricing.discountPercent}% OFF
            </span>
            <span className="rounded-full bg-primary-light px-3 py-1 text-xs font-bold text-primary-dark">
              {listing.dietaryType}
            </span>
            <span className="text-xs font-semibold text-ink/60">Batch: {listing.batchId}</span>
          </div>

          <h1 className="font-display text-2xl font-extrabold text-ink">{listing.title}</h1>
          <p className="text-sm text-ink/75">{listing.description}</p>

          <div className="rounded-xl bg-emerald-50 p-4">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold text-primary-dark">
                ₹{pricing.calculatedPrice}
              </span>
              <span className="text-sm text-ink/50 line-through">₹{listing.originalPrice}</span>
              <span className="ml-auto text-xs font-bold text-primary">
                {listing.availableQuantity} meals left
              </span>
            </div>
            <p className="mt-1 text-xs text-emerald-900/80">
              <strong>Dynamic Pricing Reason:</strong> {pricing.reason}
            </p>
          </div>

          {/* Fulfillment Feasibility Box */}
          <div className="rounded-xl border border-emerald-950/10 p-3 text-xs">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-ink">
              <FiTruck className="h-4 w-4 text-primary" /> Deadline-Aware Fulfillment Check
            </div>
            <div className="flex gap-4">
              <span className={feasibility.deliveryEligible ? 'text-emerald-700 font-semibold' : 'text-red-600'}>
                {feasibility.deliveryEligible ? '✓ Delivery Eligible' : '✕ Delivery Infeasible'}
              </span>
              <span className={feasibility.takeawayEligible ? 'text-emerald-700 font-semibold' : 'text-red-600'}>
                {feasibility.takeawayEligible ? '✓ Takeaway Eligible' : '✕ Takeaway Closed'}
              </span>
            </div>
            <p className="mt-1 text-ink/65">{feasibility.reasons.join(' ')}</p>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <input
              type="number"
              min={1}
              max={listing.availableQuantity}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Math.min(listing.availableQuantity, Number(e.target.value))))}
              className="w-20 rounded-xl border border-emerald-950/15 px-3 py-2.5 text-center font-bold"
            />
            <button
              type="button"
              disabled={listing.availableQuantity <= 0 || feasibility.recommendedFulfillment === 'BLOCKED'}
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
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-50"
            >
              <FiShoppingCart className="h-4 w-4" /> Reserve & Checkout
            </button>
          </div>
        </div>
      </div>

      {/* Food Safety & Traceability Card */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary-dark">
            <FiShield className="h-5 w-5" /> Food Safety & Batch Traceability
          </h2>
          <ul className="space-y-2 text-xs text-ink/80">
            <li>
              <strong>Storage Condition:</strong> {listing.storageCondition}
            </li>
            <li>
              <strong>Packaging:</strong> {listing.packagingInfo}
            </li>
            <li>
              <strong>Prepared At:</strong> {new Date(listing.preparedAt).toLocaleString()}
            </li>
            <li>
              <strong>Latest Pickup:</strong> {new Date(listing.latestPickupTime).toLocaleString()}
            </li>
            <li>
              <strong>Safe Consumption Deadline:</strong>{' '}
              {new Date(listing.safeConsumptionDeadline).toLocaleString()}
            </li>
            <li>
              <strong>Ingredients:</strong> {listing.ingredients.join(', ')}
            </li>
            <li className="flex items-center gap-1 text-amber-800">
              <FiAlertTriangle className="h-3.5 w-3.5" />
              <strong>Allergens:</strong>{' '}
              {listing.allergens.length ? listing.allergens.join(', ') : 'None declared'}
            </li>
          </ul>
        </div>

        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <FiClock className="h-5 w-5 text-secondary" /> Dynamic Price History Audit
          </h2>
          {listing.priceHistory.length === 0 ? (
            <p className="text-xs text-ink/60">Initial dynamic price applied at listing creation.</p>
          ) : (
            <div className="space-y-2">
              {listing.priceHistory.map((p, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg bg-canvas p-2.5 text-xs">
                  <FiCheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <div>
                    <div className="font-semibold">
                      ₹{p.oldPrice} → ₹{p.newPrice} ({p.discountPercent}% off)
                    </div>
                    <div className="text-ink/65">{p.reason}</div>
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
