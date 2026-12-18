import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Clock,
  Headphones,
  MessageCircle,
  Navigation,
  RefreshCw,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { ChatDrawer } from '../components/ChatDrawer';
import { DeliveryMap } from '../components/DeliveryMap';
import { LoadingSkeleton } from '../components/ui';
import { useSocket } from '../hooks/useSocket';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { OrderTrackingSnapshot } from '../types/api';

const ORDER_STAGES = [
  'CONFIRMED',
  'ACCEPTED',
  'PREPARING',
  'DELIVERY_PARTNER_ASSIGNED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const OrderTrackingPage: React.FC = () => {
  const { id } = useParams();
  const { token } = useSelector((s: RootState) => s.auth);
  const { socket, connected } = useSocket(token);
  const [snapshot, setSnapshot] = useState<OrderTrackingSnapshot | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTracking = () => {
    if (!id || !token) return;
    apiRequest<OrderTrackingSnapshot>(`/orders/${id}/tracking`, { token })
      .then((res) => {
        setSnapshot(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load tracking'));
  };

  useEffect(() => {
    loadTracking();
  }, [id, token]);

  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('order:subscribe', { orderId: id });

    const onLocation = (payload: {
      orderId: string;
      location: NonNullable<OrderTrackingSnapshot['delivery']>['latestLocation'];
      remainingDistanceKm: number;
      estimatedMinutes: number;
      safetyDelayAlert: NonNullable<OrderTrackingSnapshot['delivery']>['safetyDelayAlert'];
    }) => {
      if (payload.orderId !== id) return;
      setSnapshot((prev) =>
        prev && prev.delivery
          ? {
              ...prev,
              delivery: {
                ...prev.delivery,
                latestLocation: payload.location,
                remainingDistanceKm: payload.remainingDistanceKm,
                estimatedMinutes: payload.estimatedMinutes,
                isGpsStale: false,
                safetyDelayAlert: payload.safetyDelayAlert,
              },
            }
          : prev
      );
    };

    const onStatus = (payload: { orderId: string }) => {
      if (payload.orderId === id) loadTracking();
    };

    socket.on('delivery:location:received', onLocation);
    socket.on('order:status:update', onStatus);
    return () => {
      socket.off('delivery:location:received', onLocation);
      socket.off('order:status:update', onStatus);
    };
  }, [socket, id]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center">
        <div className="rounded-2xl border border-[#DC2626]/25 bg-[#FEF2F2] p-6 text-sm font-semibold text-[#DC2626]">
          {error}
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <LoadingSkeleton count={3} variant="list" />
      </div>
    );
  }

  const { order, delivery, deliveryPartner, route, conversationId } = snapshot;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase text-[#E23744]">Order #{order.id}</span>
          <h1 className="font-display text-2xl font-bold text-[#1C1C1C] md:text-3xl">
            Live Order Tracking &mdash; {order.sellerName}
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-[#696969]">
            <span
              className={`h-2 w-2 rounded-full ${connected ? 'bg-[#24963F]' : 'bg-[#F5A623]'}`}
            />
            {connected ? 'Real-time WebSocket active' : 'Syncing via REST'}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadTracking}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1C1C] hover:border-[#E23744]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          {conversationId && (
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E23744] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#CB202D]"
            >
              <MessageCircle className="h-4 w-4" /> Chat with Partner
            </button>
          )}
          <Link
            to="/support"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1C1C] hover:border-[#E23744]"
          >
            <Headphones className="h-3.5 w-3.5 text-[#E23744]" /> Help &amp; Support
          </Link>
        </div>
      </div>

      {delivery?.safetyDelayAlert && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#DC2626]/25 bg-[#FEF2F2] p-4 text-xs text-[#DC2626]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <div className="font-bold">Deadline-Aware Food Safety Alert</div>
            <p className="mt-0.5">{delivery.safetyDelayAlert.reason}</p>
            <p className="mt-1 font-semibold">
              Food safety deadlines are never extended automatically. Operational support has been
              notified.
            </p>
          </div>
        </div>
      )}

      {delivery?.isGpsStale && (
        <div className="rounded-xl border border-[#F5A623]/30 bg-[#FEF6E7] px-4 py-2.5 text-xs font-semibold text-[#1C1C1C]">
          GPS signal has not updated in over 60 seconds — showing last verified partner location.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {delivery ? (
            <DeliveryMap
              pickup={{
                lat: delivery.pickupLocation.lat,
                lng: delivery.pickupLocation.lng,
                label: order.sellerName,
              }}
              drop={{
                lat: delivery.dropLocation.lat,
                lng: delivery.dropLocation.lng,
                label: delivery.dropLocation.addressLine,
              }}
              driver={
                delivery.latestLocation && deliveryPartner
                  ? {
                      lat: delivery.latestLocation.latitude,
                      lng: delivery.latestLocation.longitude,
                      label: deliveryPartner.name,
                    }
                  : null
              }
              routeCoordinates={route.coordinates}
              isSimulatedRoute={route.isSimulated}
            />
          ) : (
            <div className="rounded-2xl border border-[#E8E8E8] bg-white p-8 text-center text-sm text-[#696969]">
              Takeaway order — collect directly from {order.sellerName}.
            </div>
          )}

          <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <h2 className="mb-4 font-display text-base font-bold text-[#1C1C1C]">
              Order Status Timeline
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ORDER_STAGES.map((stage) => {
                const reached =
                  order.statusHistory.some((h) => h.status === stage) || order.status === stage;
                return (
                  <div
                    key={stage}
                    className={`rounded-xl border p-3 text-xs ${
                      reached
                        ? 'border-[#24963F] bg-[#EAF7EE] text-[#24963F]'
                        : 'border-[#E8E8E8] bg-[#F8F8F8] text-[#696969]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{stage.replace(/_/g, ' ')}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {delivery && (
            <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase text-[#696969]">
                    Estimated Arrival
                  </div>
                  <div className="font-display text-2xl font-extrabold text-[#1C1C1C]">
                    {order.status === 'DELIVERED' ? 'Delivered' : `${delivery.estimatedMinutes} mins`}
                  </div>
                </div>
                <Navigation className="h-6 w-6 text-[#E23744]" />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-[#696969]">
                <span>Remaining distance: {delivery.remainingDistanceKm} km</span>
                <span className="inline-flex items-center gap-1 text-[#24963F] font-medium">
                  <ShieldCheck className="h-3.5 w-3.5" /> Safe till{' '}
                  {new Date(delivery.safeDeadline).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {delivery.deliveryOtp && order.status !== 'DELIVERED' && (
                <div className="mt-4 rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] p-3 text-center">
                  <div className="text-[10px] font-bold uppercase text-[#24963F]">
                    Share Delivery OTP at Doorstep
                  </div>
                  <div className="font-display text-2xl font-extrabold tracking-widest text-[#1C1C1C]">
                    {delivery.deliveryOtp}
                  </div>
                </div>
              )}
            </div>
          )}

          {deliveryPartner ? (
            <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF0F1] text-[#E23744]">
                  <Bike className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-display text-sm font-bold text-[#1C1C1C]">
                    {deliveryPartner.name}
                  </div>
                  <div className="text-xs text-[#696969]">
                    {deliveryPartner.vehicleType} • {deliveryPartner.vehicleNumber}
                  </div>
                </div>
                <span className="ml-auto inline-flex items-center gap-1 rounded-md bg-[#24963F] px-2 py-0.5 text-xs font-bold text-white">
                  {deliveryPartner.rating} <Star className="h-3 w-3 fill-current" />
                </span>
              </div>

              {conversationId && (
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#E23744] py-2 text-xs font-bold text-[#E23744] hover:bg-[#FFF0F1]"
                >
                  <MessageCircle className="h-4 w-4" /> Message{' '}
                  {deliveryPartner.name.split(' ')[0]}
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 text-xs text-[#696969] shadow-card">
              <Clock className="mb-1 h-4 w-4 text-[#E23744]" />
              Waiting for a nearby FeastSave delivery partner to accept this request.
            </div>
          )}

          <div className="rounded-2xl border border-[#E8E8E8] bg-white p-5 text-xs shadow-card">
            <h3 className="mb-2 font-display text-sm font-bold text-[#1C1C1C]">Order Summary</h3>
            {order.items.map((it) => (
              <div key={it.itemId} className="flex justify-between py-1">
                <span>
                  {it.quantity}x {it.title}
                </span>
                <span className="font-semibold">₹{it.unitLockedPrice * it.quantity}</span>
              </div>
            ))}
            <div className="mt-2 flex justify-between border-t border-[#E8E8E8] pt-2 font-bold">
              <span>Total Paid ({order.paymentStatus})</span>
              <span>₹{order.totalAmount}</span>
            </div>
          </div>
        </div>
      </div>

      {conversationId && (
        <ChatDrawer
          conversationId={conversationId}
          isOpen={chatOpen}
          onClose={() => setChatOpen(false)}
          title={deliveryPartner ? `Chat with ${deliveryPartner.name}` : 'Delivery Chat'}
        />
      )}
    </div>
  );
};
