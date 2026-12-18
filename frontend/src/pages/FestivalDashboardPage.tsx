import React, { useEffect, useState } from 'react';
import { Gift, HandHeart, QrCode, Sparkles } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { SellerNgoRequestsPanel } from '../components/SellerNgoRequestsPanel';
import { StatCard } from '../components/ui';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { DonationClaim, FestivalEvent, FoodListingView, Order } from '../types/api';

export const FestivalDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const location = useLocation();
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [festivals, setFestivals] = useState<FestivalEvent[]>([]);
  const [claims, setClaims] = useState<DonationClaim[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const path = location.pathname;
  const section = path.endsWith('/ngo-requests')
    ? 'ngo-requests'
    : path.endsWith('/donations')
      ? 'donations'
      : path.endsWith('/orders')
        ? 'orders'
        : path.endsWith('/events')
          ? 'events'
          : 'overview';

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ listings: FoodListingView[] }>('/listings/mine', { token }),
      apiRequest<{ festivals: FestivalEvent[] }>('/festivals', { token }),
      apiRequest<{ claims: DonationClaim[] }>('/donations/claims', { token }),
      apiRequest<{ orders: Order[] }>('/orders', { token }),
    ]).then(([l, f, c, o]) => {
      setListings(l.listings ?? []);
      setFestivals(f.festivals ?? []);
      setClaims(c.claims ?? []);
      setOrders(o.orders ?? []);
    });
  };

  useEffect(() => {
    load();
  }, [token]);

  if (section === 'ngo-requests') {
    return <SellerNgoRequestsPanel mode="requests" />;
  }
  if (section === 'donations') {
    return <SellerNgoRequestsPanel mode="offers" />;
  }

  const triggerSellToDonate = async (listingId: string) => {
    if (!token) return;
    const res = await apiRequest<{ matchedOffers: { notifiedNgos: string[] }[] }>(
      '/donations/sell-to-donate/run',
      {
        method: 'POST',
        token,
        body: JSON.stringify({ listingId }),
      }
    );
    const ngos = res.matchedOffers[0]?.notifiedNgos.join(', ') || 'none available';
    setFeedback(`Sell-to-Donate triggered! Notified verified NGOs: ${ngos}`);
  };

  const verifyDonation = async (claimId: string, otp: string) => {
    if (!token) return;
    await apiRequest(`/donations/claims/${claimId}/collect`, {
      method: 'POST',
      token,
      body: JSON.stringify({ otpOrToken: otp }),
    });
    setFeedback('NGO donation collection verified! Impact dashboard updated.');
    load();
  };

  const verifyTakeawayOrder = async (tokenCode: string, otp: string) => {
    if (!token) return;
    await apiRequest('/takeaway/verify', {
      method: 'POST',
      token,
      body: JSON.stringify({ tokenCode, otp }),
    });
    setFeedback('Takeaway guest collection verified!');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF0F1] px-3 py-1 text-xs font-bold text-[#E23744]">
          <Sparkles className="h-3.5 w-3.5" /> Christmas &amp; Event Organizer Console
        </span>
        <h2 className="mt-2 font-display text-2xl font-bold text-[#1C1C1C] md:text-3xl">
          Festival &amp; Wedding Surplus Control Center
        </h2>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] px-4 py-3 text-xs font-semibold text-[#24963F]">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="Active Events" value={festivals.length} accent="red" />
        <StatCard title="Bulk Batches" value={listings.length} accent="amber" />
        <StatCard title="NGO Claims" value={claims.length} accent="green" />
        <StatCard title="Festival Orders" value={orders.length} accent="neutral" />
      </div>

      {section === 'events' && (
        <div className="grid gap-4 md:grid-cols-2">
          {festivals.map((f) => (
            <div
              key={f.id}
              className="rounded-2xl border border-[#E8E8E8] bg-white p-5 text-xs shadow-card"
            >
              <div className="font-bold text-[#E23744]">
                {f.category} • {f.status}
              </div>
              <div className="mt-1 font-display text-base font-bold text-[#1C1C1C]">{f.name}</div>
              <p className="mt-1 text-[#696969]">{f.description}</p>
              <div className="mt-3 flex gap-4 font-semibold">
                <span>Prepared: {f.preparedFoodMeals}</span>
                <span className="text-[#24963F]">Surplus Pool: {f.surplusCalculatedMeals}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Gift className="h-5 w-5 text-[#E23744]" /> Festival Bulk Surplus Batches
          </h3>
          {listings.map((l) => (
            <div
              key={l.id}
              className="space-y-2 rounded-xl border border-[#E8E8E8] p-4 text-xs"
            >
              <div className="flex justify-between font-bold text-[#1C1C1C]">
                <span>{l.title}</span>
                <span className="text-[#24963F]">
                  ₹{l.currentPrice} (Orig ₹{l.originalPrice})
                </span>
              </div>
              <div className="text-[#696969]">
                Available: <strong>{l.availableQuantity}</strong> / {l.totalQuantity} • Sold:{' '}
                {l.soldQuantity} • Donated: {l.donatedQuantity}
              </div>
              <button
                type="button"
                onClick={() => triggerSellToDonate(l.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#24963F] px-3 py-2 font-semibold text-white transition hover:bg-[#1e7e34]"
              >
                <HandHeart className="h-3.5 w-3.5" /> Offer Remaining to Verified NGOs
              </button>
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <QrCode className="h-5 w-5 text-[#24963F]" /> NGO Claims &amp; Takeaway Handover
          </h3>

          {claims.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE]/50 p-3 text-xs"
            >
              <div className="flex justify-between font-bold">
                <span>
                  {c.ngoName} ({c.quantity} meals)
                </span>
                <span className="text-[#24963F]">{c.status}</span>
              </div>
              <div className="mt-1 text-[#696969]">
                OTP: {c.otp} • Token: {c.qrTokenCode}
              </div>
              {c.status === 'CLAIMED' && (
                <button
                  type="button"
                  onClick={() => verifyDonation(c.id, c.otp)}
                  className="mt-2 rounded-lg bg-[#24963F] px-3 py-1.5 font-semibold text-white"
                >
                  Verify NGO Collection
                </button>
              )}
            </div>
          ))}

          {orders
            .filter((o) => o.fulfillmentType === 'TAKEAWAY' && o.status !== 'COLLECTED')
            .map((o) => (
              <div key={o.id} className="rounded-xl border border-[#E8E8E8] p-3 text-xs">
                <div className="font-bold text-[#1C1C1C]">
                  Takeaway #{o.id} &mdash; {o.customerName}
                </div>
                <div className="text-[#696969]">
                  OTP: {o.pickupOtp} • Status: {o.status}
                </div>
                {o.pickupTokenCode && o.pickupOtp && (
                  <button
                    type="button"
                    onClick={() => verifyTakeawayOrder(o.pickupTokenCode!, o.pickupOtp!)}
                    className="mt-2 rounded-lg bg-[#E23744] px-3 py-1.5 font-semibold text-white"
                  >
                    Verify Guest Takeaway OTP
                  </button>
                )}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
