import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Gift,
  HandHeart,
  Leaf,
  Navigation,
  PlusCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LocationPicker, NgoDonationMapCandidate, NGORescueMap } from '../components/map';
import { StatCard } from '../components/ui';
import { useRouteCalculation } from '../hooks/useRouteCalculation';
import { apiRequest } from '../services/api';
import { fetchNgoNearbyDonations } from '../services/geospatialService';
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
  const [eligible, setEligible] = useState<
    (FoodListingView & { isPastDonationCutoff: boolean })[]
  >([]);
  const [claims, setClaims] = useState<DonationClaim[]>([]);
  const [analytics, setAnalytics] = useState<{
    ngo?: {
      organizationName: string;
      registrationNumber: string;
      beneficiaryCount: number;
      storageCapacityMeals: number;
    };
    measured: Record<string, number>;
    estimated: Record<string, number>;
  } | null>(null);
  const [claimQty, setClaimQty] = useState<Record<string, number>>({});
  const [partialQty, setPartialQty] = useState<Record<string, number>>({});
  const [otpInput, setOtpInput] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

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
  const [reqLatLng, setReqLatLng] = useState({ lat: 18.5308, lng: 73.8475 });
  const [address, setAddress] = useState('FC Road Annex, Shivajinagar, Pune');
  const [area, setArea] = useState('Shivajinagar');
  const [ngoHubLoc, setNgoHubLoc] = useState({ lat: 18.5308, lng: 73.8475, area: 'Shivajinagar' });
  const [geoDonations, setGeoDonations] = useState<NgoDonationMapCandidate[]>([]);
  const { route: pickupRoute, calculateRoute: calcPickupRoute } = useRouteCalculation();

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
      fetchNgoNearbyDonations(token, { maxDistanceKm: 20 }).catch(() => null),
    ])
      .then(([r, o, d, c, a, g]) => {
        setRequests(r.foodRequests ?? []);
        setOffers(o.offers ?? []);
        setEligible(d.donations ?? []);
        setClaims(c.claims ?? []);
        setAnalytics(a);
        if (g) {
          setNgoHubLoc({
            lat: g.ngoLocation.lat,
            lng: g.ngoLocation.lng,
            area: g.ngoLocation.area,
          });
          setGeoDonations(g.donations ?? []);
        }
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
          latitude: reqLatLng.lat,
          longitude: reqLatLng.lng,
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
        <h2 className="font-display text-2xl font-bold text-[#1C1C1C] md:text-3xl">
          {analytics?.ngo?.organizationName || 'NGO Food Rescue Hub'}
        </h2>
        <p className="text-xs text-[#696969]">
          Demand-driven NGO food requests, incoming restaurant offers, QR pickups &amp; community
          impact
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] px-4 py-3 text-xs font-semibold text-[#24963F]">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#DC2626]">
          {errMsg}
        </div>
      )}

      {analytics && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            title="Meals Requested"
            value={analytics.measured.totalMealsRequested}
            icon={<PlusCircle className="h-5 w-5" />}
            accent="red"
          />
          <StatCard
            title="Meals Committed"
            value={analytics.measured.mealsCommitted}
            icon={<Gift className="h-5 w-5" />}
            accent="amber"
          />
          <StatCard
            title="Meals Received"
            value={analytics.measured.mealsReceived}
            icon={<CheckCircle2 className="h-5 w-5" />}
            accent="green"
          />
          <StatCard
            title="Est. Waste Avoided"
            value={`${analytics.estimated.foodWastePreventedKg} kg`}
            icon={<Leaf className="h-5 w-5" />}
            accent="green"
          />
        </div>
      )}

      {activeSection === 'create' && (
        <form
          onSubmit={handleCreateRequest}
          className="space-y-4 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card"
        >
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <PlusCircle className="h-5 w-5 text-[#E23744]" /> Create NGO Food Request
          </h3>
          <input
            required
            value={reqTitle}
            onChange={(e) => setReqTitle(e.target.value)}
            placeholder="Request Title"
            className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm focus:border-[#E23744] focus:outline-none"
          />
          <textarea
            required
            rows={2}
            value={reqDesc}
            onChange={(e) => setReqDesc(e.target.value)}
            placeholder="Additional instructions, serving timing, allergen restrictions..."
            className="w-full rounded-xl border border-[#E8E8E8] p-3 text-xs focus:border-[#E23744] focus:outline-none"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-bold text-[#696969]">Meals Required</label>
              <input
                type="number"
                min={1}
                value={reqQty}
                onChange={(e) => setReqQty(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#696969]">Beneficiary Count</label>
              <input
                type="number"
                min={1}
                value={beneficiaries}
                onChange={(e) => setBeneficiaries(Number(e.target.value))}
                className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#696969]">Dietary Preference</label>
              <select
                value={dietPref}
                onChange={(e) => setDietPref(e.target.value as DietaryType | 'ANY')}
                className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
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
              <label className="text-[11px] font-bold text-[#696969]">Urgency</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as typeof urgency)}
                className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#696969]">Preferred Fulfillment</label>
              <select
                value={fulfillPref}
                onChange={(e) => setFulfillPref(e.target.value as DonationFulfillmentMethod)}
                className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              >
                <option value="NGO_SELF_PICKUP">NGO Self Pickup</option>
                <option value="RESTAURANT_DELIVERY">Restaurant Delivery</option>
                <option value="FEASTSAVE_DELIVERY_PARTNER">FeastSave Delivery Partner</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#696969]">Pune Area</label>
              <input
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <input
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Collection / Drop-off Address"
            className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs"
          />

          <LocationPicker
            initialLat={reqLatLng.lat}
            initialLng={reqLatLng.lng}
            initialAddress={address}
            markerColor="#24963F"
            heightClassName="h-44"
            onChange={(loc) => {
              setReqLatLng({ lat: loc.lat, lng: loc.lng });
              setAddress(loc.formattedAddress);
              setArea(loc.locality);
            }}
          />

          <button
            type="submit"
            className="rounded-xl bg-[#E23744] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#CB202D]"
          >
            Publish NGO Food Request
          </button>
        </form>
      )}

      {(activeSection === 'overview' || activeSection === 'requests') && (
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <Leaf className="h-5 w-5 text-[#24963F]" /> My Food Requests ({requests.length})
            </h3>
            <Link
              to="/dashboard/ngo/requests/new"
              className="rounded-xl bg-[#E23744] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#CB202D]"
            >
              + New Request
            </Link>
          </div>
          {requests.length === 0 ? (
            <p className="text-xs text-[#696969]">
              No active food requests yet. Click &ldquo;+ New Request&rdquo; to request meals from
              nearby verified kitchens.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {requests.map((r) => {
                const commitPct = Math.min(
                  100,
                  Math.round(
                    (r.committedMealQuantity / Math.max(1, r.requestedMealQuantity)) * 100
                  )
                );
                return (
                  <div
                    key={r.id}
                    className="space-y-2 rounded-xl border border-[#E8E8E8] p-4 text-xs"
                  >
                    <div className="flex justify-between font-bold">
                      <span>{r.title}</span>
                      <span className="rounded bg-[#EAF7EE] px-2 py-0.5 text-[10px] text-[#24963F]">
                        {r.status}
                      </span>
                    </div>
                    <div className="text-[#696969]">
                      Committed: <strong>{r.committedMealQuantity}</strong> /{' '}
                      {r.requestedMealQuantity} • Received:{' '}
                      <strong className="text-[#24963F]">{r.receivedMealQuantity}</strong> •
                      Remaining: {r.remainingUncommittedQuantity}
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#F8F8F8]">
                      <div className="h-full bg-[#24963F]" style={{ width: `${commitPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(activeSection === 'overview' ||
        activeSection === 'offers' ||
        activeSection === 'collections') && (
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Gift className="h-5 w-5 text-[#E23744]" /> Donation Offers &amp; QR Handover (
            {offers.length})
          </h3>
          {offers.length === 0 ? (
            <p className="text-xs text-[#696969]">No donation offers received yet.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {offers.map((o) => (
                <div
                  key={o.id}
                  className="space-y-2.5 rounded-xl border border-[#E8E8E8] p-4 text-xs"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      {o.sellerName} ({o.offeredQuantity} meals)
                    </span>
                    <span className="rounded bg-[#EAF7EE] px-2 py-0.5 text-[10px] text-[#24963F]">
                      {o.status}
                    </span>
                  </div>
                  <p className="text-[#696969]">
                    {o.foodDescription} • {o.dietaryType} • {o.storageCondition}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-[#696969]">
                    <Clock className="h-3.5 w-3.5 text-[#E23744]" />
                    Safe until {new Date(o.safeConsumptionDeadline).toLocaleTimeString()}
                    <span>•</span>
                    <Calendar className="h-3.5 w-3.5 text-[#24963F]" />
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
                        className="w-16 rounded-lg border border-[#E8E8E8] px-2 py-1.5 font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => handleAcceptOffer(o)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#24963F] px-3 py-1.5 font-bold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectOffer(o.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#DC2626]/30 px-3 py-1.5 font-semibold text-[#DC2626]"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}

                  {['ACCEPTED', 'READY_FOR_PICKUP', 'IN_TRANSIT'].includes(o.status) &&
                    o.qrTokenCode && (
                      <div className="space-y-2 rounded-xl bg-[#F8F8F8] p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-[#1C1C1C]">
                              Collection OTP: {o.otp}
                            </div>
                            <div className="text-[10px] text-[#696969]">{o.qrTokenCode}</div>
                            {o.fulfillmentMethod === 'FEASTSAVE_DELIVERY_PARTNER' && (
                              <Link
                                to={`/orders/${o.id}/track`}
                                className="mt-1.5 inline-flex items-center gap-1 font-bold text-[#E23744] underline"
                              >
                                <Navigation className="h-3 w-3" /> Track Donation Delivery &amp; Chat
                              </Link>
                            )}
                          </div>
                          <QRCodeSVG
                            value={JSON.stringify({ token: o.qrTokenCode, otp: o.otp })}
                            size={64}
                          />
                        </div>
                        <div className="flex gap-2">
                          <input
                            value={otpInput[o.id] ?? o.otp ?? ''}
                            onChange={(e) => setOtpInput({ ...otpInput, [o.id]: e.target.value })}
                            placeholder="Confirm OTP upon receipt"
                            className="flex-1 rounded-lg border border-[#E8E8E8] bg-white px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleVerifyOfferCollection(o)}
                            className="rounded-lg bg-[#24963F] px-3 py-1 font-bold text-white"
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

      {(activeSection === 'overview' || activeSection === 'available') && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card space-y-3">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <Navigation className="h-5 w-5 text-[#E23744]" /> Nearby Eligible Donations &amp; Pickup Routes
            </h3>
            <NGORescueMap
              center={{
                lat: ngoHubLoc.lat,
                lng: ngoHubLoc.lng,
                label: analytics?.ngo?.organizationName || 'NGO Hub',
              }}
              donations={geoDonations}
              activeRoute={pickupRoute}
              onShowRouteTo={(lat, lng) =>
                calcPickupRoute(
                  { lat: ngoHubLoc.lat, lng: ngoHubLoc.lng },
                  { lat, lng },
                  'driving'
                )
              }
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <HandHeart className="h-5 w-5 text-[#24963F]" /> Supply-Driven Surplus Donations (
              {eligible.length})
            </h3>
            {eligible.map((item) => (
              <div
                key={item.id}
                className="space-y-2 rounded-xl border border-[#E8E8E8] p-3 text-xs"
              >
                <div className="flex justify-between font-bold">
                  <span>{item.title}</span>
                  <span className="text-[#E23744]">{item.availableQuantity} left</span>
                </div>
                <div className="text-[#696969]">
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
                    className="w-16 rounded-lg border border-[#E8E8E8] px-2 py-1 font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => handleClaimSurplus(item.id, item.availableQuantity)}
                    className="rounded-xl bg-[#E23744] px-3 py-1.5 font-bold text-white"
                  >
                    Claim Surplus
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <h3 className="font-display text-lg font-bold text-[#1C1C1C]">
              Direct Surplus Claims ({claims.length})
            </h3>
            {claims.length === 0 ? (
              <p className="text-xs text-[#696969]">No direct surplus claims yet.</p>
            ) : (
              claims.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-[#E8E8E8] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#1C1C1C]">{c.listingTitle}</div>
                    <div className="text-[#696969]">
                      {c.sellerName} • {c.quantity} meals • {c.status}
                    </div>
                    <div className="font-bold text-[#24963F]">OTP: {c.otp}</div>
                  </div>
                  <QRCodeSVG value={JSON.stringify({ token: c.qrTokenCode, otp: c.otp })} size={56} />
                </div>
              ))
            )}
          </div>
        </div>
        </div>
      )}

      {activeSection === 'settings' && analytics?.ngo && (
        <div className="space-y-2 rounded-2xl border border-[#E8E8E8] bg-white p-6 text-xs shadow-card">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <ShieldCheck className="h-5 w-5 text-[#24963F]" /> Verified Organization Profile
          </h3>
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
