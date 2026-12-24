import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  Gift,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { PlacedOrder } from '../services/storefrontDb';
import {
  calculateCartTotals,
  CartItem,
  CheckoutFormData,
  CustomPromoCode,
  DeliverySpeed,
  evaluatePromoCode,
  EXPRESS_DISCOUNTED_FEE,
  EXPRESS_SHIPPING_FEE,
  formatCardNumber,
  formatExpiry,
  FREE_SHIPPING_THRESHOLD,
  generateOrderReceiptText,
  PROMO_CODES,
  validateCheckoutForm,
} from '../utils/cart';
import { SavedShippingInfo } from '../utils/storage';
import { ResilientImage } from './ResilientImage';

interface CheckoutPageProps {
  items: CartItem[];
  initialPromoCode?: string;
  giftMessage: string;
  onGiftMessageChange: (value: string) => void;
  customPromos?: CustomPromoCode[];
  savedShipping: SavedShippingInfo | null;
  addresses?: SavedShippingInfo[];
  user: User | null;
  razorpayConfigured: boolean;
  confirmedOrderOverride?: PlacedOrder | null;
  onClearConfirmedOverride?: () => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onBackToShop: () => void;
  onOpenBag: () => void;
  onViewOrders: () => void;
  onTrackOrder: (order: PlacedOrder) => void;
  onPlaceOrder: (formData: CheckoutFormData, promoCode: string) => Promise<PlacedOrder>;
  onStartRazorpayCheckout: (
    formData: CheckoutFormData,
    promoCode: string
  ) => Promise<PlacedOrder>;
}

