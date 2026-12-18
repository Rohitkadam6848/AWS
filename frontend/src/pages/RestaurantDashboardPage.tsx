import React, { useEffect, useState } from 'react';
import {
  FiAlertCircle,
  FiBarChart2,
  FiCheckCircle,
  FiMenu,
  FiPackage,
  FiPlusCircle,
} from 'react-icons/fi';
import { LuBrain, LuQrCode } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { FoodListingView, Order, SupportTicket } from '../types/api';

type Tab = 'overview' | 'orders' | 'surplus' | 'complaints';

export const RestaurantDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [tab, setTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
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

  const loadData = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ listings: FoodListingView[] }>('/listings/mine', { token }),
      apiRequest<{ orders: Order[] }>('/orders', { token }),
      apiRequest<{ tickets: SupportTicket[] }>('/support/tickets', { token }),
    ]).then(([l, o, t]) => {
      setListings(l.listings);
      setOrders(o.orders);
      setTickets(t.tickets);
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
    const text = replyText[ticketId] || 'We apologize for the inconvenience and are reviewing packaging checks.';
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

  const totalRevenue = orders
    .filter((o) => o.paymentStatus === 'PAID')
    .reduce((s, o) => s + o.totalAmount, 0);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:flex-row">
      {/* Collapsible Sidebar */}
      <aside
        className={`shrink-0 rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-sm transition-all ${
          sidebarOpen ? 'md:w-56' : 'md:w-16'
        }`}
      >
        <div className="mb-3 flex items-center justify-between px-2">
          {sidebarOpen && <span className="text-xs font-extrabold uppercase text-primary">Kitchen</span>}
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="rounded-lg p-1.5 hover:bg-canvas"
          >
            <FiMenu className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {(
            [
              ['overview', 'Overview', FiBarChart2],
              ['orders', 'Orders & QR', FiPackage],
              ['surplus', 'Surplus Batches', FiPlusCircle],
              ['complaints', `Complaints (${tickets.length})`, FiAlertCircle],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                tab === id ? 'bg-primary text-white' : 'text-ink/80 hover:bg-canvas'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {sidebarOpen && <span className="whitespace-nowrap">{label}</span>}
            </button>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink md:text-3xl">
              Restaurant Partner Dashboard
            </h1>
            <p className="text-xs text-muted">
              Manage surplus inventory, incoming orders, takeaway QR, complaints & ML forecasting
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunForecast}
            className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-orange-600"
          >
            <LuBrain className="h-4 w-4" /> Surplus ML Forecast
          </button>
        </div>

        {feedback && (
          <div className="rounded-xl bg-primary-light px-4 py-3 text-xs font-semibold text-primary-dark">
            {feedback}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-muted">Paid Revenue</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-primary-dark">
              ₹{totalRevenue}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-muted">Total Orders</div>
            <div className="mt-1 font-display text-2xl font-extrabold">{orders.length}</div>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-muted">Active Batches</div>
            <div className="mt-1 font-display text-2xl font-extrabold">{listings.length}</div>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-muted">Complaints</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-secondary">
              {tickets.length}
            </div>
          </div>
        </div>

        {forecast && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs">
            <div className="font-display text-base font-bold text-amber-950">
              AI Surplus Forecast (Synthetic Pune Demo Model)
            </div>
            <p className="mt-1 text-amber-900/80">{forecast.disclaimer}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-white p-3">
                <div className="text-muted">Predicted Demand</div>
                <div className="text-lg font-extrabold">{forecast.predictedDemandMeals} meals</div>
              </div>
              <div className="rounded-xl bg-white p-3">
                <div className="text-muted">Predicted Surplus</div>
                <div className="text-lg font-extrabold text-secondary">
                  {forecast.predictedSurplusMeals} meals
                </div>
              </div>
              <div className="rounded-xl bg-white p-3">
                <div className="text-muted">Recommended Prep</div>
                <div className="text-lg font-extrabold text-primary">
                  {forecast.recommendedPreparationMeals} meals
                </div>
              </div>
            </div>
            <div className="mt-2 font-semibold text-ink">
              Strategy: {forecast.suggestedListingStrategy}
            </div>
          </div>
        )}

        {(tab === 'overview' || tab === 'surplus') && (
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleCreateSurplus}
              className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm"
            >
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <FiPlusCircle className="h-5 w-5 text-primary" /> Publish Verified Surplus Batch
              </h2>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Surplus Food Title"
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] font-semibold">Original ₹</label>
                  <input
                    type="number"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold">Floor ₹</label>
                  <input
                    type="number"
                    value={minPrice}
                    onChange={(e) => setMinPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold">Qty</label>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-primary py-2.5 text-sm font-bold text-white hover:bg-primary-dark"
              >
                Create Surplus Listing
              </button>
            </form>

            <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <FiBarChart2 className="h-5 w-5 text-primary" /> Active Surplus Batches ({listings.length})
              </h2>
              {listings.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-xl border border-[#E5E7EB] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold">{l.title}</div>
                    <div className="text-muted">
                      Avail: {l.availableQuantity}/{l.totalQuantity} • Sold: {l.soldQuantity} •
                      Donated: {l.donatedQuantity}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 font-bold text-primary-dark">
                    <FiCheckCircle className="h-3.5 w-3.5" /> ₹{l.currentPrice}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(tab === 'overview' || tab === 'orders') && (
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleVerifyTakeaway}
              className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm"
            >
              <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                <LuQrCode className="h-5 w-5 text-secondary" /> Single-Use Takeaway QR / OTP
              </h2>
              <input
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="QR Token Code (e.g. TKA_...)"
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
              />
              <input
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="6-digit Pickup OTP"
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-secondary py-2.5 text-sm font-bold text-white hover:bg-orange-600"
              >
                Verify Collection (Single-Use)
              </button>
            </form>

            <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold">Incoming Orders ({orders.length})</h2>
              {orders.length === 0 ? (
                <p className="text-xs text-muted">No orders yet.</p>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="rounded-xl border border-[#E5E7EB] p-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>
                        {o.id} • {o.customerName}
                      </span>
                      <span className="text-primary">{o.status}</span>
                    </div>
                    <div className="mt-1 text-muted">
                      {o.fulfillmentType} • ₹{o.totalAmount}
                      {o.pickupTokenCode && ` • Token: ${o.pickupTokenCode} (OTP: ${o.pickupOtp})`}
                    </div>
                    <div className="mt-2 flex gap-2">
                      {o.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceStatus(o.id, 'ACCEPTED')}
                          className="rounded-lg bg-primary px-2.5 py-1 font-semibold text-white"
                        >
                          Accept
                        </button>
                      )}
                      {o.status === 'ACCEPTED' && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceStatus(o.id, 'READY_FOR_PICKUP')}
                          className="rounded-lg bg-secondary px-2.5 py-1 font-semibold text-white"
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

        {(tab === 'overview' || tab === 'complaints') && (
          <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <FiAlertCircle className="h-5 w-5 text-secondary" /> Order Complaints & Quality Feedback (
              {tickets.length})
            </h2>
            {tickets.length === 0 ? (
              <p className="text-xs text-muted">No complaints associated with your kitchen.</p>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="space-y-2 rounded-xl border border-[#E5E7EB] p-4 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      #{t.id} • {t.complaintCategory} ({t.priority})
                    </span>
                    <span className="text-primary">{t.status}</span>
                  </div>
                  <p className="text-ink/80">{t.description}</p>
                  {t.restaurantResponse ? (
                    <div className="rounded-lg bg-emerald-50 p-2 text-primary-dark">
                      <strong>Your Response:</strong> {t.restaurantResponse}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={replyText[t.id] || ''}
                        onChange={(e) => setReplyText({ ...replyText, [t.id]: e.target.value })}
                        placeholder="Respond to complaint or confirm kitchen/packaging issue..."
                        className="flex-1 rounded-lg border border-[#E5E7EB] px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRespondComplaint(t.id, true)}
                        className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-white"
                      >
                        Propose Replacement
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondComplaint(t.id, false)}
                        className="rounded-lg bg-secondary px-3 py-1.5 font-semibold text-white"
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
      </div>
    </div>
  );
};
