import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Headphones,
  Navigation,
  XCircle,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmationModal, EmptyState, LoadingSkeleton } from '../components/ui';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { Order } from '../types/api';

export const OrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const { token } = useSelector((s: RootState) => s.auth);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);

  const loadOrders = () => {
    if (!token) return;
    setLoading(true);
    apiRequest<{ orders: Order[] }>('/orders', { token })
      .then((res) => setOrders(res.orders))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
  }, [token]);

  const confirmCancel = async () => {
    if (!token || !cancelOrderId) return;
    try {
      await apiRequest(`/orders/${cancelOrderId}/cancel`, {
        method: 'POST',
        token,
        body: JSON.stringify({ reason: 'Customer cancelled from Orders page' }),
      });
      setMsg('Order cancelled and eligible inventory released.');
      loadOrders();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Unable to cancel order');
    } finally {
      setCancelOrderId(null);
    }
  };

  const handleReportSafety = async (listingId: string, orderId: string) => {
    if (!token) return;
    await apiRequest('/safety/complaints', {
      method: 'POST',
      token,
      body: JSON.stringify({
        orderId,
        listingId,
        severity: 'MEDIUM',
        description: 'Packaging seal or temperature check requested by customer',
      }),
    });
    setMsg('Food safety report submitted to FeastSave Admin team.');
  };

  if (!token) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <EmptyState
          title="Sign in to view your orders"
          actionLabel="Go to Sign In"
          onAction={() => navigate('/login')}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1C1C1C]">
            My Orders &amp; Live Tracking
          </h1>
          <p className="text-sm text-[#696969]">
            Track doorstep deliveries, access single-use takeaway QR codes, or request help
          </p>
        </div>
        <Link
          to="/support"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] bg-white px-4 py-2 text-xs font-bold text-[#1C1C1C] hover:border-[#E23744] hover:text-[#E23744]"
        >
          <Headphones className="h-4 w-4 text-[#E23744]" /> Help &amp; Support Tickets
        </Link>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] p-3 text-xs font-semibold text-[#24963F]">
          {msg}
        </div>
      )}

      <ConfirmationModal
        open={Boolean(cancelOrderId)}
        title="Cancel this order?"
        description="Eligible surplus inventory will be released back to the marketplace immediately."
        confirmLabel="Yes, Cancel Order"
        variant="danger"
        onConfirm={confirmCancel}
        onCancel={() => setCancelOrderId(null)}
      />

      {loading ? (
        <LoadingSkeleton count={3} variant="list" />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Rescue a meal or order freshly prepared dishes from top Pune kitchens."
          actionLabel="Explore Marketplace"
          onAction={() => navigate('/marketplace')}
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const done = order.status === 'DELIVERED' || order.status === 'COLLECTED';
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0F0] pb-3">
                  <div>
                    <span className="text-xs font-bold text-[#E23744]">{order.id}</span>
                    <h2 className="font-display text-lg font-bold text-[#1C1C1C]">
                      {order.sellerName}
                    </h2>
                    <p className="text-xs text-[#696969]">
                      {order.fulfillmentType} • {order.orderType} •{' '}
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                        done
                          ? 'bg-[#EAF7EE] text-[#24963F]'
                          : order.status === 'CANCELLED'
                            ? 'bg-[#FEF2F2] text-[#DC2626]'
                            : 'bg-[#FFF0F1] text-[#E23744]'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      {order.status}
                    </span>
                    <div className="mt-1 font-display text-lg font-extrabold text-[#1C1C1C]">
                      ₹{order.totalAmount}
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid gap-4 md:grid-cols-3">
                  <div className="space-y-1.5 text-xs md:col-span-2">
                    {order.items.map((it) => (
                      <div key={it.itemId} className="flex justify-between text-[#1C1C1C]">
                        <span>
                          {it.quantity}x {it.title}
                        </span>
                        <span className="font-semibold">₹{it.unitLockedPrice * it.quantity}</span>
                      </div>
                    ))}
                    <div className="pt-1 text-[11px] text-[#696969]">
                      Payment: {order.paymentMethod} ({order.paymentStatus})
                      {order.discountSavings > 0 && (
                        <span className="ml-2 font-semibold text-[#24963F]">
                          • Saved ₹{order.discountSavings}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-3">
                      {order.fulfillmentType === 'DELIVERY' && (
                        <Link
                          to={`/orders/${order.id}/track`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E23744] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#CB202D]"
                        >
                          <Navigation className="h-3.5 w-3.5" /> Live Track &amp; Chat
                        </Link>
                      )}
                      <Link
                        to="/support"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs font-semibold text-[#1C1C1C] hover:border-[#E23744]"
                      >
                        <Headphones className="h-3.5 w-3.5 text-[#E23744]" /> Need Help
                      </Link>
                      {['PENDING_PAYMENT', 'CONFIRMED', 'ACCEPTED'].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() => setCancelOrderId(order.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#DC2626]/30 px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel &amp; Release Stock
                        </button>
                      )}
                      {order.orderType !== 'REGULAR' && order.items[0] && (
                        <button
                          type="button"
                          onClick={() => handleReportSafety(order.items[0].itemId, order.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#F5A623]/40 px-3 py-2 text-xs font-semibold text-[#F5A623] hover:bg-[#FEF6E7]"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" /> Report Safety Issue
                        </button>
                      )}
                    </div>
                  </div>

                  {order.fulfillmentType === 'TAKEAWAY' && order.pickupTokenCode && (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-[#E8E8E8] bg-[#F8F8F8] p-3 text-center">
                      <QRCodeSVG
                        value={JSON.stringify({
                          token: order.pickupTokenCode,
                          orderId: order.id,
                          otp: order.pickupOtp,
                        })}
                        size={92}
                      />
                      <div className="mt-2 text-xs font-bold text-[#1C1C1C]">
                        OTP: {order.pickupOtp}
                      </div>
                      <div className="text-[10px] text-[#696969]">{order.pickupTokenCode}</div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
