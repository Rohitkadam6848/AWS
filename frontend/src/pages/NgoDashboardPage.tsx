import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { HeartHandshake, PackageCheck } from 'lucide-react';
import { useSelector } from 'react-redux';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { DonationClaim, FoodListingView } from '../types/api';

export const NgoDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [eligible, setEligible] = useState<(FoodListingView & { isPastDonationCutoff: boolean })[]>([]);
  const [claims, setClaims] = useState<DonationClaim[]>([]);
  const [claimQty, setClaimQty] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ donations: typeof eligible }>('/donations/eligible', { token }),
      apiRequest<{ claims: DonationClaim[] }>('/donations/claims', { token }),
    ]).then(([d, c]) => {
      setEligible(d.donations);
      setClaims(c.claims);
    });
  };

  useEffect(() => {
    load();
  }, [token]);

  const handleClaim = async (listingId: string, maxQty: number) => {
    if (!token) return;
    const qty = Math.min(maxQty, claimQty[listingId] || Math.min(10, maxQty));
    try {
      await apiRequest(`/donations/${listingId}/claim`, {
        method: 'POST',
        token,
        body: JSON.stringify({ quantity: qty }),
      });
      setMsg(`Atomically claimed ${qty} meals! Present QR/OTP at collection bay.`);
      load();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Claim failed');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-ink">
          Verified NGO Food Rescue Dashboard
        </h1>
        <p className="text-sm text-ink/65">
          Atomic surplus food claims from verified kitchens & festivals before food safety deadlines
        </p>
      </div>

      {msg && <div className="rounded-xl bg-primary-light p-3 text-sm font-semibold text-primary-dark">{msg}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <HeartHandshake className="h-5 w-5 text-primary" /> Eligible Surplus Donations ({eligible.length})
          </h2>
          {eligible.map((item) => (
            <div key={item.id} className="space-y-2 rounded-xl border p-4 text-xs">
              <div className="flex justify-between font-bold">
                <span>{item.title}</span>
                <span className="text-primary">{item.availableQuantity} meals available</span>
              </div>
              <div className="text-ink/70">
                {item.sellerName} • {item.storageCondition} • Safe until{' '}
                {new Date(item.safeConsumptionDeadline).toLocaleTimeString()}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min={1}
                  max={item.availableQuantity}
                  value={claimQty[item.id] ?? Math.min(10, item.availableQuantity)}
                  onChange={(e) =>
                    setClaimQty({ ...claimQty, [item.id]: Number(e.target.value) })
                  }
                  className="w-20 rounded-lg border px-2 py-1.5 font-bold"
                />
                <button
                  type="button"
                  onClick={() => handleClaim(item.id, item.availableQuantity)}
                  className="rounded-xl bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-dark"
                >
                  Claim Donation Atomically
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <PackageCheck className="h-5 w-5 text-secondary" /> Claimed Pickups & QR Passes
          </h2>
          {claims.length === 0 ? (
            <p className="text-xs text-ink/60">No claimed donations yet.</p>
          ) : (
            claims.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-4 rounded-xl border p-4 text-xs">
                <div>
                  <div className="font-bold">{c.listingTitle}</div>
                  <div className="text-ink/65">
                    {c.sellerName} • Qty: {c.quantity} • Status: <strong>{c.status}</strong>
                  </div>
                  <div className="mt-1 font-bold text-primary-dark">
                    OTP: {c.otp} ({c.qrTokenCode})
                  </div>
                </div>
                <QRCodeSVG value={JSON.stringify({ token: c.qrTokenCode, otp: c.otp })} size={68} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
