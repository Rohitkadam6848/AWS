import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Navigation,
  Route,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { ChatDrawer } from '../components/ChatDrawer';
import { MapboxMap } from '../components/map';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { apiRequest } from '../services/api';
import { optimizeRouteApi } from '../services/geospatialService';
import { RootState } from '../store/store';
import { ConversationSummary, DeliveryJob } from '../types/api';

export const DeliveryDashboardPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [available, setAvailable] = useState<DeliveryJob[]>([]);
  const [myJobs, setMyJobs] = useState<DeliveryJob[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeChatConvId, setActiveChatConvId] = useState<string | null>(null);
  const [profile, setProfile] = useState<{
    isOnline: boolean;
    totalDeliveries: number;
    totalEarningsInr: number;
    currentLocation?: { lat: number; lng: number; area: string };
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [optimizedRoute, setOptimizedRoute] = useState<{
    provider: string;
    totalDistanceKm: number;
    totalDurationMinutes: number;
    routeCoordinates: [number, number][];
    orderedStops: Array<{ id: string; label: string; orderIndex: number; legDurationMinutes: number }>;
  } | null>(null);

  const {
    activeDeliveryId: gpsActiveForId,
    gpsStatus,
    setGpsStatus,
    startLiveTracking: startBrowserGps,
    stopLiveTracking: stopGpsSharing,
  } = useLiveLocation(token);

  const load = () => {
    if (!token) return;
    Promise.all([
      apiRequest<{ deliveries: DeliveryJob[] }>('/delivery/available', { token }),
      apiRequest<{ profile: typeof profile; jobs: DeliveryJob[] }>('/delivery/my-jobs', { token }),
      apiRequest<{ conversations: ConversationSummary[] }>('/conversations', { token }),
    ]).then(([a, m, c]) => {
      setAvailable(a.deliveries ?? []);
      setMyJobs(m.jobs ?? []);
      setProfile(m.profile);
      setConversations(c.conversations ?? []);
    });
  };

  useEffect(() => {
    load();
  }, [token]);

  const handleOptimizeActiveStops = async () => {
    if (!token) return;
    const activeJobs = myJobs.filter((j) =>
      ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(j.status)
    );
    if (activeJobs.length === 0) return;

    const start = profile?.currentLocation || activeJobs[0].pickupLocation;
    const stops = activeJobs.map((j) => {
      const target = j.status === 'ASSIGNED' ? j.pickupLocation : j.dropLocation;
      return {
        id: j.id,
        label: `${j.status === 'ASSIGNED' ? 'Pickup' : 'Drop'} #${j.orderId} (${target.area})`,
        lat: target.lat,
        lng: target.lng,
        safeDeadline: j.safeDeadline,
      };
    });
    const res = await optimizeRouteApi(token, start, stops, 'driving');
    setOptimizedRoute(res.optimized);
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1C1C1C] md:text-3xl">
            Delivery Partner Console
          </h1>
          <p className="text-xs text-[#696969]">
            GPS Status: <strong className="text-[#1C1C1C]">{gpsStatus}</strong> • Pull over safely
            before interacting.
          </p>
        </div>
        {profile && (
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#F8F8F8] px-4 py-2 text-xs">
              Deliveries: <strong>{profile.totalDeliveries}</strong> • Earnings:{' '}
              <strong className="text-[#24963F]">₹{profile.totalEarningsInr}</strong>
            </div>
            <button
              type="button"
              onClick={toggleOnline}
              className={`rounded-xl px-5 py-2.5 text-xs font-bold text-white transition ${
                profile.isOnline ? 'bg-[#24963F]' : 'bg-[#696969]'
              }`}
            >
              {profile.isOnline ? 'Online' : 'Offline'}
            </button>
          </div>
        )}
      </div>

      {msg && (
        <div className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] p-3 text-xs font-semibold text-[#24963F]">
          {msg}
        </div>
      )}

      {myJobs.some((j) => ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(j.status)) && (
        <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#1C1C1C]">
                <Route className="h-4 w-4 text-[#E23744]" /> Multi-Stop Safety Route Optimization
              </h2>
              <p className="text-[11px] text-[#696969]">
                Prioritizes earliest food safety &amp; pickup deadlines over raw distance
              </p>
            </div>
            <button
              type="button"
              onClick={handleOptimizeActiveStops}
              className="rounded-xl bg-[#E23744] px-4 py-2 text-xs font-bold text-white hover:bg-[#CB202D]"
            >
              Optimize Active Stops
            </button>
          </div>

          {optimizedRoute && (
            <div className="grid gap-4 md:grid-cols-2">
              <MapboxMap
                center={[
                  profile?.currentLocation?.lng ?? 73.882,
                  profile?.currentLocation?.lat ?? 18.532,
                ]}
                zoom={12.4}
                heightClassName="h-56"
                routeCoordinates={optimizedRoute.routeCoordinates}
                markers={myJobs
                  .filter((j) => ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(j.status))
                  .map((j) => ({
                    id: `opt_${j.id}`,
                    lat: (j.status === 'ASSIGNED' ? j.pickupLocation : j.dropLocation).lat,
                    lng: (j.status === 'ASSIGNED' ? j.pickupLocation : j.dropLocation).lng,
                    color: j.status === 'ASSIGNED' ? '#E23744' : '#24963F',
                    title: j.orderId,
                  }))}
              />
              <div className="space-y-2 text-xs">
                <div className="font-bold text-[#1C1C1C]">
                  Total Est: {optimizedRoute.totalDistanceKm} km •{' '}
                  {optimizedRoute.totalDurationMinutes} mins
                </div>
                {optimizedRoute.orderedStops.map((s) => (
                  <div key={s.id} className="rounded-xl bg-[#F8F8F8] p-2.5">
                    <strong>#{s.orderIndex}</strong> {s.label} (~{s.legDurationMinutes}m leg)
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <Bike className="h-5 w-5 text-[#E23744]" /> Nearby Feasible Requests ({available.length})
          </h2>
          {available.length === 0 ? (
            <p className="text-xs text-[#696969]">No open delivery jobs right now.</p>
          ) : (
            available.map((j) => (
              <div key={j.id} className="rounded-xl border border-[#E8E8E8] p-4 text-xs">
                <div className="flex justify-between font-bold">
                  <span>{j.sellerName}</span>
                  <span className="text-[#24963F]">Payout ₹{j.payoutInr}</span>
                </div>
                <div className="mt-1 flex items-center gap-1 text-[#696969]">
                  <MapPin className="h-3.5 w-3.5 text-[#E23744]" />
                  {j.pickupLocation.area} &rarr; {j.dropLocation.area} ({j.distanceKm} km, ~
                  {j.estimatedMinutes}m)
                </div>
                <button
                  type="button"
                  onClick={() => acceptJob(j.id)}
                  className="mt-3 w-full rounded-xl bg-[#E23744] py-3 text-xs font-bold text-white transition hover:bg-[#CB202D]"
                >
                  Accept Delivery
                </button>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#1C1C1C]">
            <CheckCircle2 className="h-5 w-5 text-[#24963F]" /> Active &amp; Completed Deliveries
          </h2>
          {myJobs.map((j) => {
            const conv = conversations.find((c) => c.orderId === j.orderId);
            const active = ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(j.status);
            return (
              <div
                key={j.id}
                className="space-y-2 rounded-xl border border-[#E8E8E8] p-4 text-xs"
              >
                <div className="flex justify-between font-bold">
                  <span>
                    {j.orderId} • {j.customerName}
                  </span>
                  <span className="text-[#E23744]">{j.status}</span>
                </div>
                <div className="text-[#696969]">
                  Pickup OTP: <strong>{j.pickupOtp}</strong> • Drop OTP:{' '}
                  <strong>{j.deliveryOtp}</strong>
                </div>
                {j.safetyDelayAlert && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-[#FEF2F2] p-2 text-[11px] font-semibold text-[#DC2626]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Safety Deadline Warning &mdash; Do not hand over expired food.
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
                          gpsActiveForId === j.id ? 'bg-[#DC2626]' : 'bg-[#1C1C1C]'
                        }`}
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        {gpsActiveForId === j.id ? 'Stop GPS' : 'Share Live GPS'}
                      </button>
                      <button
                        type="button"
                        onClick={() => simulateGpsStep(j)}
                        className="rounded-xl border border-[#E8E8E8] bg-[#F8F8F8] px-3 py-2 font-semibold text-[#1C1C1C] hover:border-[#E23744]"
                      >
                        Simulate GPS Step
                      </button>
                    </>
                  )}
                  {conv && (
                    <button
                      type="button"
                      onClick={() => setActiveChatConvId(conv.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E23744] px-3 py-2 font-bold text-[#E23744] hover:bg-[#FFF0F1]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Chat Customer
                      {conv.unreadCount > 0 ? ` (${conv.unreadCount})` : ''}
                    </button>
                  )}
                  {j.status === 'ASSIGNED' && (
                    <button
                      type="button"
                      onClick={() => pickupJob(j.id, j.pickupOtp)}
                      className="rounded-xl bg-[#F5A623] px-4 py-2 font-bold text-white"
                    >
                      Confirm Pickup OTP
                    </button>
                  )}
                  {j.status === 'OUT_FOR_DELIVERY' && (
                    <button
                      type="button"
                      onClick={() => completeJob(j.id, j.deliveryOtp)}
                      className="rounded-xl bg-[#24963F] px-4 py-2 font-bold text-white"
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