function triggerReceiptDownload(order: PlacedOrder) {
  const text = generateOrderReceiptText(order);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `receipt-${order.orderNumber}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  items,
  initialPromoCode = '',
  giftMessage,
  onGiftMessageChange,
  customPromos = [],
  savedShipping,
  addresses = [],
  user,
  razorpayConfigured,
  confirmedOrderOverride = null,
  onClearConfirmedOverride,
  onOpenAuth,
  onBackToShop,
  onOpenBag,
  onViewOrders,
  onTrackOrder,
  onPlaceOrder,
  onStartRazorpayCheckout,
}) => {
  const { currency, formatPrice } = useCurrency();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<PlacedOrder | null>(confirmedOrderOverride);

  const [promoInput, setPromoInput] = useState(initialPromoCode);
  const [appliedPromo, setAppliedPromo] = useState(initialPromoCode);
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [deliverySpeed, setDeliverySpeed] = useState<DeliverySpeed>('standard');

  const [formData, setFormData] = useState<CheckoutFormData>({
    customerName: '',
    customerEmail: '',
    phone: '',
    shippingAddress: '',
    city: '',
    postalCode: '',
    deliverySpeed: 'standard',
    deliveryNotes: '',
    giftMessage,
    paymentMethod: razorpayConfigured ? 'razorpay' : 'card',
    cardholderName: '',
    cardNumber: '',
    cardExpiry: '',
    cardCvc: '',
    saveAddress: true,
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setFormData((prev) => (prev.giftMessage === giftMessage ? prev : { ...prev, giftMessage }));
  }, [giftMessage]);

  useEffect(() => {
    if (confirmedOrderOverride) {
      setConfirmedOrder(confirmedOrderOverride);
    }
  }, [confirmedOrderOverride]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [confirmedOrder]);

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      customerName: prev.customerName || savedShipping?.customerName || user?.displayName || '',
      customerEmail: prev.customerEmail || savedShipping?.customerEmail || user?.email || '',
      phone: prev.phone || savedShipping?.phone || '',
      shippingAddress: prev.shippingAddress || savedShipping?.shippingAddress || '',
      city: prev.city || savedShipping?.city || '',
      postalCode: prev.postalCode || savedShipping?.postalCode || '',
      cardholderName: prev.cardholderName || savedShipping?.customerName || user?.displayName || '',
    }));
  }, [user, savedShipping]);

  useEffect(() => {
    setFormData((prev) => ({ ...prev, deliverySpeed }));
  }, [deliverySpeed]);

  useEffect(() => {
    if (initialPromoCode) {
      const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
      const evaluation = evaluatePromoCode(initialPromoCode, subtotal, customPromos);
      if (!evaluation.error) {
        setAppliedPromo(evaluation.code);
        setPromoInput(evaluation.code);
        setPromoMessage(`${evaluation.code} applied — ${evaluation.label}.`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPromoCode]);

  const totals = calculateCartTotals(items, {
    promoCode: appliedPromo,
    deliverySpeed,
    customPromos,
  });

  const expressFeeDisplay =
    totals.subtotal >= FREE_SHIPPING_THRESHOLD ? EXPRESS_DISCOUNTED_FEE : EXPRESS_SHIPPING_FEE;

  const handleApplyPromo = () => {
    const trimmed = promoInput.trim();
    if (!trimmed) {
      setPromoError('Enter a promo code to apply.');
      setPromoMessage(null);
      return;
    }
    const evaluation = evaluatePromoCode(trimmed, totals.subtotal, customPromos);
    if (evaluation.error) {
      setPromoError(evaluation.error);
      setPromoMessage(null);
      return;
    }
    setAppliedPromo(evaluation.code);
    setPromoError(null);
    setPromoMessage(`${evaluation.code} applied — ${evaluation.label}.`);
  };

  const handleClearPromo = () => {
    setAppliedPromo('');
    setPromoInput('');
    setPromoMessage(null);
    setPromoError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateCheckoutForm(formData);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const payloadFormData: CheckoutFormData = { ...formData, giftMessage };
      if (formData.paymentMethod === 'razorpay') {
        if (!razorpayConfigured) {
          setSubmitError(
            'Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings -> Secrets, or choose Simulated Card or Cash on Delivery.'
          );
          return;
        }
        const placed = await onStartRazorpayCheckout(payloadFormData, appliedPromo);
        setConfirmedOrder(placed);
        onGiftMessageChange('');
        setFormData((prev) => ({
          ...prev,
          deliveryNotes: '',
          giftMessage: '',
        }));
        return;
      }
      const placed = await onPlaceOrder(payloadFormData, appliedPromo);
      setConfirmedOrder(placed);
      onGiftMessageChange('');
      setFormData((prev) => ({
        ...prev,
        cardNumber: '',
        cardExpiry: '',
        cardCvc: '',
        deliveryNotes: '',
        giftMessage: '',
      }));
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to place your order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Confirmation Page View
  if (confirmedOrder) {
    const confirmedItems = confirmedOrder.items ?? [];
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        <div className="bg-white border border-[#E6E2D8] rounded-2xl p-6 sm:p-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E6E2D8] pb-6">
            <div>
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="font-mono-tabular text-xs uppercase tracking-wider text-[#B45309] mb-1">
                Order #{confirmedOrder.orderNumber} Confirmed
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#141413]">
                Thank you, {confirmedOrder.customerName.split(' ')[0]}
              </h1>
              <p className="text-sm text-[#57534E] mt-2 leading-relaxed">
                Your order for {confirmedOrder.itemCount} item
                {confirmedOrder.itemCount === 1 ? '' : 's'} is confirmed and recorded in your
                order history.
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-xs text-[#57534E] uppercase tracking-wider">Total Paid</p>
              <p className="font-mono-tabular text-2xl font-semibold text-[#141413] mt-0.5">
                {formatPrice(confirmedOrder.total)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#57534E] font-semibold mb-1.5">
                Shipping Destination
              </p>
              <p className="text-[#141413] font-medium">{confirmedOrder.customerName}</p>
              <p className="text-[#57534E]">{confirmedOrder.shippingAddress}</p>
              <p className="text-[#57534E]">
                {confirmedOrder.city} {confirmedOrder.postalCode}
              </p>
              {confirmedOrder.phone && <p className="text-[#57534E] mt-1">{confirmedOrder.phone}</p>}
              {confirmedOrder.deliveryNotes && (
                <p className="text-xs text-[#57534E] mt-2">
                  Note: {confirmedOrder.deliveryNotes}
                </p>
              )}
              {confirmedOrder.giftMessage && (
                <div className="mt-3 p-3 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg">
                  <p className="text-[11px] uppercase tracking-wider text-[#B45309] font-semibold inline-flex items-center gap-1.5 mb-1">
                    <Gift className="w-3 h-3" aria-hidden="true" />
                    <span>Gift Note Included</span>
                  </p>
                  <p className="text-xs text-[#141413] italic">
                    &ldquo;{confirmedOrder.giftMessage}&rdquo;
                  </p>
                </div>
              )}
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-[#57534E] font-semibold mb-1.5">
                Delivery & Payment
              </p>
              <p className="text-[#141413]">
                {confirmedOrder.deliverySpeed === 'express'
                  ? 'Express Delivery (1–2 business days)'
                  : 'Standard Delivery (4–6 business days)'}
              </p>
              <p className="text-[#57534E] mt-1">
                {confirmedOrder.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : confirmedOrder.paymentMethod === 'razorpay'
                    ? confirmedOrder.paymentStatus === 'paid'
                      ? `Paid securely via Razorpay${confirmedOrder.razorpayPaymentId ? ` (${confirmedOrder.razorpayPaymentId})` : ''}`
                      : 'Razorpay Checkout'
                    : confirmedOrder.paymentMethod === 'stripe'
                      ? confirmedOrder.paymentStatus === 'paid'
                        ? 'Paid securely via Stripe'
                        : 'Stripe Checkout'
                      : `Card${confirmedOrder.cardLast4 ? ` ending in ${confirmedOrder.cardLast4}` : ''}`}
              </p>
              <p className="text-[#57534E] mt-1">{confirmedOrder.customerEmail}</p>
            </div>
          </div>

          {confirmedItems.length > 0 && (
            <div className="border-t border-[#E6E2D8] pt-6">
              <p className="text-xs uppercase tracking-wider text-[#57534E] font-semibold mb-3">
                Items in this order
              </p>
              <ul className="divide-y divide-[#E6E2D8]">
                {confirmedItems.map((item) => (
                  <li
                    key={`${item.productId}::${item.variantLabel || 'default'}`}
                    className="py-3 flex items-center gap-4"
                  >
                    <div className="w-14 h-14 rounded-lg border border-[#E6E2D8] bg-[#F2EFE9] overflow-hidden shrink-0">
                      <ResilientImage src={item.image} alt={item.title} fit="contain" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#141413] truncate">{item.title}</p>
                      {item.variantLabel && (
                        <p className="text-xs text-[#B45309] font-medium truncate">
                          {item.variantLabel}
                        </p>
                      )}
                      <p className="text-xs text-[#57534E] font-mono-tabular">
                        Qty {item.quantity} · {formatPrice(item.price)}
                      </p>
                    </div>
                    <p className="font-mono-tabular text-sm font-semibold text-[#141413]">
                      {formatPrice(item.price * item.quantity)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="bg-[#FAF9F6] border border-[#E6E2D8] rounded-xl p-5 space-y-2 text-sm">
            <div className="flex justify-between text-[#57534E]">
              <span>Subtotal</span>
              <span className="font-mono-tabular text-[#141413]">
                {formatPrice(confirmedOrder.subtotal)}
              </span>
            </div>
            {confirmedOrder.discount && confirmedOrder.discount > 0 ? (
              <div className="flex justify-between text-emerald-700">
                <span>Promo ({confirmedOrder.promoCode})</span>
                <span className="font-mono-tabular">
                  -{formatPrice(confirmedOrder.discount)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between text-[#57534E]">
              <span>Shipping</span>
              <span className="font-mono-tabular text-[#141413]">
                {confirmedOrder.shippingFee === 0
                  ? 'Free'
                  : formatPrice(confirmedOrder.shippingFee)}
              </span>
            </div>
            {typeof confirmedOrder.tax === 'number' && confirmedOrder.tax > 0 && (
              <div className="flex justify-between text-[#57534E]">
                <span>Estimated Tax</span>
                <span className="font-mono-tabular text-[#141413]">
                  {formatPrice(confirmedOrder.tax)}
                </span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-[#141413] pt-2 border-t border-[#E6E2D8]">
              <span>Order Total</span>
              <span className="font-mono-tabular">{formatPrice(confirmedOrder.total)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onTrackOrder(confirmedOrder)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] cursor-pointer"
            >
              <Truck className="w-4 h-4" aria-hidden="true" />
              <span>Track Order</span>
            </button>
            <button
              type="button"
              onClick={() => triggerReceiptDownload(confirmedOrder)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Receipt (.txt)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClearConfirmedOverride?.();
                onViewOrders();
              }}
              className="px-5 py-2.5 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] cursor-pointer"
            >
              View Order History
            </button>
            <button
              type="button"
              onClick={() => {
                onClearConfirmedOverride?.();
                onBackToShop();
              }}
              className="px-6 py-2.5 bg-white border border-[#E6E2D8] text-[#141413] text-sm font-medium rounded-lg hover:bg-[#F2EFE9] cursor-pointer sm:ml-auto"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Empty Bag Guard
  if (items.length === 0) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <div className="bg-white border border-[#E6E2D8] rounded-2xl p-10">
          <div className="w-12 h-12 rounded-full bg-[#F2EFE9] border border-[#E6E2D8] flex items-center justify-center text-[#57534E] mx-auto mb-4">
            <ShoppingBag className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-medium text-[#141413] mb-2">
            Your bag is empty
          </h1>
          <p className="text-sm text-[#57534E] mb-6">
            Add items from the collection before proceeding to checkout.
          </p>
          <button
            type="button"
            onClick={onBackToShop}
            className="px-6 py-3 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] cursor-pointer"
          >
            Return to Storefront
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="checkout-page-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14"
    >
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-6 border-b border-[#E6E2D8]">
        <div>
          <nav aria-label="Breadcrumb" className="text-xs text-[#57534E] mb-2 flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToShop}
              className="hover:text-[#141413] hover:underline cursor-pointer"
            >
              Storefront
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={onOpenBag}
              className="hover:text-[#141413] hover:underline cursor-pointer"
            >
              Bag ({totals.itemCount})
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#141413] font-medium">Checkout</span>
          </nav>
          <h1
            id="checkout-page-heading"
            className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight"
          >
            Checkout
          </h1>
        </div>

        <button
          type="button"
          onClick={onBackToShop}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E6E2D8] rounded-lg text-sm font-medium text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Continue Shopping</span>
        </button>
      </div>

      {/* Main 2-Column Checkout Layout */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
      >
        {/* Left: Shipping, Delivery & Payment Form */}
        <div className="lg:col-span-7 space-y-8">
          {!user && (
            <div className="p-4 bg-[#F2EFE9] border border-[#E6E2D8] rounded-xl flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-[#141413]">
                Checking out as a guest. Sign in or create an account to save your order history across devices.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="px-3.5 py-1.5 bg-white border border-[#E6E2D8] rounded-lg text-xs font-medium text-[#141413] hover:bg-[#FAF9F6] cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="px-3.5 py-1.5 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800"
            >
              {submitError}
            </div>
          )}

          {/* Step 1: Contact & Shipping */}
          <div className="bg-white border border-[#E6E2D8] rounded-2xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-medium text-[#141413]">
                1. Contact &amp; Shipping
              </h2>
              {savedShipping && (
                <span className="text-xs text-emerald-700 font-medium">Saved address loaded</span>
              )}
            </div>

            {addresses.length > 0 && (
              <div className="pb-2">
                <p className="text-[11px] uppercase tracking-wider text-[#57534E] font-medium mb-2">
                  Saved Addresses
                </p>
                <div className="flex flex-wrap gap-2">
                  {addresses.map((addr) => {
                    const isSelected =
                      formData.shippingAddress === addr.shippingAddress &&
                      formData.postalCode === addr.postalCode;
                    return (
                      <button
                        key={addr.id || `${addr.shippingAddress}-${addr.postalCode}`}
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            customerName: addr.customerName || prev.customerName,
                            customerEmail: addr.customerEmail || prev.customerEmail,
                            phone: addr.phone || '',
                            shippingAddress: addr.shippingAddress,
                            city: addr.city,
                            postalCode: addr.postalCode,
                            cardholderName: addr.customerName || prev.cardholderName,
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-[#FAF9F6] text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
                        }`}
                      >
                        <span className="font-semibold">{addr.label || 'Saved'}</span>
                        <span className={isSelected ? 'text-white/75 ml-1.5' : 'text-[#57534E] ml-1.5'}>
                          {addr.city}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="page-checkout-name" className="block text-xs font-medium text-[#141413] mb-1">
                Full Name
              </label>
              <input
                id="page-checkout-name"
                type="text"
                autoComplete="name"
                value={formData.customerName}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                placeholder="Elena Vance"
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
              {formErrors.customerName && (
                <p className="text-xs text-red-700 mt-1">{formErrors.customerName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="page-checkout-email" className="block text-xs font-medium text-[#141413] mb-1">
                  Email Address
                </label>
                <input
                  id="page-checkout-email"
                  type="email"
                  autoComplete="email"
                  value={formData.customerEmail}
                  onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                  placeholder="elena@example.com"
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
                {formErrors.customerEmail && (
                  <p className="text-xs text-red-700 mt-1">{formErrors.customerEmail}</p>
                )}
              </div>

              <div>
                <label htmlFor="page-checkout-phone" className="block text-xs font-medium text-[#141413] mb-1">
                  Phone (Optional)
                </label>
                <input
                  id="page-checkout-phone"
                  type="tel"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="(212) 555-0192"
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="page-checkout-address" className="block text-xs font-medium text-[#141413] mb-1">
                Street Address
              </label>
              <input
                id="page-checkout-address"
                type="text"
                autoComplete="street-address"
                value={formData.shippingAddress}
                onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
                placeholder="412 Mercer Street, Apt 4B"
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
              {formErrors.shippingAddress && (
                <p className="text-xs text-red-700 mt-1">{formErrors.shippingAddress}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="page-checkout-city" className="block text-xs font-medium text-[#141413] mb-1">
                  City
                </label>
                <input
                  id="page-checkout-city"
                  type="text"
                  autoComplete="address-level2"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="New York"
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
                {formErrors.city && (
                  <p className="text-xs text-red-700 mt-1">{formErrors.city}</p>
                )}
              </div>

              <div>
                <label htmlFor="page-checkout-postal" className="block text-xs font-medium text-[#141413] mb-1">
                  Postal Code
                </label>
                <input
                  id="page-checkout-postal"
                  type="text"
                  autoComplete="postal-code"
                  value={formData.postalCode}
                  onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                  placeholder="10013"
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
                {formErrors.postalCode && (
                  <p className="text-xs text-red-700 mt-1">{formErrors.postalCode}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="page-checkout-notes" className="block text-xs font-medium text-[#141413] mb-1">
                Delivery Notes (Optional)
              </label>
              <input
                id="page-checkout-notes"
                type="text"
                maxLength={280}
                value={formData.deliveryNotes}
                onChange={(e) => setFormData({ ...formData, deliveryNotes: e.target.value })}
                placeholder="Leave with concierge, buzzer code, or preferred drop-off spot"
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div className="pt-2 border-t border-[#E6E2D8]">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="page-checkout-gift"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141413]"
                >
                  <Gift className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                  <span>Personalized Gift Message (Optional)</span>
                </label>
                <span className="font-mono-tabular text-[11px] text-[#57534E]">
                  {giftMessage.length}/400
                </span>
              </div>
              <textarea
                id="page-checkout-gift"
                rows={3}
                maxLength={400}
                value={giftMessage}
                onChange={(e) => {
                  onGiftMessageChange(e.target.value);
                  setFormData((prev) => ({ ...prev, giftMessage: e.target.value }));
                }}
                placeholder="Add a message to be printed on our heavyweight cotton enclosure card..."
                className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413] resize-y"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#57534E] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={formData.saveAddress}
                onChange={(e) => setFormData({ ...formData, saveAddress: e.target.checked })}
                className="w-4 h-4 accent-[#141413] rounded"
              />
              <span>Save this shipping address for faster checkout next time</span>
            </label>
          </div>

          {/* Step 2: Delivery Method */}
          <fieldset className="bg-white border border-[#E6E2D8] rounded-2xl p-6 sm:p-7">
            <legend className="font-display text-xl font-medium text-[#141413] px-1">
              2. Delivery Method
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-4">
              <button
                type="button"
                onClick={() => setDeliverySpeed('standard')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  deliverySpeed === 'standard'
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#FAF9F6] text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">Standard Delivery</span>
                  <span className="font-mono-tabular text-xs font-medium">
                    {totals.qualifiesForFreeShipping ? 'Free' : formatPrice(12)}
                  </span>
                </div>
                <p
                  className={`text-xs mt-1 ${
                    deliverySpeed === 'standard' ? 'text-white/80' : 'text-[#57534E]'
                  }`}
                >
                  4–6 business days · Tracked ground courier
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDeliverySpeed('express')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  deliverySpeed === 'express'
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#FAF9F6] text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">Express Delivery</span>
                  <span className="font-mono-tabular text-xs font-medium">
                    {formatPrice(expressFeeDisplay)}
                  </span>
                </div>
                <p
                  className={`text-xs mt-1 ${
                    deliverySpeed === 'express' ? 'text-white/80' : 'text-[#57534E]'
                  }`}
                >
                  1–2 business days · Priority studio dispatch
                </p>
              </button>
            </div>
          </fieldset>

          {/* Step 3: Payment */}
          <fieldset className="bg-white border border-[#E6E2D8] rounded-2xl p-6 sm:p-7 space-y-4">
            <legend className="font-display text-xl font-medium text-[#141413] px-1">
              3. Payment Details
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSubmitError(null);
                  setFormData({ ...formData, paymentMethod: 'razorpay' });
                }}
                className={`px-4 py-3 rounded-xl border text-sm font-medium text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  formData.paymentMethod === 'razorpay'
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#FAF9F6] text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
                }`}
              >
                <span>Razorpay (UPI · Card)</span>
                <CreditCard className="w-4 h-4 shrink-0 opacity-80" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubmitError(null);
                  setFormData({ ...formData, paymentMethod: 'card' });
                }}
                className={`px-4 py-3 rounded-xl border text-sm font-medium text-left transition-colors cursor-pointer ${
                  formData.paymentMethod === 'card'
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#FAF9F6] text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
                }`}
              >
                Simulated Card
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubmitError(null);
                  setFormData({ ...formData, paymentMethod: 'cod' });
                }}
                className={`px-4 py-3 rounded-xl border text-sm font-medium text-left transition-colors cursor-pointer ${
                  formData.paymentMethod === 'cod'
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-[#FAF9F6] text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
                }`}
              >
                Cash on Delivery
              </button>
            </div>

            {formData.paymentMethod === 'razorpay' ? (
              <div className="space-y-4 pt-1">
                {razorpayConfigured ? (
                  <div className="p-4 bg-[#FAF9F6] border border-[#E6E2D8] rounded-xl space-y-2 text-xs text-[#57534E]">
                    <p className="text-sm font-semibold text-[#141413] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span>Razorpay Ready · India &amp; International</span>
                    </p>
                    <p className="leading-relaxed">
                      Accepts UPI (GPay, PhonePe, Paytm), Visa/Mastercard/RuPay cards, Netbanking, and Wallets directly in an inline modal. Totals and payment signatures are verified server-side via HMAC-SHA256.
                    </p>
                    <p className="text-[#B45309] font-medium font-mono-tabular">
                      Settlement total: ₹{Math.round(totals.total * 84).toLocaleString('en-IN')} INR
                      {currency !== 'INR' ? ` (display ${formatPrice(totals.total)})` : ''}
                    </p>
                  </div>
                ) : (
                  <div className="p-4 bg-amber-50/70 border border-[#B45309]/30 rounded-xl space-y-1.5 text-xs text-[#57534E]">
                    <p className="text-sm font-semibold text-[#141413]">
                      Connect Razorpay for India payments (UPI, Cards, Netbanking)
                    </p>
                    <p className="leading-relaxed">
                      Add <span className="font-mono text-[#141413]">RAZORPAY_KEY_ID</span> and{' '}
                      <span className="font-mono text-[#141413]">RAZORPAY_KEY_SECRET</span> (plus optional{' '}
                      <span className="font-mono text-[#141413]">RAZORPAY_WEBHOOK_SECRET</span>) in{' '}
                      <strong>Settings → Secrets</strong> to turn on live or test Razorpay Checkout. You can use <strong>Simulated Card</strong> or <strong>Cash on Delivery</strong> immediately right now.
                    </p>
                  </div>
                )}
              </div>
            ) : formData.paymentMethod === 'card' ? (
              <div className="space-y-4 pt-1">
                <div>
                  <label htmlFor="page-card-holder" className="block text-xs font-medium text-[#141413] mb-1">
                    Name on Card
                  </label>
                  <input
                    id="page-card-holder"
                    type="text"
                    value={formData.cardholderName}
                    onChange={(e) => setFormData({ ...formData, cardholderName: e.target.value })}
                    placeholder="Elena Vance"
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                  {formErrors.cardholderName && (
                    <p className="text-xs text-red-700 mt-1">{formErrors.cardholderName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="page-card-number" className="block text-xs font-medium text-[#141413] mb-1">
                    Card Number (Simulated)
                  </label>
                  <input
                    id="page-card-number"
                    type="text"
                    inputMode="numeric"
                    value={formData.cardNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, cardNumber: formatCardNumber(e.target.value) })
                    }
                    placeholder="4242 4242 4242 4242"
                    className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                  {formErrors.cardNumber && (
                    <p className="text-xs text-red-700 mt-1">{formErrors.cardNumber}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="page-card-expiry" className="block text-xs font-medium text-[#141413] mb-1">
                      Expiry (MM/YY)
                    </label>
                    <input
                      id="page-card-expiry"
                      type="text"
                      inputMode="numeric"
                      value={formData.cardExpiry}
                      onChange={(e) =>
                        setFormData({ ...formData, cardExpiry: formatExpiry(e.target.value) })
                      }
                      placeholder="08/29"
                      className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                    {formErrors.cardExpiry && (
                      <p className="text-xs text-red-700 mt-1">{formErrors.cardExpiry}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="page-card-cvc" className="block text-xs font-medium text-[#141413] mb-1">
                      Security Code (CVC)
                    </label>
                    <input
                      id="page-card-cvc"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={formData.cardCvc}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          cardCvc: e.target.value.replace(/\D/g, '').slice(0, 4),
                        })
                      }
                      placeholder="424"
                      className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                    {formErrors.cardCvc && (
                      <p className="text-xs text-red-700 mt-1">{formErrors.cardCvc}</p>
                    )}
                  </div>
                </div>

                <p className="text-xs text-[#57534E] flex items-center gap-2 pt-1">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Simulated checkout while using demo catalog data. Full card numbers and CVCs are never stored—only the last 4 digits appear on your receipt.
                  </span>
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#57534E] pt-1">
                Pay by cash or card upon courier arrival. Order confirmation and receipt will be generated immediately.
              </p>
            )}
          </fieldset>
        </div>

        {/* Right: Sticky Order Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E6E2D8] rounded-2xl p-6 sm:p-7 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-medium text-[#141413]">
              Order Summary ({totals.itemCount})
            </h2>
            <button
              type="button"
              onClick={onOpenBag}
              className="text-xs font-medium text-[#B45309] hover:underline cursor-pointer"
            >
              Edit Bag
            </button>
          </div>

          <ul className="divide-y divide-[#E6E2D8] max-h-72 overflow-y-auto pr-1">
            {items.map((item) => (
              <li
                key={`${item.productId}::${item.variantLabel || 'default'}`}
                className="py-3 first:pt-0 flex items-center gap-3.5"
              >
                <div className="relative w-14 h-14 rounded-lg border border-[#E6E2D8] bg-[#F2EFE9] overflow-hidden shrink-0">
                  <ResilientImage src={item.image} alt={item.title} fit="contain" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#141413] line-clamp-1">{item.title}</p>
                  {item.variantLabel && (
                    <p className="text-[11px] font-medium text-[#B45309] truncate">
                      {item.variantLabel}
                    </p>
                  )}
                  <p className="text-xs text-[#57534E] capitalize">
                    {item.category} · Qty {item.quantity}
                  </p>
                </div>
                <span className="font-mono-tabular text-sm font-semibold text-[#141413] shrink-0">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          {/* Promo Code */}
          <div className="pt-4 border-t border-[#E6E2D8]">
            <label
              htmlFor="page-promo-input"
              className="block text-xs font-medium text-[#141413] mb-1.5"
            >
              Promo Code
            </label>
            <div className="flex items-center gap-2">
              <input
                id="page-promo-input"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="VELORIE10"
                className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs uppercase font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
              />
              {appliedPromo ? (
                <button
                  type="button"
                  onClick={handleClearPromo}
                  className="px-3.5 py-2 border border-[#E6E2D8] bg-white rounded-lg text-xs font-medium text-[#57534E] hover:text-[#141413] cursor-pointer"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-3.5 py-2 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] cursor-pointer"
                >
                  Apply
                </button>
              )}
            </div>
            {promoError && <p className="text-xs text-red-700 mt-1.5">{promoError}</p>}
            {promoMessage && <p className="text-xs text-emerald-700 mt-1.5">{promoMessage}</p>}
            {!appliedPromo && (
              <p className="text-[11px] text-[#57534E] mt-1.5">
                Try: {PROMO_CODES.map((p) => p.code).join(' · ')}
              </p>
            )}
          </div>

          {/* Price Breakdown */}
          <div className="space-y-2.5 text-sm pt-4 border-t border-[#E6E2D8]">
            <div className="flex justify-between text-[#57534E]">
              <span>Subtotal</span>
              <span className="font-mono-tabular text-[#141413]">
                {formatPrice(totals.subtotal)}
              </span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount ({totals.promoCode})</span>
                <span className="font-mono-tabular">-{formatPrice(totals.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#57534E]">
              <span>Shipping ({deliverySpeed === 'express' ? 'Express' : 'Standard'})</span>
              <span className="font-mono-tabular text-[#141413]">
                {totals.shippingFee === 0 ? 'Free' : formatPrice(totals.shippingFee)}
              </span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>Estimated Tax (8.25%)</span>
              <span className="font-mono-tabular text-[#141413]">
                {formatPrice(totals.tax)}
              </span>
            </div>
            <div className="flex justify-between text-base font-semibold text-[#141413] pt-3 border-t border-[#E6E2D8]">
              <span>Total</span>
              <span className="font-mono-tabular">{formatPrice(totals.total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || (formData.paymentMethod === 'razorpay' && !razorpayConfigured)}
            className="w-full py-3.5 px-6 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? formData.paymentMethod === 'razorpay'
                ? 'Opening Razorpay...'
                : 'Placing Order...'
              : formData.paymentMethod === 'razorpay'
                ? razorpayConfigured
                  ? `Pay ₹${Math.round(totals.total * 84).toLocaleString('en-IN')} with Razorpay`
                  : 'Razorpay Setup Required'
                : `Place Order · ${formatPrice(totals.total)}`}
          </button>

          <div className="grid grid-cols-2 gap-3 pt-2 text-[11px] text-[#57534E]">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Free standard over $150</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>30-day return window</span>
            </div>
          </div>
        </aside>
      </form>
    </section>
  );
};
