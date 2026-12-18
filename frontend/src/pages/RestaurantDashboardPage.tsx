import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart2,
  Brain,
  CheckCircle2,
  DollarSign,
  HandHeart,
  MapPin,
  Package,
  PlusCircle,
  QrCode,
  Settings,
  Utensils,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { SellerNgoRequestsPanel } from '../components/SellerNgoRequestsPanel';
import {
  DeliveryCoverageMap,
  LocationPicker,
  NGORescueMap,
  NgoRequirementMapItem,
} from '../components/map';
import { EmptyState, StatCard } from '../components/ui';
import { useRouteCalculation } from '../hooks/useRouteCalculation';
import { apiRequest } from '../services/api';
import {
  fetchRestaurantNearbyInsights,
  updateRestaurantLocationApi,
} from '../services/geospatialService';
import { RootState } from '../store/store';
import { FoodListingView, Order, Restaurant, SupportTicket } from '../types/api';

export const RestaurantDashboardPage: React.FC = () => {
  const { user, token } = useSelector((s: RootState) => s.auth);
  const location = useLocation();
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [donationAnalytics, setDonationAnalytics] = useState<{
    measured: Record<string, number>;
    estimated: Record<string, number>;
  } | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [forecast, setForecast] = useState<{
    predictedDemandMeals: number;
    predictedSurplusMeals: number;
    recommendedPreparationMeals: number;
    suggestedListingStrategy: string;
    disclaimer: string;
  } | null>(null);

  const [title, setTitle] = useState('Evening Chef Surplus Combo');
  const [originalPrice, setOriginalPrice] = useState(280);
  const [minPrice, setMinPrice] = useState(110);
  const [quantity, setQuantity] = useState(12);

  // Location & Coverage Management State
  const [myRestaurant, setMyRestaurant] = useState<Restaurant | null>(null);
  const [locLatLng, setLocLatLng] = useState({ lat: 18.537, lng: 73.893 });
  const [locAddress, setLocAddress] = useState('North Main Road, Koregaon Park, Pune');
  const [locArea, setLocArea] = useState('Koregaon Park');
  const [pickupInstr, setPickupInstr] = useState('');
  const [maxCovKm, setMaxCovKm] = useState(12);
  const [maxCovMins, setMaxCovMins] = useState(40);
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(true);
  const [nearbyReqsMap, setNearbyReqsMap] = useState<NgoRequirementMapItem[]>([]);
  const { route: ngoRoute, calculateRoute: calcNgoRoute } = useRouteCalculation();

  const path = location.pathname;
  const section = path.endsWith('/orders')
    ? 'orders'
    : path.endsWith('/menu')
      ? 'menu'
      : path.endsWith('/surplus')
        ? 'surplus'
        : path.endsWith('/ngo-requests')
          ? 'ngo-requests'
          : path.endsWith('/donations')
            ? 'donations'
            : path.endsWith('/verify')
              ? 'verify'
              : path.endsWith('/complaints')
                ? 'complaints'
                : path.endsWith('/analytics')
                  ? 'analytics'
                  : path.endsWith('/settings')
                    ? 'settings'
                    : 'overview';

  const loadData = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ listings: FoodListingView[] }>('/listings/mine', { token }),
      apiRequest<{ orders: Order[] }>('/orders', { token }),
      apiRequest<{ tickets: SupportTicket[] }>('/support/tickets', { token }),
      apiRequest<NonNullable<typeof donationAnalytics>>('/seller/donation-analytics', { token }),
      apiRequest<{ restaurants: Restaurant[] }>('/restaurants', { token }),
    ]).then(([l, o, t, da, rRes]) => {
      setListings(l.listings ?? []);
      setOrders(o.orders ?? []);
      setTickets(t.tickets ?? []);
      setDonationAnalytics(da);
      const owned = (rRes.restaurants ?? []).find((r) => r.ownerId === user?.id) ?? rRes.restaurants?.[0];
      if (owned) {
        setMyRestaurant(owned);
        setLocLatLng({ lat: owned.location.lat, lng: owned.location.lng });
        setLocAddress(owned.location.addressLine);
        setLocArea(owned.location.area);
        setPickupInstr(owned.pickupInstructions || '');
        if (owned.deliveryConfig) {
          setMaxCovKm(owned.deliveryConfig.maxDeliveryDistanceKm);
          setMaxCovMins(owned.deliveryConfig.maxDeliveryMinutes);
          setDeliveryEnabled(owned.deliveryConfig.deliveryEnabled);
          setPickupEnabled(owned.deliveryConfig.pickupEnabled);
        }
        fetchRestaurantNearbyInsights(token, owned.id)
          .then((ins) => setNearbyReqsMap(ins.nearbyNgoRequests ?? []))
          .catch(() => {});
      }
    });
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const handleCreateSurplus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setFeedback(null);
    try {
      const now = Date.now();
      await apiRequest('/listings', {
        method: 'POST',
        token,
        body: JSON.stringify({
          title,
          description: 'Freshly prepared unserved surplus batch with full traceability.',
          category: 'Main Course',
          listingType: 'SURPLUS',
          dietaryType: 'VEG',
          originalPrice: Number(originalPrice),
          minSellingPrice: Number(minPrice),
          totalQuantity: Number(quantity),
          preparedAt: new Date(now - 3600000).toISOString(),
          latestPickupTime: new Date(now + 2.5 * 3600000).toISOString(),
          safeConsumptionDeadline: new Date(now + 3.5 * 3600000).toISOString(),
          deliveryEligible: true,
          takeawayEligible: true,
          donationConsent: true,
          storageCondition: 'HOT_HOLD',
          packagingInfo: 'Tamper-evident insulated eco tray',
          ingredients: ['Basmati Rice', 'Paneer', 'Lentils', 'Spices'],
          allergens: ['Dairy'],
          isUnservedOnly: true,
        }),
      });
      setFeedback('Surplus listing created with dynamic pricing & batch safety traceability!');
      loadData();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Failed to create listing');
    }
  };

  const handleVerifyTakeaway = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      await apiRequest('/takeaway/verify', {
        method: 'POST',
        token,
        body: JSON.stringify({ tokenCode: tokenInput || undefined, otp: otpInput || undefined }),
      });
      setFeedback('Takeaway QR/OTP verified! Order marked COLLECTED & impact updated.');
      setOtpInput('');
      setTokenInput('');
      loadData();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  const handleAdvanceStatus = async (orderId: string, status: string) => {
    if (!token) return;
    try {
      await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status }),
      });
      loadData();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleRespondComplaint = async (ticketId: string, proposeReplacement = false) => {
    if (!token) return;
    const text =
      replyText[ticketId] || 'We apologize for the inconvenience and are reviewing packaging checks.';
    await apiRequest(`/seller/support/tickets/${ticketId}/respond`, {
      method: 'POST',
      token,
      body: JSON.stringify({
        response: text,
        proposeReplacement,
        requestAdminReview: !proposeReplacement,
      }),
    });
    setFeedback(`Response submitted for Support Ticket #${ticketId}`);
    loadData();
  };

  const handleRunForecast = async () => {
    if (!token) return;
    const res = await apiRequest<{ forecast: NonNullable<typeof forecast> }>('/ml/forecast-surplus', {
      method: 'POST',
      token,
      body: JSON.stringify({
        day_of_week: 5,
        hour_of_day: 20,
        is_festival: false,
        guest_count: 140,
        prepared_meals: 165,
      }),
    });
    setForecast(res.forecast);
  };

  const handleSaveLocationAndCoverage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !myRestaurant) return;
    try {
      const res = await updateRestaurantLocationApi(token, myRestaurant.id, {
        lat: locLatLng.lat,
        lng: locLatLng.lng,
        addressLine: locAddress,
        area: locArea,
        pickupInstructions: pickupInstr,
        deliveryConfig: {
          maxDeliveryDistanceKm: Number(maxCovKm),
          maxDeliveryMinutes: Number(maxCovMins),
          deliveryEnabled,
          pickupEnabled,
        },
      });
      setMyRestaurant(res.restaurant);
      setFeedback('Restaurant location, pickup instructions & delivery coverage updated!');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to update location');
    }
  };

  if (section === 'ngo-requests') {
    return (
      <div className="space-y-6">
        {myRestaurant && nearbyReqsMap.length > 0 && (
          <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card space-y-3">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#1C1C1C]">
              <MapPin className="h-4 w-4 text-[#24963F]" /> Nearby Verified NGO Meal Needs Map
            </h3>
            <NGORescueMap
              center={{
                lat: myRestaurant.location.lat,
                lng: myRestaurant.location.lng,
                label: myRestaurant.name,
              }}
              requirements={nearbyReqsMap}
              activeRoute={ngoRoute}
              onShowRouteTo={(lat, lng) =>
                calcNgoRoute(
                  { lat: myRestaurant.location.lat, lng: myRestaurant.location.lng },
                  { lat, lng },
                  'driving'
                )
              }
            />
          </div>
        )}
        <SellerNgoRequestsPanel mode="requests" />
      </div>
    );
  }
  if (section === 'donations') {
    return <SellerNgoRequestsPanel mode="offers" />;
  }

  const totalRevenue = orders
    .filter((o) => o.paymentStatus === 'PAID')
    .reduce((s, o) => s + o.totalAmount, 0);
  const availableSurplusMeals = listings.reduce((s, l) => s + l.availableQuantity, 0);
  const mealsSold = listings.reduce((s, l) => s + l.soldQuantity, 0);

  const chartData = [
    { name: 'Meals Sold', count: mealsSold },
    { name: 'Available Surplus', count: availableSurplusMeals },
    { name: 'Meals Donated', count: donationAnalytics?.measured.totalMealsDonated ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1C1C1C] md:text-3xl">
            Restaurant Partner Operations
          </h2>
          <p className="text-xs text-[#696969]">
            Kitchen surplus inventory, incoming orders, NGO donations, QR verification &amp; ML
            forecasting
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunForecast}
          className="inline-flex items-center gap-2 rounded-xl bg-[#E23744] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#CB202D]"
        >
          <Brain className="h-4 w-4" /> Surplus ML Forecast
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] px-4 py-3 text-xs font-semibold text-[#24963F]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Paid Revenue"
          value={`₹${totalRevenue}`}
          subtitle={`${mealsSold} meals sold`}
          icon={<DollarSign className="h-5 w-5" />}
          accent="red"
        />
        <StatCard
          title="Active Surplus"
          value={availableSurplusMeals}
          subtitle={`${listings.length} active batches`}
          icon={<Package className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          title="Meals Donated"
          value={donationAnalytics?.measured.totalMealsDonated ?? 0}
          subtitle={`${donationAnalytics?.estimated.foodWastePreventedKg ?? 0} kg saved`}
          icon={<HandHeart className="h-5 w-5" />}
          accent="green"
        />
        <StatCard
          title="Open Orders / Tickets"
          value={`${orders.length} / ${tickets.length}`}
          subtitle="Live kitchen queue"
          icon={<AlertCircle className="h-5 w-5" />}
          accent="neutral"
        />
      </div>

      {forecast && (
        <div className="rounded-2xl border border-[#F5A623]/30 bg-[#FEF6E7] p-5 text-xs">
          <div className="font-display text-base font-bold text-[#1C1C1C]">
            AI Surplus Forecast (Synthetic Pune Demo Model)
          </div>
          <p className="mt-1 text-[#696969]">{forecast.disclaimer}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-white p-3">
              <div className="text-[#696969]">Predicted Demand</div>
              <div className="text-lg font-extrabold text-[#1C1C1C]">
                {forecast.predictedDemandMeals} meals
              </div>
            </div>
            <div className="rounded-xl bg-white p-3">
              <div className="text-[#696969]">Predicted Surplus</div>
              <div className="text-lg font-extrabold text-[#E23744]">
                {forecast.predictedSurplusMeals} meals
              </div>
            </div>
            <div className="rounded-xl bg-white p-3">
              <div className="text-[#696969]">Recommended Prep</div>
              <div className="text-lg font-extrabold text-[#24963F]">
                {forecast.recommendedPreparationMeals} meals
              </div>
            </div>
          </div>
          <div className="mt-2 font-semibold text-[#1C1C1C]">
            Strategy: {forecast.suggestedListingStrategy}
          </div>
        </div>
      )}

      {(section === 'overview' || section === 'surplus' || section === 'menu') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateSurplus}
            className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card"
          >
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <PlusCircle className="h-5 w-5 text-[#E23744]" /> Publish Verified Surplus Batch
            </h3>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Surplus Food Title"
              className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm focus:border-[#E23744] focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-[#696969]">Original ₹</label>
                <input
                  type="number"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#696969]">Floor ₹</label>
                <input
                  type="number"
                  value={minPrice}
                  onChange={(e) => setMinPrice(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#696969]">Qty</label>
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#E23744] py-2.5 text-sm font-bold text-white transition hover:bg-[#CB202D]"
            >
              Create Surplus Listing
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <Utensils className="h-5 w-5 text-[#24963F]" /> Active Surplus Batches ({listings.length})
            </h3>
            {listings.length === 0 ? (
              <EmptyState title="No active surplus batches" />
            ) : (
              listings.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-xl border border-[#E8E8E8] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#1C1C1C]">{l.title}</div>
                    <div className="text-[#696969]">
                      Avail: {l.availableQuantity}/{l.totalQuantity} • Sold: {l.soldQuantity} •
                      Donated: {l.donatedQuantity}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 font-bold text-[#24963F]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> ₹{l.currentPrice}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {(section === 'overview' || section === 'orders' || section === 'verify') && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleVerifyTakeaway}
            className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card"
          >
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <QrCode className="h-5 w-5 text-[#E23744]" /> Single-Use Takeaway QR / OTP
            </h3>
            <input
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="QR Token Code (e.g. TKA_...)"
              className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm"
            />
            <input
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
              placeholder="6-digit Pickup OTP"
              className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#24963F] py-2.5 text-sm font-bold text-white transition hover:bg-[#1e7e34]"
            >
              Verify Collection (Single-Use)
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <h3 className="font-display text-lg font-bold text-[#1C1C1C]">
              Incoming Orders ({orders.length})
            </h3>
            {orders.length === 0 ? (
              <p className="text-xs text-[#696969]">No orders yet.</p>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="rounded-xl border border-[#E8E8E8] p-3 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>
                      {o.id} • {o.customerName}
                    </span>
                    <span className="text-[#E23744]">{o.status}</span>
                  </div>
                  <div className="mt-1 text-[#696969]">
                    {o.fulfillmentType} • ₹{o.totalAmount}
                    {o.pickupTokenCode && ` • Token: ${o.pickupTokenCode} (OTP: ${o.pickupOtp})`}
                  </div>
                  <div className="mt-2 flex gap-2">
                    {o.status === 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(o.id, 'ACCEPTED')}
                        className="rounded-lg bg-[#E23744] px-3 py-1 font-semibold text-white"
                      >
                        Accept
                      </button>
                    )}
                    {o.status === 'ACCEPTED' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(o.id, 'READY_FOR_PICKUP')}
                        className="rounded-lg bg-[#24963F] px-3 py-1 font-semibold text-white"
                      >
                        Mark Ready
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {(section === 'overview' || section === 'complaints') && (
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <AlertCircle className="h-5 w-5 text-[#E23744]" /> Order Complaints &amp; Quality
            Feedback ({tickets.length})
          </h3>
          {tickets.length === 0 ? (
            <p className="text-xs text-[#696969]">No complaints associated with your kitchen.</p>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="space-y-2 rounded-xl border border-[#E8E8E8] p-4 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span>
                    #{t.id} • {t.complaintCategory} ({t.priority})
                  </span>
                  <span className="text-[#E23744]">{t.status}</span>
                </div>
                <p className="text-[#696969]">{t.description}</p>
                {t.restaurantResponse ? (
                  <div className="rounded-lg bg-[#EAF7EE] p-2 text-[#24963F]">
                    <strong>Your Response:</strong> {t.restaurantResponse}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={replyText[t.id] || ''}
                      onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                      placeholder="Respond to complaint or confirm packaging check..."
                      className="flex-1 rounded-lg border border-[#E8E8E8] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleRespondComplaint(t.id, true)}
                      className="rounded-lg bg-[#24963F] px-3 py-1.5 font-semibold text-white"
                    >
                      Propose Replacement
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondComplaint(t.id, false)}
                      className="rounded-lg bg-[#E23744] px-3 py-1.5 font-semibold text-white"
                    >
                      Request Admin Review
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {(section === 'overview' || section === 'analytics') && donationAnalytics && (
        <div className="grid gap-6 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card md:grid-cols-2">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <BarChart2 className="h-5 w-5 text-[#E23744]" /> Revenue &amp; Sustainability
              Analytics
            </h3>
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-[#F8F8F8] p-4">
                <div className="text-[#696969]">NGOs Supported</div>
                <div className="text-xl font-extrabold text-[#1C1C1C]">
                  {donationAnalytics.measured.ngosSupportedCount}
                </div>
              </div>
              <div className="rounded-xl bg-[#EAF7EE] p-4">
                <div className="text-[#696969]">Waste Prevented</div>
                <div className="text-xl font-extrabold text-[#24963F]">
                  {donationAnalytics.estimated.foodWastePreventedKg} kg
                </div>
              </div>
              <div className="rounded-xl bg-[#FFF0F1] p-4">
                <div className="text-[#696969]">CO2e Avoided</div>
                <div className="text-xl font-extrabold text-[#E23744]">
                  {donationAnalytics.estimated.co2eAvoidedKg} kg
                </div>
              </div>
            </div>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E8E8" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#E23744" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {section === 'settings' && user && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E8E8E8] bg-white p-6 text-xs shadow-card">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
              <Settings className="h-5 w-5 text-[#E23744]" /> Restaurant Account Settings
            </h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-3 text-[#696969]">
              <div>
                <strong className="text-[#1C1C1C]">Owner:</strong> {user.name}
              </div>
              <div>
                <strong className="text-[#1C1C1C]">Email:</strong> {user.email}
              </div>
              <div>
                <strong className="text-[#1C1C1C]">Verification:</strong> {user.verificationStatus}
              </div>
            </div>
          </div>

          {myRestaurant && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={handleSaveLocationAndCoverage}
                className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 text-xs shadow-card"
              >
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#1C1C1C]">
                  <MapPin className="h-4 w-4 text-[#E23744]" /> Pin Restaurant &amp; Pickup Point
                </h3>
                <LocationPicker
                  initialLat={locLatLng.lat}
                  initialLng={locLatLng.lng}
                  initialAddress={locAddress}
                  heightClassName="h-52"
                  onChange={(loc) => {
                    setLocLatLng({ lat: loc.lat, lng: loc.lng });
                    setLocAddress(loc.formattedAddress);
                    setLocArea(loc.locality);
                  }}
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-[#696969]">Locality</label>
                    <input
                      value={locArea}
                      onChange={(e) => setLocArea(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E8E8E8] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#696969]">Max Coverage (km)</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={maxCovKm}
                      onChange={(e) => setMaxCovKm(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#E8E8E8] px-3 py-2"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-[#696969]">Max Delivery (mins)</label>
                    <input
                      type="number"
                      min={10}
                      max={90}
                      value={maxCovMins}
                      onChange={(e) => setMaxCovMins(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#E8E8E8] px-3 py-2"
                    />
                  </div>
                  <div className="flex items-end gap-3 pb-2">
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <input
                        type="checkbox"
                        checked={deliveryEnabled}
                        onChange={(e) => setDeliveryEnabled(e.target.checked)}
                        className="accent-[#E23744]"
                      />
                      Delivery
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <input
                        type="checkbox"
                        checked={pickupEnabled}
                        onChange={(e) => setPickupEnabled(e.target.checked)}
                        className="accent-[#E23744]"
                      />
                      Pickup
                    </label>
                  </div>
                </div>
                <input
                  value={pickupInstr}
                  onChange={(e) => setPickupInstr(e.target.value)}
                  placeholder="Pickup counter instructions..."
                  className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#E23744] px-5 py-2 font-bold text-white hover:bg-[#CB202D]"
                >
                  Save Location &amp; Coverage
                </button>
              </form>

              <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-6 shadow-card">
                <h3 className="font-display text-base font-bold text-[#1C1C1C]">
                  Live Delivery Coverage Isochrone
                </h3>
                <DeliveryCoverageMap
                  restaurantId={myRestaurant.id}
                  restaurantName={myRestaurant.name}
                  lat={locLatLng.lat}
                  lng={locLatLng.lng}
                  heightClassName="h-72"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
