import React, { useEffect, useState } from 'react';
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiHeadphones,
  FiMessageCircle,
  FiNavigation,
  FiRefreshCw,
  FiShield,
  FiStar,
} from 'react-icons/fi';
import { LuBike } from 'react-icons/lu';
import { useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { ChatDrawer } from '../components/ChatDrawer';
import { DeliveryMap } from '../components/DeliveryMap';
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
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return <div className="mx-auto max-w-5xl p-8 text-sm text-muted">Loading live tracking...</div>;
  }

  const { order, delivery, deliveryPartner, route, conversationId } = snapshot;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase text-primary">Order #{order.id}</span>
          <h1 className="font-display text-2xl font-extrabold text-ink md:text-3xl">
            Live Order Tracking — {order.sellerName}
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
            <span className={`h-2 w-2 rounded-full ${connected ? 'bg-primary-accent' : 'bg-amber-500'}`} />
            {connected ? 'Real-time WebSocket active' : 'Syncing via REST'}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadTracking}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:border-primary"
          >
            <FiRefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          {conversationId && (
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-primary-dark"
            >
              <FiMessageCircle className="h-4 w-4" /> Chat with Partner
            </button>
          )}
          <Link
            to="/support"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-ink hover:border-secondary"
          >
            <FiHeadphones className="h-3.5 w-3.5 text-secondary" /> Help & Support
          </Link>
        </div>
      </div>

      {/* Deadline Safety Delay Warning */}
      {delivery?.safetyDelayAlert && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          <FiAlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <div className="font-bold">Deadline-Aware Food Safety Alert</div>
            <p className="mt-0.5">{delivery.safetyDelayAlert.reason}</p>
            <p className="mt-1 font-semibold">
              Food safety deadlines are never extended automatically. Operational support has been notified.
            </p>
          </div>
        </div>
      )}

      {delivery?.isGpsStale && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
          GPS signal has not updated in over 60 seconds — showing last verified partner location.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Interactive Map */}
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
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-muted">
              Takeaway order — collect directly from {order.sellerName}.
            </div>
          )}

          {/* Authoritative Backend Timeline */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-display text-base font-bold text-ink">
              Order Status Timeline
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {ORDER_STAGES.map((stage) => {
                const reached = order.statusHistory.some((h) => h.status === stage) || order.status === stage;
                return (
                  <div
                    key={stage}
                    className={`rounded-xl border p-3 text-xs ${
                      reached
                        ? 'border-primary bg-primary-light/60 text-primary-dark'
                        : 'border-[#E5E7EB] bg-canvas text-muted'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold">
                      <FiCheckCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{stage.replace(/_/g, ' ')}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Partner, ETA, OTP & Order Summary */}
        <div className="space-y-4">
          {delivery && (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold uppercase text-muted">Estimated Arrival</div>
                  <div className="font-display text-2xl font-extrabold text-primary-dark">
                    {order.status === 'DELIVERED' ? 'Delivered' : `${delivery.estimatedMinutes} mins`}
                  </div>
                </div>
                <FiNavigation className="h-6 w-6 text-secondary" />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-muted">
                <span>Remaining distance: {delivery.remainingDistanceKm} km</span>
                <span className="inline-flex items-center gap-1">
                  <FiShield className="h-3.5 w-3.5 text-primary" /> Safe till{' '}
                  {new Date(delivery.safeDeadline).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {delivery.deliveryOtp && order.status !== 'DELIVERED' && (
                <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-center">
                  <div className="text-[10px] font-bold uppercase text-primary-dark">
                    Share Delivery OTP at Doorstep
                  </div>
                  <div className="font-display text-2xl font-extrabold tracking-widest text-primary-dark">
                    {delivery.deliveryOtp}
                  </div>
                </div>
              )}
            </div>
          )}

          {deliveryPartner ? (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-light text-primary-dark">
                  <LuBike className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-display text-sm font-bold text-ink">{deliveryPartner.name}</div>
                  <div className="text-xs text-muted">
                    {deliveryPartner.vehicleType} • {deliveryPartner.vehicleNumber}
                  </div>
                </div>
                <span className="ml-auto inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                  <FiStar className="h-3 w-3 fill-amber-400 text-amber-400" /> {deliveryPartner.rating}
                </span>
              </div>

              {conversationId && (
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-primary py-2 text-xs font-bold text-primary hover:bg-primary-light"
                >
                  <FiMessageCircle className="h-4 w-4" /> Message {deliveryPartner.name.split(' ')[0]}
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 text-xs text-muted shadow-sm">
              <FiClock className="mb-1 h-4 w-4 text-secondary" />
              Waiting for a nearby FeastSave delivery partner to accept this request.
            </div>
          )}

          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 text-xs shadow-sm">
            <h3 className="mb-2 font-display text-sm font-bold text-ink">Order Summary</h3>
            {order.items.map((it) => (
              <div key={it.itemId} className="flex justify-between py-1">
                <span>
                  {it.quantity}x {it.title}
                </span>
                <span className="font-semibold">₹{it.unitLockedPrice * it.quantity}</span>
              </div>
            ))}
            <div className="mt-2 flex justify-between border-t border-[#E5E7EB] pt-2 font-bold">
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
