import React, { useEffect, useState } from 'react';
import { Bike, CheckCircle2, MapPin } from 'lucide-react';
import { useSelector } from 'react-redux';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { DeliveryJob } from '../types/api';

export const DeliveryDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [available, setAvailable] = useState<DeliveryJob[]>([]);
  const [myJobs, setMyJobs] = useState<DeliveryJob[]>([]);
  const [profile, setProfile] = useState<{
    isOnline: boolean;
    totalDeliveries: number;
    totalEarningsInr: number;
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ deliveries: DeliveryJob[] }>('/delivery/available', { token }),
      apiRequest<{ profile: typeof profile; jobs: DeliveryJob[] }>('/delivery/my-jobs', { token }),
    ]).then(([a, m]) => {
      setAvailable(a.deliveries);
      setMyJobs(m.jobs);
      setProfile(m.profile);
    });
  };

  useEffect(() => {
    load();
  }, [token]);

  const toggleOnline = async () => {
    if (!token || !profile) return;
    await apiRequest('/delivery/availability', {
      method: 'PATCH',
      token,
      body: JSON.stringify({ isOnline: !profile.isOnline }),
    });
    load();
  };

  const acceptJob = async (id: string) => {
    if (!token) return;
    await apiRequest(`/delivery/${id}/accept`, { method: 'POST', token });
    setMsg('Delivery job accepted! Verify Pickup OTP at kitchen.');
    load();
  };

  const pickupJob = async (id: string, pickupOtp: string) => {
    if (!token) return;
    await apiRequest(`/delivery/${id}/pickup`, {
      method: 'POST',
      token,
      body: JSON.stringify({ pickupOtp }),
    });
    setMsg('Picked up! En route to customer before safety deadline.');
    load();
  };

  const completeJob = async (id: string, deliveryOtp: string) => {
    if (!token) return;
    await apiRequest(`/delivery/${id}/complete`, {
      method: 'POST',
      token,
      body: JSON.stringify({ deliveryOtp }),
    });
    setMsg('Delivery completed and impact recorded!');
    load();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">
            Delivery Partner Dashboard
          </h1>
          <p className="text-sm text-ink/65">
            Deadline-aware Pune deliveries (simulated GPS coordinates for hackathon)
          </p>
        </div>
        {profile && (
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white px-4 py-2 text-xs shadow-sm">
              Deliveries: <strong>{profile.totalDeliveries}</strong> • Earnings:{' '}
              <strong className="text-primary">₹{profile.totalEarningsInr}</strong>
            </div>
            <button
              type="button"
              onClick={toggleOnline}
              className={`rounded-xl px-4 py-2 text-xs font-bold text-white ${
                profile.isOnline ? 'bg-primary' : 'bg-gray-500'
              }`}
            >
              {profile.isOnline ? 'Online' : 'Offline'}
            </button>
          </div>
        )}
      </div>

      {msg && <div className="rounded-xl bg-primary-light p-3 text-sm font-semibold text-primary-dark">{msg}</div>}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Bike className="h-5 w-5 text-secondary" /> Nearby Feasible Requests ({available.length})
          </h2>
          {available.length === 0 ? (
            <p className="text-xs text-ink/60">No open delivery jobs right now.</p>
          ) : (
            available.map((j) => (
              <div key={j.id} className="rounded-xl border p-4 text-xs">
                <div className="flex justify-between font-bold">
                  <span>{j.sellerName}</span>
                  <span className="text-primary">Payout ₹{j.payoutInr}</span>
                </div>
                <div className="mt-1 flex items-center gap-1 text-ink/65">
                  <MapPin className="h-3.5 w-3.5" />
                  {j.pickupLocation.area} → {j.dropLocation.area} ({j.distanceKm} km, ~{j.estimatedMinutes}m)
                </div>
                <button
                  type="button"
                  onClick={() => acceptJob(j.id)}
                  className="mt-3 rounded-xl bg-primary px-4 py-2 font-semibold text-white"
                >
                  Accept Delivery
                </button>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <CheckCircle2 className="h-5 w-5 text-primary" /> My Active & Completed Jobs
          </h2>
          {myJobs.map((j) => (
            <div key={j.id} className="rounded-xl border p-4 text-xs">
              <div className="flex justify-between font-bold">
                <span>
                  {j.orderId} • {j.customerName}
                </span>
                <span className="text-primary">{j.status}</span>
              </div>
              <div className="mt-1 text-ink/65">
                Pickup OTP: <strong>{j.pickupOtp}</strong> • Drop OTP: <strong>{j.deliveryOtp}</strong>
              </div>
              <div className="mt-3 flex gap-2">
                {j.status === 'ASSIGNED' && (
                  <button
                    type="button"
                    onClick={() => pickupJob(j.id, j.pickupOtp)}
                    className="rounded-lg bg-secondary px-3 py-1.5 font-semibold text-white"
                  >
                    Confirm Pickup OTP
                  </button>
                )}
                {j.status === 'OUT_FOR_DELIVERY' && (
                  <button
                    type="button"
                    onClick={() => completeJob(j.id, j.deliveryOtp)}
                    className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-white"
                  >
                    Confirm Customer Delivery OTP
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
