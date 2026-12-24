import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  calculateCartTotals,
  CartItem,
  CustomPromoCode,
  evaluatePromoCode,
  FREE_SHIPPING_THRESHOLD,
  PROMO_CODES,
} from '../utils/cart';
import { useCurrency } from '../context/CurrencyContext';
import { ResilientImage } from './ResilientImage';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  customPromos?: CustomPromoCode[];
  onUpdateQuantity: (productId: string, nextQuantity: number, variantLabel?: string) => void;
  onRemoveItem: (productId: string, variantLabel?: string) => void;
  onProceedToCheckout: (promoCode: string) => void;
  giftMessage: string;
  onGiftMessageChange: (value: string) => void;
  user: User | null;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  customPromos = [],
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
  giftMessage,
  onGiftMessageChange,
  user,
  onOpenAuth,
}) => {
  const { formatPrice } = useCurrency();
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totals = calculateCartTotals(items, {
    promoCode: appliedPromo,
    deliverySpeed: 'standard',
    customPromos,
  });
  const progressPercent = Math.min(
    100,
    Math.round((totals.subtotal / FREE_SHIPPING_THRESHOLD) * 100)
  );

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

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/45 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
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
          <h2 className="font-display text-xl font-medium text-[#141413]">
            Shopping Bag ({totals.itemCount})
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-9 h-9 rounded-lg border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F2EFE9] border-b border-[#E6E2D8]">
            <p className="text-xs text-[#141413] mb-1.5">
              {totals.subtotal >= FREE_SHIPPING_THRESHOLD
                ? 'Complimentary standard shipping unlocked.'
                : `Add ${formatPrice(totals.remainingForFreeShipping)} more for complimentary standard shipping.`}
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
                Browse the shop to add items to your bag.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <ul className="divide-y divide-[#E6E2D8]">
                {items.map((item) => (
                  <li
                    key={`${item.productId}::${item.variantLabel || 'default'}`}
                    className="py-4 first:pt-0 flex gap-4"
                  >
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
                          {item.variantLabel && (
                            <p className="text-[11px] font-medium text-[#B45309] mt-0.5">
                              {item.variantLabel}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId, item.variantLabel)}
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
                            onClick={() =>
                              onUpdateQuantity(item.productId, item.quantity - 1, item.variantLabel)
                            }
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
                            onClick={() =>
                              onUpdateQuantity(item.productId, item.quantity + 1, item.variantLabel)
                            }
                            aria-label={`Increase quantity of ${item.title}`}
                            className="w-7 h-7 flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>

                        <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                          {formatPrice(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Promo Code Input */}
              <div className="pt-4 border-t border-[#E6E2D8]">
                <label
                  htmlFor="promo-code-input"
                  className="block text-xs font-medium text-[#141413] mb-1.5"
                >
                  Promo Code
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="promo-code-input"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="VELORIE10"
                    className="flex-1 px-3 py-2 bg-white border border-[#E6E2D8] rounded-lg text-xs uppercase font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                  {appliedPromo ? (
                    <button
                      type="button"
                      onClick={handleClearPromo}
                      className="px-3.5 py-2 border border-[#E6E2D8] bg-white rounded-lg text-xs font-medium text-[#57534E] hover:text-[#141413] cursor-pointer whitespace-nowrap"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-3.5 py-2 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] cursor-pointer whitespace-nowrap"
                    >
                      Apply
                    </button>
                  )}
                </div>
                {promoError && <p className="text-xs text-red-700 mt-1.5">{promoError}</p>}
                {promoMessage && <p className="text-xs text-emerald-700 mt-1.5">{promoMessage}</p>}
                {!appliedPromo && (
                  <p className="text-[11px] text-[#57534E] mt-1.5">
                    Available: {PROMO_CODES.map((p) => p.code).join(' · ')}
                  </p>
                )}
              </div>

              {/* Personalized Gift Message */}
              <div className="pt-4 border-t border-[#E6E2D8]">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="cart-gift-message"
                    className="block text-xs font-medium text-[#141413]"
                  >
                    Gift Message (Optional)
                  </label>
                  <span className="font-mono-tabular text-[11px] text-[#57534E]">
                    {giftMessage.length}/400
                  </span>
                </div>
                <textarea
                  id="cart-gift-message"
                  rows={2}
                  maxLength={400}
                  value={giftMessage}
                  onChange={(e) => onGiftMessageChange(e.target.value)}
                  placeholder="Add a short personal note for this order..."
                  className="w-full px-3 py-2 bg-white border border-[#E6E2D8] rounded-lg text-xs text-[#141413] placeholder:text-[#57534E]/70 focus:outline-none focus:border-[#141413] resize-none"
                />
                {giftMessage.trim() && (
                  <p className="text-[11px] text-emerald-700 mt-1">
                    Saved with your bag and carried to checkout.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 bg-white border-t border-[#E6E2D8] space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="font-mono-tabular text-[#141413]">
                  {formatPrice(totals.subtotal)}
                </span>
              </div>
              {totals.discount > 0 && (
                <div className="flex items-center justify-between text-emerald-700">
                  <span>Discount ({totals.promoCode})</span>
                  <span className="font-mono-tabular">-{formatPrice(totals.discount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#57534E]">
                <span>Estimated Shipping</span>
                <span className="font-mono-tabular text-[#141413]">
                  {totals.shippingFee === 0 ? 'Free' : formatPrice(totals.shippingFee)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#57534E]">
                <span>Estimated Tax (8.25%)</span>
                <span className="font-mono-tabular text-[#141413]">
                  {formatPrice(totals.tax)}
                </span>
              </div>
              <div className="flex items-center justify-between text-base font-semibold text-[#141413] pt-2 border-t border-[#E6E2D8]">
                <span>Total</span>
                <span className="font-mono-tabular">{formatPrice(totals.total)}</span>
              </div>
            </div>

            {!user && (
              <p className="text-xs text-[#57534E]">
                Guest bag saved locally.{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('signin');
                  }}
                  className="text-[#B45309] underline underline-offset-2 font-medium cursor-pointer"
                >
                  Sign in or create an account
                </button>{' '}
                to sync across devices.
              </p>
            )}

            <button
              type="button"
              onClick={() => onProceedToCheckout(appliedPromo)}
              className="w-full py-3 px-6 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
