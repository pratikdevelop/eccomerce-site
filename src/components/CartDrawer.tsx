import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowLeft, CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { PlacedOrder } from '../services/storefrontDb';
import {
  calculateCartTotals,
  CartItem,
  CheckoutFormData,
  FREE_SHIPPING_THRESHOLD,
  validateCheckoutForm,
} from '../utils/cart';
import { formatCurrency } from '../utils/catalog';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (productId: string, nextQuantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onPlaceOrder: (formData: CheckoutFormData) => Promise<PlacedOrder>;
  user: User | null;
  onSignIn: () => void;
}

type DrawerView = 'bag' | 'checkout' | 'confirmation';

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onPlaceOrder,
  user,
  onSignIn,
}) => {
  const [view, setView] = useState<DrawerView>('bag');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<PlacedOrder | null>(null);

  const [formData, setFormData] = useState<CheckoutFormData>({
    customerName: '',
    customerEmail: '',
    shippingAddress: '',
    city: '',
    postalCode: '',
    paymentMethod: 'card',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        customerName: prev.customerName || user.displayName || '',
        customerEmail: prev.customerEmail || user.email || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleClose = () => {
    if (view === 'confirmation') {
      setView('bag');
      setConfirmedOrder(null);
    }
    onClose();
  };

  if (!isOpen) {
    return null;
  }

  const totals = calculateCartTotals(items);
  const progressPercent = Math.min(100, Math.round((totals.subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateCheckoutForm(formData);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const placed = await onPlaceOrder(formData);
      setConfirmedOrder(placed);
      setView('confirmation');
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to complete order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/45 backdrop-blur-xs"
      role="presentation"
      onClick={handleClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        className="w-full max-w-md h-full bg-[#FAF9F6] border-l border-[#E6E2D8] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 bg-white border-b border-[#E6E2D8] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {view === 'checkout' && (
              <button
                type="button"
                onClick={() => setView('bag')}
                aria-label="Back to shopping bag"
                className="w-8 h-8 rounded-lg border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <h2 className="font-display text-xl font-medium text-[#141413]">
              {view === 'bag' && `Shopping Bag (${totals.itemCount})`}
              {view === 'checkout' && 'Checkout Details'}
              {view === 'confirmation' && 'Order Confirmed'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close shopping bag"
            className="w-9 h-9 rounded-lg border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* View 1: Bag Items */}
        {view === 'bag' && (
          <>
            {items.length > 0 && (
              <div className="px-6 py-3 bg-[#F2EFE9] border-b border-[#E6E2D8]">
                <p className="text-xs text-[#141413] mb-1.5">
                  {totals.qualifiesForFreeShipping
                    ? 'Complimentary express shipping unlocked.'
                    : `Add ${formatCurrency(totals.remainingForFreeShipping)} more for complimentary shipping.`}
                </p>
                <div className="w-full h-1.5 bg-[#E6E2D8] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#141413] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-12 h-12 rounded-full bg-[#F2EFE9] border border-[#E6E2D8] flex items-center justify-center text-[#57534E] mb-4">
                    <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-xl font-medium text-[#141413] mb-2">
                    Your bag is empty
                  </h3>
                  <p className="text-sm text-[#57534E] max-w-xs mb-6">
                    Explore the collection to add objects to your bag.
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors cursor-pointer"
                  >
                    Continue Browsing
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#E6E2D8]">
                  {items.map((item) => (
                    <li key={item.productId} className="py-4 flex gap-4">
                      <div className="w-20 h-20 rounded-lg overflow-hidden border border-[#E6E2D8] bg-[#F2EFE9] shrink-0">
                        <ResilientImage src={item.image} alt={item.title} fit="contain" />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#141413] line-clamp-1">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#57534E] capitalize mt-0.5">
                              {item.category}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.productId)}
                            aria-label={`Remove ${item.title}`}
                            className="p-1 text-[#57534E] hover:text-red-700 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-3 mt-3">
                          <div className="inline-flex items-center border border-[#E6E2D8] rounded-md bg-white">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.productId, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.title}`}
                              className="w-7 h-7 flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <span className="w-8 text-center font-mono-tabular text-xs font-medium text-[#141413]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.productId, item.quantity + 1)}
                              aria-label={`Increase quantity of ${item.title}`}
                              className="w-7 h-7 flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>

                          <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                            {formatCurrency(item.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 bg-white border-t border-[#E6E2D8] space-y-4">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between text-[#57534E]">
                    <span>Subtotal</span>
                    <span className="font-mono-tabular text-[#141413]">
                      {formatCurrency(totals.subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#57534E]">
                    <span>Shipping</span>
                    <span className="font-mono-tabular text-[#141413]">
                      {totals.shippingFee === 0 ? 'Free' : formatCurrency(totals.shippingFee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-base font-semibold text-[#141413] pt-2 border-t border-[#E6E2D8]">
                    <span>Total</span>
                    <span className="font-mono-tabular">{formatCurrency(totals.total)}</span>
                  </div>
                </div>

                {!user && (
                  <p className="text-xs text-[#57534E]">
                    Browsing as guest.{' '}
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="text-[#B45309] underline underline-offset-2 font-medium cursor-pointer"
                    >
                      Sign in with Google
                    </button>{' '}
                    to sync your bag and orders across sessions.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setView('checkout')}
                  className="w-full py-3 px-6 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors cursor-pointer"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </>
        )}

        {/* View 2: Mock Checkout Form */}
        {view === 'checkout' && (
          <form onSubmit={handleCheckoutSubmit} className="flex-1 flex flex-col overflow-y-auto">
            <div className="flex-1 px-6 py-5 space-y-4">
              {submitError && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
                >
                  {submitError}
                </div>
              )}

              <div>
                <label htmlFor="checkout-name" className="block text-xs font-medium text-[#141413] mb-1.5">
                  Full Name
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  placeholder="Elena Vance"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
                {formErrors.customerName && (
                  <p className="text-xs text-red-700 mt-1">{formErrors.customerName}</p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-email" className="block text-xs font-medium text-[#141413] mb-1.5">
                  Email Address
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  value={formData.customerEmail}
                  onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                  placeholder="elena@example.com"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
                {formErrors.customerEmail && (
                  <p className="text-xs text-red-700 mt-1">{formErrors.customerEmail}</p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-address" className="block text-xs font-medium text-[#141413] mb-1.5">
                  Street Address
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  value={formData.shippingAddress}
                  onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
                  placeholder="412 Mercer Street, Apt 4B"
                  className="w-full px-3.5 py-2.5 bg-white border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                />
                {formErrors.shippingAddress && (
                  <p className="text-xs text-red-700 mt-1">{formErrors.shippingAddress}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="checkout-city" className="block text-xs font-medium text-[#141413] mb-1.5">
                    City
                  </label>
                  <input
                    id="checkout-city"
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="New York"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                  {formErrors.city && (
                    <p className="text-xs text-red-700 mt-1">{formErrors.city}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="checkout-postal" className="block text-xs font-medium text-[#141413] mb-1.5">
                    Postal Code
                  </label>
                  <input
                    id="checkout-postal"
                    type="text"
                    value={formData.postalCode}
                    onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                    placeholder="10013"
                    className="w-full px-3.5 py-2.5 bg-white border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                  {formErrors.postalCode && (
                    <p className="text-xs text-red-700 mt-1">{formErrors.postalCode}</p>
                  )}
                </div>
              </div>

              <fieldset>
                <legend className="block text-xs font-medium text-[#141413] mb-2">
                  Payment Method (Mock Checkout)
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, paymentMethod: 'card' })}
                    className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                      formData.paymentMethod === 'card'
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
                    }`}
                  >
                    Credit / Debit Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, paymentMethod: 'cod' })}
                    className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                      formData.paymentMethod === 'cod'
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#141413] border-[#E6E2D8] hover:bg-[#F2EFE9]'
                    }`}
                  >
                    Cash on Delivery
                  </button>
                </div>
              </fieldset>
            </div>

            <div className="p-6 bg-white border-t border-[#E6E2D8] space-y-4">
              <div className="flex items-center justify-between text-sm font-semibold text-[#141413]">
                <span>Order Total ({totals.itemCount} items)</span>
                <span className="font-mono-tabular">{formatCurrency(totals.total)}</span>
              </div>

              <button
                type="submit"
                disabled={submitting || items.length === 0}
                className="w-full py-3 px-6 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Placing Order...' : `Place Order · ${formatCurrency(totals.total)}`}
              </button>
            </div>
          </form>
        )}

        {/* View 3: Order Confirmation */}
        {view === 'confirmation' && confirmedOrder && (
          <div className="flex-1 overflow-y-auto px-6 py-8 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mb-5">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>

              <p className="font-mono-tabular text-xs uppercase tracking-wider text-[#B45309] mb-1.5">
                Order #{confirmedOrder.orderNumber} Confirmed
              </p>
              <h3 className="font-display text-2xl font-medium text-[#141413] mb-2">
                Preparing Shipment
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed mb-6">
                Thank you, {confirmedOrder.customerName}. A summary for{' '}
                <span className="text-[#141413] font-medium">{confirmedOrder.itemCount}</span>{' '}
                item{confirmedOrder.itemCount === 1 ? '' : 's'} totaling{' '}
                <span className="font-mono-tabular text-[#141413] font-medium">
                  {formatCurrency(confirmedOrder.total)}
                </span>{' '}
                has been recorded.
              </p>

              <div className="bg-white border border-[#E6E2D8] rounded-xl p-4 space-y-3 text-xs">
                <div className="flex justify-between text-[#57534E]">
                  <span>Destination</span>
                  <span className="text-[#141413] text-right">
                    {confirmedOrder.shippingAddress}, {confirmedOrder.city} {confirmedOrder.postalCode}
                  </span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>Payment</span>
                  <span className="text-[#141413]">
                    {confirmedOrder.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card (Mock)'}
                  </span>
                </div>
                <div className="flex justify-between text-[#57534E] pt-2 border-t border-[#E6E2D8]">
                  <span>Total Paid</span>
                  <span className="font-mono-tabular font-semibold text-[#141413]">
                    {formatCurrency(confirmedOrder.total)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="w-full mt-8 py-3 px-6 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors cursor-pointer"
            >
              Return to Storefront
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
