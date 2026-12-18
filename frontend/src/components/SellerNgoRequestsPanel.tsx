import React, { useEffect, useState } from 'react';
import {
  FiCheckCircle,
  FiClock,
  FiFilter,
  FiGift,
  FiMapPin,
  FiShield,
  FiTruck,
} from 'react-icons/fi';
import { LuHeartHandshake, LuQrCode } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import {
  DietaryType,
  DonationFulfillmentMethod,
  DonationOffer,
  FoodListingView,
  SellerMatchedRequest,
} from '../types/api';

interface Props {
  mode: 'requests' | 'offers';
}

export const SellerNgoRequestsPanel: React.FC<Props> = ({ mode }) => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [requests, setRequests] = useState<SellerMatchedRequest[]>([]);
  const [offers, setOffers] = useState<DonationOffer[]>([]);
  const [myListings, setMyListings] = useState<FoodListingView[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Filters
  const [urgency, setUrgency] = useState('');
  const [dietary, setDietary] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState('15');
  const [sort, setSort] = useState('URGENCY');

  // Donate Modal State
  const [selectedReq, setSelectedReq] = useState<SellerMatchedRequest | null>(null);
  const [sourceMode, setSourceMode] = useState<'EXISTING' | 'FRESH'>('EXISTING');
  const [selectedListingId, setSelectedListingId] = useState('');
  const [offeredQty, setOfferedQty] = useState(10);
  const [foodDesc, setFoodDesc] = useState('Freshly prepared unserved vegetarian meal boxes');
  const [dietType, setDietType] = useState<DietaryType>('VEG');
  const [fulfillmentMethod, setFulfillmentMethod] =
    useState<DonationFulfillmentMethod>('NGO_SELF_PICKUP');
  const [otpVerifyInput, setOtpVerifyInput] = useState<Record<string, string>>({});

  const load = () => {
    if (!token) return;
    setLoading(true);
    const q = new URLSearchParams();
    if (urgency) q.set('urgency', urgency);
    if (dietary) q.set('dietaryPreference', dietary);
    if (maxDistanceKm) q.set('maxDistanceKm', maxDistanceKm);
    if (sort) q.set('sort', sort);

    Promise.all([
      apiRequest<{ requests: SellerMatchedRequest[] }>(`/seller/ngo-requests?${q.toString()}`, {
        token,
      }),
      apiRequest<{ offers: DonationOffer[] }>('/donation-offers', { token }),
      apiRequest<{ listings: FoodListingView[] }>('/listings/mine', { token }),
    ])
      .then(([r, o, l]) => {
        setRequests(r.requests);
        setOffers(o.offers);
        const active = l.listings.filter((x) => x.status === 'ACTIVE' && x.availableQuantity > 0);
        setMyListings(active);
        if (active[0] && !selectedListingId) setSelectedListingId(active[0].id);
      })
      .catch((e) => setErrMsg(e instanceof Error ? e.message : 'Unable to load NGO requests'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [token, urgency, dietary, maxDistanceKm, sort]);

  const openDonateModal = (req: SellerMatchedRequest) => {
    setSelectedReq(req);
    setErrMsg(null);
    const matching = myListings.find(
      (l) => req.dietaryPreference === 'ANY' || l.dietaryType === req.dietaryPreference
    );
    if (matching) {
      setSourceMode('EXISTING');
      setSelectedListingId(matching.id);
      setOfferedQty(Math.min(matching.availableQuantity, req.remainingUncommittedQuantity));
      setFoodDesc(matching.title);
      setDietType(matching.dietaryType);
    } else {
      setSourceMode('FRESH');
      setOfferedQty(Math.min(25, req.remainingUncommittedQuantity));
      setDietType(req.dietaryPreference === 'ANY' ? 'VEG' : req.dietaryPreference);
    }
    setFulfillmentMethod(req.preferredFulfillmentMethod);
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedReq) return;
    setErrMsg(null);
    setMsg(null);
    try {
      const now = Date.now();
      const listing = myListings.find((l) => l.id === selectedListingId);
      const payload =
        sourceMode === 'EXISTING' && listing
          ? {
              requestId: selectedReq.id,
              sellerId: listing.sellerId,
              foodListingIds: [listing.id],
              offeredQuantity: Number(offeredQty),
              foodDescription: foodDesc || listing.title,
              dietaryType: listing.dietaryType,
              preparedAt: listing.preparedAt,
              storageCondition: listing.storageCondition,
              ingredients: listing.ingredients,
              allergens: listing.allergens,
              packagingInfo: listing.packagingInfo,
              safeConsumptionDeadline: listing.safeConsumptionDeadline,
              latestPickupTime: listing.latestPickupTime,
              fulfillmentMethod,
              isUnservedOnly: true,
            }
          : {
              requestId: selectedReq.id,
              offeredQuantity: Number(offeredQty),
              foodDescription: foodDesc,
              dietaryType: dietType,
              preparedAt: new Date(now - 30 * 60000).toISOString(),
              storageCondition: 'HOT_HOLD',
              ingredients: ['Basmati Rice', 'Lentils', 'Seasonal Vegetables', 'Spices'],
              allergens: [],
              packagingInfo: 'Tamper-evident food-grade insulated trays',
              safeConsumptionDeadline: new Date(now + 4 * 3600000).toISOString(),
              latestPickupTime: new Date(now + 3 * 3600000).toISOString(),
              fulfillmentMethod,
              isUnservedOnly: true,
            };

      await apiRequest('/donation-offers', {
        method: 'POST',
        token,
        body: JSON.stringify(payload),
      });
      setMsg(
        `Donation offer of ${offeredQty} meals sent to ${selectedReq.ngoName}! Inventory will be reserved atomically when the NGO accepts.`
      );
      setSelectedReq(null);
      load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Offer creation failed');
    }
  };

  const handleWithdraw = async (offerId: string) => {
    if (!token) return;
    await apiRequest(`/donation-offers/${offerId}/withdraw`, { method: 'POST', token });
    setMsg(`Offer #${offerId} withdrawn.`);
    load();
  };

  const handleVerifyCollection = async (offerId: string) => {
    if (!token) return;
    const otpOrToken = otpVerifyInput[offerId];
    if (!otpOrToken) return;
    try {
      await apiRequest(`/donation-offers/${offerId}/verify-collection`, {
        method: 'POST',
        token,
        body: JSON.stringify({ otpOrToken }),
      });
      setMsg(`Donation #${offerId} verified & impact logged!`);
      load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'OTP verification failed');
    }
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-xl bg-primary-light px-4 py-3 text-xs font-semibold text-primary-dark">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {errMsg}
        </div>
      )}

      {mode === 'requests' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ink">
                <LuHeartHandshake className="h-6 w-6 text-primary" /> Nearby Verified NGO Food Requests
              </h2>
              <p className="text-xs text-muted">
                Matched by distance, dietary compatibility, allergens & food safety deadlines
              </p>
            </div>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm md:grid-cols-4">
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value)}
              className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-medium"
            >
              <option value="">All Urgencies</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            <select
              value={dietary}
              onChange={(e) => setDietary(e.target.value)}
              className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-medium"
            >
              <option value="">All Dietary Preferences</option>
              <option value="VEG">Vegetarian</option>
              <option value="VEGAN">Vegan</option>
              <option value="JAIN">Jain</option>
              <option value="ANY">Any</option>
            </select>

            <select
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(e.target.value)}
              className="rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-medium"
            >
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="15">Within 15 km</option>
              <option value="30">Within 30 km</option>
            </select>

            <div className="flex items-center gap-2">
              <FiFilter className="h-4 w-4 text-primary" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-medium"
              >
                <option value="URGENCY">Urgency & Match Score</option>
                <option value="DISTANCE">Closest NGO</option>
                <option value="REMAINING">Highest Remaining Need</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-52 animate-pulse rounded-2xl bg-slate-100" />
              ))}
            </div>
          ) : requests.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-muted">
              No active NGO requests match your filters right now.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {requests.map((r) => {
                const pct = Math.min(
                  100,
                  Math.round((r.committedMealQuantity / Math.max(1, r.requestedMealQuantity)) * 100)
                );
                return (
                  <div
                    key={r.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary-light px-2.5 py-0.5 text-[11px] font-bold text-primary-dark">
                          <FiShield className="h-3 w-3" /> {r.ngoName} (Verified)
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            r.urgencyLevel === 'CRITICAL' || r.urgencyLevel === 'HIGH'
                              ? 'bg-orange-100 text-secondary'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {r.urgencyLevel} • Match {r.matchScore}%
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-ink">{r.title}</h3>
                      <p className="text-xs text-muted">{r.description}</p>

                      <div className="flex flex-wrap gap-3 text-xs text-ink/80">
                        <span className="inline-flex items-center gap-1">
                          <FiMapPin className="h-3.5 w-3.5 text-primary" /> {r.area} ({r.distanceKm} km)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FiClock className="h-3.5 w-3.5 text-secondary" /> Need in {r.remainingMinutes}m
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FiTruck className="h-3.5 w-3.5 text-primary" /> {r.preferredFulfillmentMethod.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-xs font-semibold">
                          <span>
                            Committed: {r.committedMealQuantity} / {r.requestedMealQuantity} meals
                          </span>
                          <span className="text-secondary">
                            {r.remainingUncommittedQuantity} remaining
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {r.matchReasons.length > 0 && (
                        <div className="rounded-xl bg-canvas p-2.5 text-[11px] text-primary-dark">
                          {r.matchReasons.join(' • ')}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3">
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900">
                        Diet: {r.dietaryPreference}
                      </span>
                      <button
                        type="button"
                        onClick={() => openDonateModal(r)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark"
                      >
                        <FiGift className="h-3.5 w-3.5" /> Donate Food
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {mode === 'offers' && (
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold text-ink">
            <FiGift className="h-6 w-6 text-secondary" /> My NGO Donation Offers ({offers.length})
          </h2>
          {offers.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-muted">
              No donation offers submitted yet. Visit NGO Food Requests to contribute meals.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {offers.map((o) => (
                <div
                  key={o.id}
                  className="space-y-2.5 rounded-2xl border border-[#E5E7EB] bg-white p-4 text-xs shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-primary">#{o.id}</span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                      {o.status}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-ink">
                    To {o.ngoName} — {o.acceptedQuantity || o.offeredQuantity} meals
                  </div>
                  <div className="text-muted">
                    {o.foodDescription} • {o.fulfillmentMethod.replace(/_/g, ' ')}
                  </div>
                  {o.otp && (
                    <div className="rounded-xl bg-canvas p-2.5 text-[11px]">
                      Single-Use Collection OTP: <strong>{o.otp}</strong> ({o.qrTokenCode})
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {o.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(o.id)}
                        className="rounded-xl border border-red-200 px-3 py-1.5 font-semibold text-red-600 hover:bg-red-50"
                      >
                        Withdraw Offer
                      </button>
                    )}
                    {['ACCEPTED', 'READY_FOR_PICKUP'].includes(o.status) && (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          value={otpVerifyInput[o.id] || ''}
                          onChange={(e) =>
                            setOtpVerifyInput({ ...otpVerifyInput, [o.id]: e.target.value })
                          }
                          placeholder="Enter NGO OTP to verify handover"
                          className="flex-1 rounded-xl border border-[#E5E7EB] px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleVerifyCollection(o.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 font-bold text-white"
                        >
                          <LuQrCode className="h-3.5 w-3.5" /> Verify
                        </button>
                      </div>
                    )}
                    {(o.status === 'COLLECTED' || o.status === 'DELIVERED') && (
                      <span className="inline-flex items-center gap-1 font-bold text-primary-dark">
                        <FiCheckCircle className="h-3.5 w-3.5" /> Verified & Counted in Impact
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Donate Modal */}
      {selectedReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleSubmitOffer}
            className="w-full max-w-lg space-y-3 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-ink">
              Donate Meals to {selectedReq.ngoName}
            </h3>
            <p className="text-xs text-muted">
              Remaining requirement: <strong>{selectedReq.remainingUncommittedQuantity}</strong>{' '}
              {selectedReq.dietaryPreference} meals
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSourceMode('EXISTING')}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  sourceMode === 'EXISTING' ? 'border-primary bg-primary-light text-primary-dark' : 'border-[#E5E7EB]'
                }`}
              >
                Use Surplus Batch
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('FRESH')}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  sourceMode === 'FRESH' ? 'border-primary bg-primary-light text-primary-dark' : 'border-[#E5E7EB]'
                }`}
              >
                Freshly Prepared Donation
              </button>
            </div>

            {sourceMode === 'EXISTING' && myListings.length > 0 && (
              <select
                value={selectedListingId}
                onChange={(e) => {
                  const l = myListings.find((x) => x.id === e.target.value);
                  setSelectedListingId(e.target.value);
                  if (l) {
                    setOfferedQty(Math.min(l.availableQuantity, selectedReq.remainingUncommittedQuantity));
                    setFoodDesc(l.title);
                  }
                }}
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              >
                {myListings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.availableQuantity} avail • {l.dietaryType})
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold">Meal Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={selectedReq.remainingUncommittedQuantity}
                  value={offeredQty}
                  onChange={(e) => setOfferedQty(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold">Fulfillment Method</label>
                <select
                  value={fulfillmentMethod}
                  onChange={(e) => setFulfillmentMethod(e.target.value as DonationFulfillmentMethod)}
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
                >
                  <option value="NGO_SELF_PICKUP">NGO Self Pickup</option>
                  <option value="RESTAURANT_DELIVERY">Kitchen Delivery</option>
                  <option value="FEASTSAVE_DELIVERY_PARTNER">FeastSave Delivery Partner</option>
                </select>
              </div>
            </div>

            <input
              required
              value={foodDesc}
              onChange={(e) => setFoodDesc(e.target.value)}
              placeholder="Food description & safety details"
              className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedReq(null)}
                className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-dark"
              >
                Submit Donation Offer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
