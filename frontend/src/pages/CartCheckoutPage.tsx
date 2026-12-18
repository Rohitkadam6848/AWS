import React, { useEffect, useState } from 'react';
import { CheckCircle, Minus, Plus, ShieldAlert, Store, Trash2, Truck } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { clearCart, RootState, updateQuantity } from '../store/store';
import { Order } from '../types/api';

interface QuoteBreakdown {
  subtotalOriginal: number;
  subtotalLocked: number;
  discountSavings: number;
  couponDiscount: number;
  deliveryFee: number;
  packagingFee: number;
  taxAmount: number;
  totalAmount: number;
  distanceKm: number;
  estimatedDeliveryMinutes: number;
}

export const CartCheckoutPage: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, token } = useSelector((s: RootState) => s.auth);
  const cart = useSelector((s: RootState) => s.cart);

  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'TAKEAWAY'>('TAKEAWAY');
  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY_TEST' | 'UPI' | 'PAY_AT_PICKUP' | 'COD'>('RAZORPAY_TEST');
  const [couponCode, setCouponCode] = useState('');
  const [quote, setQuote] = useState<QuoteBreakdown | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const defaultAddr = user?.addresses?.[0] || {
    area: 'Koregaon Park',
    city: 'Pune',
    addressLine: 'Lane 7, Koregaon Park, Pune',
    lat: 18.5362,
    lng: 73.894,
  };

  useEffect(() => {
    if (!token || !cart.sellerId || !cart.orderType || cart.items.length === 0) {
      setQuote(null);
      return;
    }
    setQuoteError(null);
    apiRequest<{ quote: QuoteBreakdown }>('/orders/quote', {
      method: 'POST',
      token,
      body: JSON.stringify({
        sellerId: cart.sellerId,
        orderType: cart.orderType,
        fulfillmentType,
        items: cart.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
        deliveryAddress: fulfillmentType === 'DELIVERY' ? defaultAddr : undefined,
        couponCode: couponCode.trim() || undefined,
      }),
    })
      .then((res) => setQuote(res.quote))
      .catch((err) => {
        setQuote(null);
        setQuoteError(err.message);
      });
  }, [token, cart.sellerId, cart.orderType, cart.items, fulfillmentType, couponCode]);

  const handleCheckout = async () => {
    if (!token) {
      navigate('/login');
      return;
    }
    if (!cart.sellerId || !cart.orderType || cart.items.length === 0) return;

    setSubmitting(true);
    setQuoteError(null);
    try {
      const idempotencyKey = `web_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await apiRequest<{ order: Order }>('/orders', {
        method: 'POST',
        token,
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          sellerId: cart.sellerId,
          orderType: cart.orderType,
          fulfillmentType,
          items: cart.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
          deliveryAddress: fulfillmentType === 'DELIVERY' ? defaultAddr : undefined,
          couponCode: couponCode.trim() || undefined,
          paymentMethod,
          idempotencyKey,
        }),
      });

      if (paymentMethod === 'RAZORPAY_TEST' || paymentMethod === 'UPI') {
        await apiRequest('/payments/confirm-simulated', {
          method: 'POST',
          token,
          body: JSON.stringify({ orderId: res.order.id }),
        });
      }

      dispatch(clearCart());
      navigate('/orders');
    } catch (err: unknown) {
      setQuoteError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">Your FeastSave Cart is Empty</h1>
        <p className="mt-2 text-sm text-ink/65">
          Discover surplus dishes, surprise boxes, or regular restaurant meals in Pune.
        </p>
        <Link
          to="/marketplace"
          className="mt-5 inline-block rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white"
        >
          Browse Surplus Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Cart & Checkout</h1>
          <p className="text-sm text-ink/65">
            Seller: <strong>{cart.sellerName}</strong> ({cart.orderType})
          </p>
        </div>
        <button
          type="button"
          onClick={() => dispatch(clearCart())}
          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear Cart
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="space-y-3 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
            {cart.items.map((item) => (
              <div
                key={item.itemId}
                className="flex items-center justify-between gap-4 border-b border-emerald-950/10 pb-3 last:border-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-14 w-14 rounded-xl object-cover"
                  />
                  <div>
                    <div className="font-semibold text-ink">{item.title}</div>
                    <div className="text-xs text-ink/60">
                      ₹{item.unitPrice} each{' '}
                      {item.unitOriginalPrice > item.unitPrice && (
                        <span className="line-through">₹{item.unitOriginalPrice}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      dispatch(updateQuantity({ itemId: item.itemId, quantity: item.quantity - 1 }))
                    }
                    className="rounded-lg border p-1.5 hover:bg-canvas"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch(updateQuantity({ itemId: item.itemId, quantity: item.quantity + 1 }))
                    }
                    className="rounded-lg border p-1.5 hover:bg-canvas"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Fulfillment & Payment */}
          <div className="space-y-4 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold">Fulfillment & Payment</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFulfillmentType('TAKEAWAY')}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left text-sm font-semibold ${
                  fulfillmentType === 'TAKEAWAY'
                    ? 'border-primary bg-primary-light text-primary-dark'
                    : 'border-emerald-950/15'
                }`}
              >
                <Store className="h-4 w-4" /> Takeaway (QR/OTP)
              </button>
              <button
                type="button"
                onClick={() => setFulfillmentType('DELIVERY')}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left text-sm font-semibold ${
                  fulfillmentType === 'DELIVERY'
                    ? 'border-primary bg-primary-light text-primary-dark'
                    : 'border-emerald-950/15'
                }`}
              >
                <Truck className="h-4 w-4" /> Home Delivery
              </button>
            </div>

            {fulfillmentType === 'DELIVERY' && (
              <div className="rounded-xl bg-canvas p-3 text-xs text-ink/80">
                <strong>Delivery Address:</strong> {defaultAddr.addressLine} ({defaultAddr.area})
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ['RAZORPAY_TEST', 'Razorpay (Sim)'],
                  ['UPI', 'UPI (Sim)'],
                  ['PAY_AT_PICKUP', 'Pay at Pickup'],
                  ['COD', 'Cash on Delivery'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setPaymentMethod(val)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    paymentMethod === val
                      ? 'border-secondary bg-orange-50 text-secondary'
                      : 'border-emerald-950/15 text-ink/75'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Coupon code (try WINTERSAVE20)"
                className="flex-1 rounded-xl border border-emerald-950/15 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Price Summary */}
        <div className="h-fit space-y-4 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold">Authoritative Price Breakdown</h2>

          {!token && (
            <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
              Please <Link to="/login" className="font-bold underline">sign in</Link> to validate live
              inventory, delivery feasibility, and place order.
            </div>
          )}

          {quoteError && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{quoteError}</span>
            </div>
          )}

          {quote && (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink/70">Locked Subtotal</span>
                <span className="font-semibold">₹{quote.subtotalLocked}</span>
              </div>
              {quote.discountSavings > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Surplus Rescue Savings</span>
                  <span>-₹{quote.discountSavings}</span>
                </div>
              )}
              {quote.couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon Discount</span>
                  <span>-₹{quote.couponDiscount}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-ink/70">Delivery Fee</span>
                <span>₹{quote.deliveryFee}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink/70">Eco Packaging & GST (5%)</span>
                <span>₹{quote.packagingFee + quote.taxAmount}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-display text-lg font-extrabold">
                <span>Total Payable</span>
                <span className="text-primary-dark">₹{quote.totalAmount}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={submitting || (!!token && !!quoteError)}
            onClick={handleCheckout}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white shadow hover:bg-primary-dark disabled:opacity-50"
          >
            <CheckCircle className="h-4 w-4" />
            {submitting ? 'Reserving Atomically...' : token ? 'Confirm & Lock Order' : 'Sign In to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
};
