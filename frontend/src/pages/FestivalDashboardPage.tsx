import React, { useEffect, useState } from 'react';
import { Gift, HeartHandshake, QrCode, Sparkles } from 'lucide-react';
import { useSelector } from 'react-redux';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { DonationClaim, FoodListingView, Order } from '../types/api';

export const FestivalDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [listings, setListings] = useState<FoodListingView[]>([]);
  const [claims, setClaims] = useState<DonationClaim[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ listings: FoodListingView[] }>('/listings/mine', { token }),
      apiRequest<{ claims: DonationClaim[] }>('/donations/claims', { token }),
      apiRequest<{ orders: Order[] }>('/orders', { token }),
    ]).then(([l, c, o]) => {
      setListings(l.listings);
      setClaims(c.claims);
      setOrders(o.orders);
    });
  };

  useEffect(() => {
    load();
  }, [token]);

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
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-secondary">
          <Sparkles className="h-3.5 w-3.5" /> Christmas & Event Organizer Console
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-ink">
          Festival & Wedding Surplus Control Center
        </h1>
      </div>

      {feedback && (
        <div className="rounded-xl bg-primary-light px-4 py-3 text-sm font-semibold text-primary-dark">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Gift className="h-5 w-5 text-secondary" /> Festival Bulk Surplus Batches
          </h2>
          {listings.map((l) => (
            <div key={l.id} className="space-y-2 rounded-xl border p-4 text-xs">
              <div className="flex justify-between font-bold text-ink">
                <span>{l.title}</span>
                <span className="text-primary">₹{l.currentPrice} (Orig ₹{l.originalPrice})</span>
              </div>
              <div className="text-ink/70">
                Available: <strong>{l.availableQuantity}</strong> / {l.totalQuantity} • Sold:{' '}
                {l.soldQuantity} • Donated: {l.donatedQuantity}
              </div>
              <button
                type="button"
                onClick={() => triggerSellToDonate(l.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 font-semibold text-white hover:bg-primary-dark"
              >
                <HeartHandshake className="h-3.5 w-3.5" /> Offer Remaining to Verified NGOs
              </button>
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <QrCode className="h-5 w-5 text-primary" /> NGO Claims & Takeaway Handover
          </h2>

          {claims.map((c) => (
            <div key={c.id} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs">
              <div className="flex justify-between font-bold">
                <span>
                  {c.ngoName} ({c.quantity} meals)
                </span>
                <span className="text-primary">{c.status}</span>
              </div>
              <div className="mt-1 text-ink/70">OTP: {c.otp} • Token: {c.qrTokenCode}</div>
              {c.status === 'CLAIMED' && (
                <button
                  type="button"
                  onClick={() => verifyDonation(c.id, c.otp)}
                  className="mt-2 rounded-lg bg-primary px-3 py-1.5 font-semibold text-white"
                >
                  Verify NGO Collection
                </button>
              )}
            </div>
          ))}

          {orders
            .filter((o) => o.fulfillmentType === 'TAKEAWAY' && o.status !== 'COLLECTED')
            .map((o) => (
              <div key={o.id} className="rounded-xl border p-3 text-xs">
                <div className="font-bold">
                  Takeaway #{o.id} — {o.customerName}
                </div>
                <div className="text-ink/60">
                  OTP: {o.pickupOtp} • Status: {o.status}
                </div>
                {o.pickupTokenCode && o.pickupOtp && (
                  <button
                    type="button"
                    onClick={() => verifyTakeawayOrder(o.pickupTokenCode!, o.pickupOtp!)}
                    className="mt-2 rounded-lg bg-secondary px-3 py-1.5 font-semibold text-white"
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
