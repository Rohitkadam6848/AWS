import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiGift,
  FiNavigation,
  FiPlusCircle,
  FiShield,
  FiXCircle,
} from 'react-icons/fi';
import { LuHeartHandshake, LuLeaf } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import {
  DietaryType,
  DonationClaim,
  DonationFulfillmentMethod,
  DonationOffer,
  FoodListingView,
  FoodRequest,
} from '../types/api';

export const NgoDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const location = useLocation();
  const navigate = useNavigate();

  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [offers, setOffers] = useState<DonationOffer[]>([]);
  const [eligible, setEligible] = useState<(FoodListingView & { isPastDonationCutoff: boolean })[]>([]);
  const [claims, setClaims] = useState<DonationClaim[]>([]);
  const [analytics, setAnalytics] = useState<{
    ngo?: { organizationName: string; registrationNumber: string; beneficiaryCount: number; storageCapacityMeals: number };
    measured: Record<string, number>;
    estimated: Record<string, number>;
  } | null>(null);
  const [claimQty, setClaimQty] = useState<Record<string, number>>({});
  const [partialQty, setPartialQty] = useState<Record<string, number>>({});
  const [otpInput, setOtpInput] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // New Request Form
  const [reqTitle, setReqTitle] = useState('Christmas Community Dinner — 100 Vegetarian Meals');
  const [reqDesc, setReqDesc] = useState(
    'Nutritious vegetarian meals required for evening community shelter distribution in Pune.'
  );
  const [reqQty, setReqQty] = useState(100);
  const [beneficiaries, setBeneficiaries] = useState(100);
  const [dietPref, setDietPref] = useState<DietaryType | 'ANY'>('VEG');
  const [urgency, setUrgency] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('HIGH');
  const [fulfillPref, setFulfillPref] =
    useState<DonationFulfillmentMethod>('NGO_SELF_PICKUP');
  const [address, setAddress] = useState('FC Road Annex, Shivajinagar, Pune');
  const [area, setArea] = useState('Shivajinagar');

  const path = location.pathname;
  const activeSection = path.includes('/requests/new')
    ? 'create'
    : path.includes('/requests')
      ? 'requests'
      : path.includes('/offers')
        ? 'offers'
        : path.includes('/available')
          ? 'available'
          : path.includes('/collections')
            ? 'collections'
            : path.includes('/settings')
              ? 'settings'
              : 'overview';

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ foodRequests: FoodRequest[] }>('/ngo/food-requests', { token }),
      apiRequest<{ offers: DonationOffer[] }>('/donation-offers', { token }),
      apiRequest<{ donations: typeof eligible }>('/donations/eligible', { token }),
      apiRequest<{ claims: DonationClaim[] }>('/donations/claims', { token }),
      apiRequest<NonNullable<typeof analytics>>('/ngo/analytics', { token }),
    ])
      .then(([r, o, d, c, a]) => {
        setRequests(r.foodRequests);
        setOffers(o.offers);
        setEligible(d.donations);
        setClaims(c.claims);
        setAnalytics(a);
      })
      .catch((e) => setErrMsg(e instanceof Error ? e.message : 'Unable to load NGO data'));
  };

  useEffect(() => {
    load();
  }, [token]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setErrMsg(null);
    setMsg(null);
    try {
      const res = await apiRequest<{ foodRequest: FoodRequest }>('/ngo/food-requests', {
        method: 'POST',
        token,
        body: JSON.stringify({
          title: reqTitle,
          description: reqDesc,
          beneficiaryCount: Number(beneficiaries),
          requestedMealQuantity: Number(reqQty),
          foodCategory: 'Main Course',
          dietaryPreference: dietPref,
          allergenRestrictions: [],
          urgencyLevel: urgency,
          requiredBefore: new Date(Date.now() + 5 * 3600000).toISOString(),
          collectionAddress: address,
          area,
          transportationAvailable: true,
          preferredFulfillmentMethod: fulfillPref,
        }),
      });
      setMsg(
        `Food Request #${res.foodRequest.id} published! Matching nearby verified kitchens & organizers were notified.`
      );
      load();
      navigate('/dashboard/ngo/requests');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to publish request');
    }
  };

  const handleAcceptOffer = async (offer: DonationOffer) => {
    if (!token) return;
    setErrMsg(null);
    try {
      const qty = partialQty[offer.id] ?? offer.offeredQuantity;
      await apiRequest(`/donation-offers/${offer.id}/accept`, {
        method: 'POST',
        token,
        body: JSON.stringify({ acceptQuantity: qty }),
      });
      setMsg(`Accepted ${qty} meals from ${offer.sellerName}! Single-use QR/OTP generated.`);
      load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Could not accept offer');
    }
  };

  const handleRejectOffer = async (offerId: string) => {
    if (!token) return;
    await apiRequest(`/donation-offers/${offerId}/reject`, {
      method: 'POST',
      token,
      body: JSON.stringify({ reason: 'Requirements met or capacity unavailable' }),
    });
    setMsg(`Offer #${offerId} declined.`);
    load();
  };

  const handleVerifyOfferCollection = async (offer: DonationOffer) => {
    if (!token) return;
    setErrMsg(null);
    try {
      const code = otpInput[offer.id] || offer.otp || '';
      await apiRequest(`/donation-offers/${offer.id}/verify-collection`, {
        method: 'POST',
        token,
        body: JSON.stringify({ otpOrToken: code }),
      });
      setMsg(`Verified ${offer.acceptedQuantity} meals received from ${offer.sellerName}!`);
      load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  const handleClaimSurplus = async (listingId: string, maxQty: number) => {
    if (!token) return;
    const qty = Math.min(maxQty, claimQty[listingId] || Math.min(10, maxQty));
    try {
      await apiRequest(`/donations/${listingId}/claim`, {
        method: 'POST',
        token,
        body: JSON.stringify({ quantity: qty }),
      });
      setMsg(`Atomically claimed ${qty} surplus meals!`);
      load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Claim failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-ink md:text-3xl">
          {analytics?.ngo?.organizationName || 'NGO Food Rescue Hub'}
        </h1>
        <p className="text-xs text-muted">
          Demand-driven NGO food requests, incoming restaurant offers, QR pickups & community impact
        </p>
      </div>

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

      {/* Analytics Summary */}
      {analytics && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-muted">Meals Requested</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-ink">
              {analytics.measured.totalMealsRequested}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-muted">Meals Committed</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-secondary">
              {analytics.measured.mealsCommitted}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-muted">Meals Received</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-primary-dark">
              {analytics.measured.mealsReceived}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-muted">Est. Waste Avoided</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-emerald-700">
              {analytics.estimated.foodWastePreventedKg} kg
            </div>
          </div>
        </div>
      )}

      {/* Create Food Request */}
      {activeSection === 'create' && (
        <form
          onSubmit={handleCreateRequest}
          className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm"
        >
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiPlusCircle className="h-5 w-5 text-primary" /> Create NGO Food Request
          </h2>
          <input
            required
            value={reqTitle}
            onChange={(e) => setReqTitle(e.target.value)}
            placeholder="Request Title"
            className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={2}
            value={reqDesc}
            onChange={(e) => setReqDesc(e.target.value)}
            placeholder="Additional instructions, serving timing, allergen restrictions..."
            className="w-full rounded-xl border border-[#E5E7EB] p-3 text-xs"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-bold">Meals Required</label>
              <input
                type="number"
                min={1}
                value={reqQty}
                onChange={(e) => setReqQty(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold">Beneficiary Count</label>
              <input
                type="number"
                min={1}
                value={beneficiaries}
                onChange={(e) => setBeneficiaries(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold">Dietary Preference</label>
              <select
                value={dietPref}
                onChange={(e) => setDietPref(e.target.value as DietaryType | 'ANY')}
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              >
                <option value="VEG">Vegetarian</option>
                <option value="VEGAN">Vegan</option>
                <option value="JAIN">Jain</option>
                <option value="ANY">Any</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-bold">Urgency</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as typeof urgency)}
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold">Preferred Fulfillment</label>
              <select
                value={fulfillPref}
                onChange={(e) => setFulfillPref(e.target.value as DonationFulfillmentMethod)}
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              >
                <option value="NGO_SELF_PICKUP">NGO Self Pickup</option>
                <option value="RESTAURANT_DELIVERY">Restaurant Delivery</option>
                <option value="FEASTSAVE_DELIVERY_PARTNER">FeastSave Delivery Partner</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold">Pune Area</label>
              <input
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <input
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Collection / Drop-off Address"
            className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
          />

          <button
            type="submit"
            className="rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white hover:bg-primary-dark"
          >
            Publish NGO Food Request
          </button>
        </form>
      )}

      {/* My Food Requests */}
      {(activeSection === 'overview' || activeSection === 'requests') && (
        <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <LuLeaf className="h-5 w-5 text-primary" /> My Food Requests ({requests.length})
            </h2>
            <Link
              to="/dashboard/ngo/requests/new"
              className="rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-white"
            >
              + New Request
            </Link>
          </div>
          {requests.length === 0 ? (
            <p className="text-xs text-muted">
              No active food requests yet. Click "+ New Request" to request meals from nearby verified kitchens.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {requests.map((r) => {
                const commitPct = Math.min(
                  100,
                  Math.round((r.committedMealQuantity / Math.max(1, r.requestedMealQuantity)) * 100)
                );
                return (
                  <div key={r.id} className="space-y-2 rounded-xl border border-[#E5E7EB] p-4 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{r.title}</span>
                      <span className="rounded bg-primary-light px-2 py-0.5 text-[10px] text-primary-dark">
                        {r.status}
                      </span>
                    </div>
                    <div className="text-muted">
                      Committed: <strong>{r.committedMealQuantity}</strong> / {r.requestedMealQuantity}{' '}
                      • Received: <strong className="text-primary">{r.receivedMealQuantity}</strong> •
                      Remaining: {r.remainingUncommittedQuantity}
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-primary" style={{ width: `${commitPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Incoming Donation Offers */}
      {(activeSection === 'overview' || activeSection === 'offers' || activeSection === 'collections') && (
        <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiGift className="h-5 w-5 text-secondary" /> Donation Offers & QR Handover ({offers.length})
          </h2>
          {offers.length === 0 ? (
            <p className="text-xs text-muted">No donation offers received yet.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {offers.map((o) => (
                <div key={o.id} className="space-y-2.5 rounded-xl border border-[#E5E7EB] p-4 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      {o.sellerName} ({o.offeredQuantity} meals)
                    </span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-900">
                      {o.status}
                    </span>
                  </div>
                  <p className="text-muted">
                    {o.foodDescription} • {o.dietaryType} • {o.storageCondition}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-muted">
                    <FiClock className="h-3.5 w-3.5 text-secondary" />
                    Safe until {new Date(o.safeConsumptionDeadline).toLocaleTimeString()}
                    <span>•</span>
                    <FiCalendar className="h-3.5 w-3.5 text-primary" />
                    {o.fulfillmentMethod.replace(/_/g, ' ')}
                  </div>

                  {o.status === 'PENDING' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="number"
                        min={1}
                        max={o.offeredQuantity}
                        value={partialQty[o.id] ?? o.offeredQuantity}
                        onChange={(e) =>
                          setPartialQty({ ...partialQty, [o.id]: Number(e.target.value) })
                        }
                        className="w-16 rounded-lg border px-2 py-1.5 font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => handleAcceptOffer(o)}
                        className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 font-bold text-white"
                      >
                        <FiCheckCircle className="h-3.5 w-3.5" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectOffer(o.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 font-semibold text-red-600"
                      >
                        <FiXCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}

                  {['ACCEPTED', 'READY_FOR_PICKUP', 'IN_TRANSIT'].includes(o.status) && o.qrTokenCode && (
                    <div className="space-y-2 rounded-xl bg-canvas p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-bold text-primary-dark">
                            Collection OTP: {o.otp}
                          </div>
                          <div className="text-[10px] text-muted">{o.qrTokenCode}</div>
                          {o.fulfillmentMethod === 'FEASTSAVE_DELIVERY_PARTNER' && (
                            <Link
                              to={`/orders/${o.id}/track`}
                              className="mt-1.5 inline-flex items-center gap-1 font-bold text-primary underline"
                            >
                              <FiNavigation className="h-3 w-3" /> Track Donation Delivery & Chat
                            </Link>
                          )}
                        </div>
                        <QRCodeSVG value={JSON.stringify({ token: o.qrTokenCode, otp: o.otp })} size={64} />
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={otpInput[o.id] ?? o.otp ?? ''}
                          onChange={(e) => setOtpInput({ ...otpInput, [o.id]: e.target.value })}
                          placeholder="Confirm OTP upon receipt"
                          className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleVerifyOfferCollection(o)}
                          className="rounded-lg bg-primary px-3 py-1 font-bold text-white"
                        >
                          Confirm Receipt
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Supply-Driven Surplus Claims (Preserved) */}
      {(activeSection === 'overview' || activeSection === 'available') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <LuHeartHandshake className="h-5 w-5 text-primary" /> Supply-Driven Surplus Donations (
              {eligible.length})
            </h2>
            {eligible.map((item) => (
              <div key={item.id} className="space-y-2 rounded-xl border p-3 text-xs">
                <div className="flex justify-between font-bold">
                  <span>{item.title}</span>
                  <span className="text-primary">{item.availableQuantity} left</span>
                </div>
                <div className="text-muted">
                  {item.sellerName} • {item.storageCondition}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={item.availableQuantity}
                    value={claimQty[item.id] ?? Math.min(10, item.availableQuantity)}
                    onChange={(e) =>
                      setClaimQty({ ...claimQty, [item.id]: Number(e.target.value) })
                    }
                    className="w-16 rounded-lg border px-2 py-1 font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => handleClaimSurplus(item.id, item.availableQuantity)}
                    className="rounded-xl bg-primary px-3 py-1.5 font-bold text-white"
                  >
                    Claim Surplus
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold">Direct Surplus Claims ({claims.length})</h2>
            {claims.length === 0 ? (
              <p className="text-xs text-muted">No direct surplus claims yet.</p>
            ) : (
              claims.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-xl border p-3 text-xs">
                  <div>
                    <div className="font-bold">{c.listingTitle}</div>
                    <div className="text-muted">
                      {c.sellerName} • {c.quantity} meals • {c.status}
                    </div>
                    <div className="font-bold text-primary-dark">OTP: {c.otp}</div>
                  </div>
                  <QRCodeSVG value={JSON.stringify({ token: c.qrTokenCode, otp: c.otp })} size={56} />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeSection === 'settings' && analytics?.ngo && (
        <div className="space-y-2 rounded-2xl border border-[#E5E7EB] bg-white p-6 text-xs shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiShield className="h-5 w-5 text-primary" /> Verified Organization Profile
          </h2>
          <div>
            <strong>Organization:</strong> {analytics.ngo.organizationName}
          </div>
          <div>
            <strong>Registration:</strong> {analytics.ngo.registrationNumber}
          </div>
          <div>
            <strong>Beneficiaries Served:</strong> {analytics.ngo.beneficiaryCount}
          </div>
          <div>
            <strong>Storage Capacity:</strong> {analytics.ngo.storageCapacityMeals} meals
          </div>
        </div>
      )}
    </div>
  );
};
