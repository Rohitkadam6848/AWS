import React, { useEffect, useRef, useState } from 'react';
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiMapPin,
  FiMessageCircle,
  FiNavigation,
} from 'react-icons/fi';
import { LuBike } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { ChatDrawer } from '../components/ChatDrawer';
import { useSocket } from '../hooks/useSocket';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { ConversationSummary, DeliveryJob } from '../types/api';

export const DeliveryDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const { socket } = useSocket(token);
  const [available, setAvailable] = useState<DeliveryJob[]>([]);
  const [myJobs, setMyJobs] = useState<DeliveryJob[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeChatConvId, setActiveChatConvId] = useState<string | null>(null);
  const [profile, setProfile] = useState<{
    isOnline: boolean;
    totalDeliveries: number;
    totalEarningsInr: number;
  } | null>(null);
  const [gpsActiveForId, setGpsActiveForId] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('Idle');
  const [msg, setMsg] = useState<string | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ deliveries: DeliveryJob[] }>('/delivery/available', { token }),
      apiRequest<{ profile: typeof profile; jobs: DeliveryJob[] }>('/delivery/my-jobs', { token }),
      apiRequest<{ conversations: ConversationSummary[] }>('/conversations', { token }),
    ]).then(([a, m, c]) => {
      setAvailable(a.deliveries);
      setMyJobs(m.jobs);
      setProfile(m.profile);
      setConversations(c.conversations);
    });
  };

  useEffect(() => {
    load();
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [token]);

  const stopGpsSharing = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsActiveForId(null);
    setGpsStatus('Stopped');
  };

  const startBrowserGps = (deliveryId: string) => {
    if (!navigator.geolocation) {
      setGpsStatus('Browser Geolocation unavailable. Use Simulate GPS Step for demo.');
      return;
    }
    stopGpsSharing();
    setGpsActiveForId(deliveryId);
    setGpsStatus('Requesting GPS permission...');

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const payload = {
          deliveryId,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading ?? undefined,
          speed: pos.coords.speed ? pos.coords.speed * 3.6 : 22,
          timestamp: new Date().toISOString(),
        };
        setGpsStatus(
          `Sharing Live GPS (${payload.latitude.toFixed(4)}, ${payload.longitude.toFixed(4)})`
        );
        if (socket?.connected) {
          socket.emit('delivery:location:update', payload);
        } else if (token) {
          await apiRequest(`/deliveries/${deliveryId}/location`, {
            method: 'POST',
            token,
            body: JSON.stringify(payload),
          }).catch(() => {});
        }
      },
      (err) => {
        setGpsStatus(`GPS error (${err.message}). Use Simulate GPS Step for demo.`);
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
  };

  const simulateGpsStep = async (job: DeliveryJob) => {
    if (!token) return;
    const midLat = (job.pickupLocation.lat + job.dropLocation.lat) / 2;
    const midLng = (job.pickupLocation.lng + job.dropLocation.lng) / 2;
    const payload = {
      latitude: Number((midLat + (Math.random() - 0.5) * 0.004).toFixed(6)),
      longitude: Number((midLng + (Math.random() - 0.5) * 0.004).toFixed(6)),
      accuracy: 12,
      speed: 24,
      timestamp: new Date().toISOString(),
    };
    await apiRequest(`/deliveries/${job.id}/location`, {
      method: 'POST',
      token,
      body: JSON.stringify(payload),
    });
    setGpsStatus(`Simulated GPS ping sent (${payload.latitude}, ${payload.longitude})`);
    load();
  };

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
    setMsg('Delivery accepted! Customer chat & live tracking are now open.');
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
    if (gpsActiveForId === id) stopGpsSharing();
    setMsg('Delivery completed and impact recorded!');
    load();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink md:text-3xl">
            Delivery Partner Console
          </h1>
          <p className="text-xs text-muted">
            GPS Status: <strong>{gpsStatus}</strong> • Pull over safely before interacting.
          </p>
        </div>
        {profile && (
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-canvas px-4 py-2 text-xs">
              Deliveries: <strong>{profile.totalDeliveries}</strong> • Earnings:{' '}
              <strong className="text-primary">₹{profile.totalEarningsInr}</strong>
            </div>
            <button
              type="button"
              onClick={toggleOnline}
              className={`rounded-xl px-5 py-2.5 text-xs font-bold text-white ${
                profile.isOnline ? 'bg-primary' : 'bg-slate-500'
              }`}
            >
              {profile.isOnline ? 'Online' : 'Offline'}
            </button>
          </div>
        )}
      </div>

      {msg && (
        <div className="rounded-xl bg-primary-light p-3 text-xs font-semibold text-primary-dark">
          {msg}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <LuBike className="h-5 w-5 text-secondary" /> Nearby Feasible Requests ({available.length})
          </h2>
          {available.length === 0 ? (
            <p className="text-xs text-muted">No open delivery jobs right now.</p>
          ) : (
            available.map((j) => (
              <div key={j.id} className="rounded-xl border border-[#E5E7EB] p-4 text-xs">
                <div className="flex justify-between font-bold">
                  <span>{j.sellerName}</span>
                  <span className="text-primary">Payout ₹{j.payoutInr}</span>
                </div>
                <div className="mt-1 flex items-center gap-1 text-muted">
                  <FiMapPin className="h-3.5 w-3.5" />
                  {j.pickupLocation.area} → {j.dropLocation.area} ({j.distanceKm} km, ~{j.estimatedMinutes}m)
                </div>
                <button
                  type="button"
                  onClick={() => acceptJob(j.id)}
                  className="mt-3 w-full rounded-xl bg-primary py-3 text-xs font-bold text-white hover:bg-primary-dark"
                >
                  Accept Delivery
                </button>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <FiCheckCircle className="h-5 w-5 text-primary" /> Active & Completed Deliveries
          </h2>
          {myJobs.map((j) => {
            const conv = conversations.find((c) => c.orderId === j.orderId);
            const active = ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(j.status);
            return (
              <div key={j.id} className="space-y-2 rounded-xl border border-[#E5E7EB] p-4 text-xs">
                <div className="flex justify-between font-bold">
                  <span>
                    {j.orderId} • {j.customerName}
                  </span>
                  <span className="text-primary">{j.status}</span>
                </div>
                <div className="text-muted">
                  Pickup OTP: <strong>{j.pickupOtp}</strong> • Drop OTP: <strong>{j.deliveryOtp}</strong>
                </div>
                {j.safetyDelayAlert && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-red-50 p-2 text-[11px] font-semibold text-red-700">
                    <FiAlertTriangle className="h-4 w-4 shrink-0" />
                    Safety Deadline Warning — Do not hand over expired food.
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {active && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          gpsActiveForId === j.id ? stopGpsSharing() : startBrowserGps(j.id)
                        }
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 font-bold text-white ${
                          gpsActiveForId === j.id ? 'bg-red-600' : 'bg-primary-dark'
                        }`}
                      >
                        <FiNavigation className="h-3.5 w-3.5" />
                        {gpsActiveForId === j.id ? 'Stop GPS' : 'Share Live GPS'}
                      </button>
                      <button
                        type="button"
                        onClick={() => simulateGpsStep(j)}
                        className="rounded-xl border border-[#E5E7EB] bg-canvas px-3 py-2 font-semibold text-ink hover:border-primary"
                      >
                        Simulate GPS Step
                      </button>
                    </>
                  )}
                  {conv && (
                    <button
                      type="button"
                      onClick={() => setActiveChatConvId(conv.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-primary px-3 py-2 font-bold text-primary"
                    >
                      <FiMessageCircle className="h-3.5 w-3.5" /> Chat Customer
                      {conv.unreadCount > 0 ? ` (${conv.unreadCount})` : ''}
                    </button>
                  )}
                  {j.status === 'ASSIGNED' && (
                    <button
                      type="button"
                      onClick={() => pickupJob(j.id, j.pickupOtp)}
                      className="rounded-xl bg-secondary px-4 py-2 font-bold text-white"
                    >
                      Confirm Pickup OTP
                    </button>
                  )}
                  {j.status === 'OUT_FOR_DELIVERY' && (
                    <button
                      type="button"
                      onClick={() => completeJob(j.id, j.deliveryOtp)}
                      className="rounded-xl bg-primary px-4 py-2 font-bold text-white"
                    >
                      Complete Delivery OTP
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {activeChatConvId && (
        <ChatDrawer
          conversationId={activeChatConvId}
          isOpen={true}
          onClose={() => {
            setActiveChatConvId(null);
            load();
          }}
        />
      )}
    </div>
  );
};
