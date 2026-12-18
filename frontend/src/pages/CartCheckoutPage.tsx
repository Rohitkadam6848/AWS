import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmationModal, EmptyState } from '../components/ui';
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
  const [paymentMethod, setPaymentMethod] = useState<
    'RAZORPAY_TEST' | 'UPI' | 'PAY_AT_PICKUP' | 'COD'
  >('RAZORPAY_TEST');
  const [couponCode, setCouponCode] = useState('');
  const [quote, setQuote] = useState<QuoteBreakdown | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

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
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          title="Your FeastSave Cart is Empty"
          description="Discover surplus meals, surprise boxes, or freshly prepared restaurant dishes in Pune."
          actionLabel="Explore Food Near You"
          onAction={() => navigate('/marketplace')}
        />
      </div>
    );
  }

  const localSavings = cart.items.reduce(
    (sum, item) => sum + Math.max(0, item.unitOriginalPrice - item.unitPrice) * item.quantity,
    0
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1C1C1C]">Cart &amp; Checkout</h1>
          <p className="text-sm text-[#696969]">
            Ordering from <strong className="text-[#1C1C1C]">{cart.sellerName}</strong> •{' '}
            {cart.orderType}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8E8E8] px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear Cart
        </button>
      </div>

      <ConfirmationModal
        open={confirmClearOpen}
        title="Clear your cart?"
        description="This will remove all selected dishes from your current order."
        confirmLabel="Clear Cart"
        variant="danger"
        onConfirm={() => {
          dispatch(clearCart());
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Items */}
          <div className="space-y-3 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            {cart.items.map((item) => (
              <div
                key={item.itemId}
                className="flex items-center justify-between gap-4 border-b border-[#F0F0F0] pb-3 last:border-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-14 w-14 rounded-xl object-cover bg-[#F8F8F8]"
                  />
                  <div>
                    <div className="font-semibold text-[#1C1C1C]">{item.title}</div>
                    <div className="text-xs text-[#696969]">
                      ₹{item.unitPrice} each{' '}
                      {item.unitOriginalPrice > item.unitPrice && (
                        <span className="line-through">₹{item.unitOriginalPrice}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#E23744]/30 bg-[#FFF0F1] px-2 py-1">
                  <button
                    type="button"
                    aria-label="Decrease item quantity"
                    onClick={() =>
                      dispatch(updateQuantity({ itemId: item.itemId, quantity: item.quantity - 1 }))
                    }
                    className="rounded-lg p-1 text-[#E23744] hover:bg-white"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold text-[#E23744]">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase item quantity"
                    disabled={item.quantity >= item.maxQuantity}
                    onClick={() =>
                      dispatch(updateQuantity({ itemId: item.itemId, quantity: item.quantity + 1 }))
                    }
                    className="rounded-lg p-1 text-[#E23744] hover:bg-white disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Fulfillment & Address */}
          <div className="space-y-4 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
            <h2 className="font-display text-lg font-bold text-[#1C1C1C]">
              Fulfillment &amp; Delivery Details
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFulfillmentType('DELIVERY')}
                className={`flex items-center gap-2 rounded-xl border p-3.5 text-left text-sm font-semibold transition ${
                  fulfillmentType === 'DELIVERY'
                    ? 'border-[#E23744] bg-[#FFF0F1] text-[#E23744]'
                    : 'border-[#E8E8E8] text-[#1C1C1C] hover:bg-[#F8F8F8]'
                }`}
              >
                <Truck className="h-4 w-4" /> Home Delivery
              </button>
              <button
                type="button"
                onClick={() => setFulfillmentType('TAKEAWAY')}
                className={`flex items-center gap-2 rounded-xl border p-3.5 text-left text-sm font-semibold transition ${
                  fulfillmentType === 'TAKEAWAY'
                    ? 'border-[#E23744] bg-[#FFF0F1] text-[#E23744]'
                    : 'border-[#E8E8E8] text-[#1C1C1C] hover:bg-[#F8F8F8]'
                }`}
              >
                <Store className="h-4 w-4" /> Takeaway (QR/OTP)
              </button>
            </div>

            {fulfillmentType === 'DELIVERY' ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#1C1C1C]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#E23744]" /> Select Saved Address
                  </span>
                  <Link to="/profile" className="text-[#E23744] hover:underline">
                    + Manage Addresses
                  </Link>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {savedAddresses.map((addr, idx) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressIdx(idx)}
                      className={`rounded-xl border p-3 text-left text-xs transition ${
                        selectedAddressIdx === idx
                          ? 'border-[#E23744] bg-[#FFF0F1]/50'
                          : 'border-[#E8E8E8] bg-[#F8F8F8]'
                      }`}
                    >
                      <div className="font-bold text-[#1C1C1C]">{addr.label}</div>
                      <div className="text-[#696969]">{addr.addressLine}</div>
                    </button>
                  ))}
                </div>
                <input
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Delivery instructions (e.g. Ring bell, leave at reception)..."
                  className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs focus:border-[#E23744] focus:outline-none"
                />
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-[#F8F8F8] p-3.5 text-xs">
                <span className="font-semibold text-[#1C1C1C]">Preferred Pickup Slot</span>
                <select
                  value={pickupSlot}
                  onChange={(e) => setPickupSlot(e.target.value)}
                  className="rounded-lg border border-[#E8E8E8] bg-white px-2.5 py-1.5 text-xs"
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
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    paymentMethod === val
                      ? 'border-[#E23744] bg-[#FFF0F1] text-[#E23744]'
                      : 'border-[#E8E8E8] text-[#696969] hover:border-[#1C1C1C]'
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
                className="w-full rounded-xl border border-[#E8E8E8] px-3 py-2 text-xs focus:border-[#E23744] focus:outline-none"
              />
              <div className="flex flex-wrap gap-2 text-[11px]">
                {['WINTERSAVE20', 'PUNERESCUE50'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCouponCode(c)}
                    className="rounded-lg border border-dashed border-[#24963F] bg-[#EAF7EE] px-2.5 py-1 font-bold text-[#24963F]"
                  >
                    Tap to apply: {c}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Price Summary */}
        <div className="h-fit space-y-4 rounded-2xl border border-[#E8E8E8] bg-white p-5 shadow-card">
          <h2 className="font-display text-lg font-bold text-[#1C1C1C]">Bill Summary</h2>

          {(quote?.discountSavings || localSavings) > 0 && (
            <div className="rounded-xl border border-[#24963F]/25 bg-[#EAF7EE] px-3.5 py-2.5 text-xs font-bold text-[#24963F]">
              You save ₹{quote?.discountSavings ?? localSavings} on this order!
            </div>
          )}

          {!token && (
            <div className="rounded-xl bg-[#FEF6E7] p-3 text-xs text-[#1C1C1C]">
              Please{' '}
              <Link to="/login" className="font-bold text-[#E23744] underline">
                sign in
              </Link>{' '}
              to validate live inventory, delivery feasibility, and place your order.
            </div>
          )}

          {quoteError && (
            <div className="flex items-start gap-2 rounded-xl bg-[#FEF2F2] p-3 text-xs text-[#DC2626]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{quoteError}</span>
            </div>
          )}

          {quote && (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#696969]">Item Subtotal</span>
                <span className="font-semibold text-[#1C1C1C]">₹{quote.subtotalLocked}</span>
              </div>
              {quote.discountSavings > 0 && (
                <div className="flex justify-between font-semibold text-[#24963F]">
                  <span>Surplus Rescue Savings</span>
                  <span>-₹{quote.discountSavings}</span>
                </div>
              )}
              {quote.couponDiscount > 0 && (
                <div className="flex justify-between font-semibold text-[#24963F]">
                  <span>Coupon Discount</span>
                  <span>-₹{quote.couponDiscount}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#696969]">Delivery Fee ({quote.distanceKm} km)</span>
                <span className="text-[#1C1C1C]">₹{quote.deliveryFee}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#696969]">Packaging &amp; GST (5%)</span>
                <span className="text-[#1C1C1C]">₹{quote.packagingFee + quote.taxAmount}</span>
              </div>
              <div className="flex justify-between border-t border-[#E8E8E8] pt-3 font-display text-lg font-extrabold">
                <span>Total Payable</span>
                <span className="text-[#1C1C1C]">₹{quote.totalAmount}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={submitting || (!!token && !!quoteError)}
            onClick={handleCheckout}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E23744] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#CB202D] disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting
              ? 'Reserving Atomically...'
              : token
                ? 'Place Order'
                : 'Sign In to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
};
