import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiClock,
  FiHeadphones,
  FiNavigation,
  FiXCircle,
} from 'react-icons/fi';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { RootState } from '../store/store';
import { Order } from '../types/api';

export const OrdersPage: React.FC = () => {
  const { token } = useSelector((s: RootState) => s.auth);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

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

  const handleCancel = async (orderId: string) => {
    if (!token) return;
    try {
      await apiRequest(`/orders/${orderId}/cancel`, {
        method: 'POST',
        token,
        body: JSON.stringify({ reason: 'Customer cancelled from Orders page' }),
      });
      setMsg('Order cancelled and eligible inventory released.');
      loadOrders();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Unable to cancel order');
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
    return <div className="p-8 text-center text-sm">Please sign in to view your orders.</div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold text-ink">
          My Orders & Live Tracking
        </h1>
        <Link
          to="/support"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-bold text-ink hover:border-primary"
        >
          <FiHeadphones className="h-4 w-4 text-primary" /> Help & Support Tickets
        </Link>
      </div>

      {msg && (
        <div className="rounded-xl bg-primary-light p-3 text-xs font-semibold text-primary-dark">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-muted">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center text-sm text-muted">
          No orders yet.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                <div>
                  <span className="text-xs font-bold text-primary">{order.id}</span>
                  <h2 className="font-display text-lg font-bold">{order.sellerName}</h2>
                  <p className="text-xs text-muted">
                    {order.fulfillmentType} • {order.orderType} •{' '}
                    {new Date(order.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                    {order.status === 'DELIVERED' || order.status === 'COLLECTED' ? (
                      <FiCheckCircle className="h-3.5 w-3.5" />
                    ) : (
                      <FiClock className="h-3.5 w-3.5" />
                    )}
                    {order.status}
                  </span>
                  <div className="mt-1 font-display text-lg font-extrabold">₹{order.totalAmount}</div>
                </div>
              </div>

              <div className="mt-3 grid gap-4 md:grid-cols-3">
                <div className="space-y-1 text-xs md:col-span-2">
                  {order.items.map((it) => (
                    <div key={it.itemId} className="flex justify-between">
                      <span>
                        {it.quantity}x {it.title}
                      </span>
                      <span className="font-semibold">₹{it.unitLockedPrice * it.quantity}</span>
                    </div>
                  ))}
                  <div className="pt-2 text-[11px] text-muted">
                    Payment: {order.paymentMethod} ({order.paymentStatus})
                  </div>
                  <div className="flex flex-wrap gap-2 pt-3">
                    {order.fulfillmentType === 'DELIVERY' && (
                      <Link
                        to={`/orders/${order.id}/track`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-primary-dark"
                      >
                        <FiNavigation className="h-3.5 w-3.5" /> Live Track & Chat
                      </Link>
                    )}
                    <Link
                      to="/support"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs font-semibold text-ink hover:border-primary"
                    >
                      <FiHeadphones className="h-3.5 w-3.5 text-secondary" /> Need Help
                    </Link>
                    {['PENDING_PAYMENT', 'CONFIRMED', 'ACCEPTED'].includes(order.status) && (
                      <button
                        type="button"
                        onClick={() => handleCancel(order.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <FiXCircle className="h-3.5 w-3.5" /> Cancel & Release Stock
                      </button>
                    )}
                    {order.orderType !== 'REGULAR' && order.items[0] && (
                      <button
                        type="button"
                        onClick={() => handleReportSafety(order.items[0].itemId, order.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                      >
                        <FiAlertTriangle className="h-3.5 w-3.5" /> Report Safety Issue
                      </button>
                    )}
                  </div>
                </div>

                {order.fulfillmentType === 'TAKEAWAY' && order.pickupTokenCode && (
                  <div className="flex flex-col items-center justify-center rounded-xl bg-canvas p-3 text-center">
                    <QRCodeSVG
                      value={JSON.stringify({
                        token: order.pickupTokenCode,
                        orderId: order.id,
                        otp: order.pickupOtp,
                      })}
                      size={92}
                    />
                    <div className="mt-2 text-xs font-bold text-primary-dark">
                      OTP: {order.pickupOtp}
                    </div>
                    <div className="text-[10px] text-muted">{order.pickupTokenCode}</div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
