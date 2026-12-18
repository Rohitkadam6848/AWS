import React, { useEffect, useState } from 'react';
import {
  FiAlertCircle,
  FiCheckCircle,
  FiMapPin,
  FiMinus,
  FiPlus,
  FiTrash2,
  FiTruck,
} from 'react-icons/fi';
import { LuStore } from 'react-icons/lu';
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

  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'TAKEAWAY'>('DELIVERY');
  const [selectedAddressIdx, setSelectedAddressIdx] = useState(0);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [pickupSlot, setPickupSlot] = useState('Next 30 minutes');
  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY_TEST' | 'UPI' | 'PAY_AT_PICKUP' | 'COD'>('RAZORPAY_TEST');
  const [couponCode, setCouponCode] = useState('');
  const [quote, setQuote] = useState<QuoteBreakdown | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const savedAddresses = user?.addresses?.length
    ? user.addresses
    : [
        {
          id: 'default_kp',
          label: 'Koregaon Park (Default)',
          area: 'Koregaon Park',
          city: 'Pune',
          addressLine: 'Lane 7, Koregaon Park, Pune',
          pincode: '411001',
          lat: 18.5362,
          lng: 73.894,
          isDefault: true,
        },
      ];

  const chosenAddr = savedAddresses[selectedAddressIdx] || savedAddresses[0];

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
        deliveryAddress: fulfillmentType === 'DELIVERY' ? chosenAddr : undefined,
        couponCode: couponCode.trim() || undefined,
      }),
    })
      .then((res) => setQuote(res.quote))
      .catch((err) => {
        setQuote(null);
        setQuoteError(err.message);
      });
  }, [token, cart.sellerId, cart.orderType, cart.items, fulfillmentType, couponCode, selectedAddressIdx]);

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
          deliveryAddress: fulfillmentType === 'DELIVERY' ? chosenAddr : undefined,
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
      if (fulfillmentType === 'DELIVERY') {
        navigate(`/orders/${res.order.id}/track`);
      } else {
        navigate('/orders');
      }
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
        <p className="mt-2 text-sm text-muted">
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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Cart & Checkout</h1>
          <p className="text-sm text-muted">
            Seller: <strong>{cart.sellerName}</strong> ({cart.orderType})
          </p>
        </div>
        <button
          type="button"
          onClick={() => dispatch(clearCart())}
          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
        >
          <FiTrash2 className="h-3.5 w-3.5" /> Clear Cart
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Items */}
          <div className="space-y-3 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            {cart.items.map((item) => (
              <div
                key={item.itemId}
                className="flex items-center justify-between gap-4 border-b border-[#E5E7EB] pb-3 last:border-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-14 w-14 rounded-xl object-cover"
                  />
                  <div>
                    <div className="font-semibold text-ink">{item.title}</div>
                    <div className="text-xs text-muted">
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
                    className="rounded-lg border border-[#E5E7EB] p-1.5 hover:bg-canvas"
                  >
                    <FiMinus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch(updateQuantity({ itemId: item.itemId, quantity: item.quantity + 1 }))
                    }
                    className="rounded-lg border border-[#E5E7EB] p-1.5 hover:bg-canvas"
                  >
                    <FiPlus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Fulfillment & Address */}
          <div className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold">Fulfillment & Delivery Details</h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFulfillmentType('DELIVERY')}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left text-sm font-semibold ${
                  fulfillmentType === 'DELIVERY'
                    ? 'border-primary bg-primary-light text-primary-dark'
                    : 'border-[#E5E7EB]'
                }`}
              >
                <FiTruck className="h-4 w-4" /> Home Delivery
              </button>
              <button
                type="button"
                onClick={() => setFulfillmentType('TAKEAWAY')}
                className={`flex items-center gap-2 rounded-xl border p-3 text-left text-sm font-semibold ${
                  fulfillmentType === 'TAKEAWAY'
                    ? 'border-primary bg-primary-light text-primary-dark'
                    : 'border-[#E5E7EB]'
                }`}
              >
                <LuStore className="h-4 w-4" /> Takeaway (QR/OTP)
              </button>
            </div>

            {fulfillmentType === 'DELIVERY' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-ink">
                  <span className="inline-flex items-center gap-1">
                    <FiMapPin className="h-3.5 w-3.5 text-secondary" /> Select Saved Address
                  </span>
                  <Link to="/profile" className="text-primary hover:underline">
                    + Manage Addresses
                  </Link>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {savedAddresses.map((addr, idx) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressIdx(idx)}
                      className={`rounded-xl border p-3 text-left text-xs ${
                        selectedAddressIdx === idx
                          ? 'border-primary bg-emerald-50/70'
                          : 'border-[#E5E7EB] bg-canvas'
                      }`}
                    >
                      <div className="font-bold text-ink">{addr.label}</div>
                      <div className="text-muted">{addr.addressLine}</div>
                    </button>
                  ))}
                </div>
                <input
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Delivery instructions (e.g. Ring bell, leave at gate)..."
                  className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
                />
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-canvas p-3 text-xs">
                <span className="font-semibold">Preferred Pickup Slot</span>
                <select
                  value={pickupSlot}
                  onChange={(e) => setPickupSlot(e.target.value)}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs"
                >
                  <option>Next 30 minutes</option>
                  <option>30–60 minutes</option>
                  <option>Before closing</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  ['RAZORPAY_TEST', 'Razorpay (Test)'],
                  ['UPI', 'UPI (Test)'],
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
                      : 'border-[#E5E7EB] text-ink/75'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Apply coupon code..."
                className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-xs"
              />
              <div className="flex flex-wrap gap-2 text-[11px]">
                {['WINTERSAVE20', 'PUNERESCUE50'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCouponCode(c)}
                    className="rounded-lg border border-dashed border-primary bg-emerald-50 px-2.5 py-1 font-bold text-primary-dark"
                  >
                    Tap to apply: {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Price Summary */}
        <div className="h-fit space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold">Price Breakdown</h2>

          {!token && (
            <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
              Please <Link to="/login" className="font-bold underline">sign in</Link> to validate live
              inventory, delivery feasibility, and place order.
            </div>
          )}

          {quoteError && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700">
              <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{quoteError}</span>
            </div>
          )}

          {quote && (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted">Item Subtotal</span>
                <span className="font-semibold">₹{quote.subtotalLocked}</span>
              </div>
              {quote.discountSavings > 0 && (
                <div className="flex justify-between font-semibold text-primary">
                  <span>Surplus Rescue Savings</span>
                  <span>-₹{quote.discountSavings}</span>
                </div>
              )}
              {quote.couponDiscount > 0 && (
                <div className="flex justify-between font-semibold text-primary">
                  <span>Coupon Discount</span>
                  <span>-₹{quote.couponDiscount}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted">Delivery Fee ({quote.distanceKm} km)</span>
                <span>₹{quote.deliveryFee}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Packaging & GST (5%)</span>
                <span>₹{quote.packagingFee + quote.taxAmount}</span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] pt-2 font-display text-lg font-extrabold">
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
            <FiCheckCircle className="h-4 w-4" />
            {submitting ? 'Reserving Atomically...' : token ? 'Place Order' : 'Sign In to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
};
