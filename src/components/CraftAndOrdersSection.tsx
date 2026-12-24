import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Check, ChevronDown, ChevronUp, Download, RotateCcw, Truck } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { fetchOrderItems, PlacedOrder } from '../services/storefrontDb';
import { CartItem, generateOrderReceiptText } from '../utils/cart';
import { FULFILLMENT_STATUS_LABELS } from '../utils/constants';
import { loadNewsletterEmail, saveNewsletterEmail } from '../utils/storage';
import { InfoSheetType } from './InfoModal';

interface CraftAndOrdersSectionProps {
  user: User | null;
  isVerifiedUser?: boolean;
  orders: PlacedOrder[];
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onOpenAccount: () => void;
  onOpenWishlist: () => void;
  onOpenApiConfig: () => void;
  onOpenInfoSheet: (sheet: InfoSheetType) => void;
  onReorder: (items: CartItem[]) => void;
  onTrackOrder: (order: PlacedOrder, lineItems: CartItem[]) => void;
}

function downloadOrderReceipt(order: PlacedOrder, items: CartItem[]) {
  const text = generateOrderReceiptText({ ...order, items });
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

export const CraftAndOrdersSection: React.FC<CraftAndOrdersSectionProps> = ({
  user,
  isVerifiedUser,
  orders,
  onOpenAuth,
  onOpenAccount,
  onOpenWishlist,
  onOpenApiConfig,
  onOpenInfoSheet,
  onReorder,
  onTrackOrder,
}) => {
  const { formatPrice } = useCurrency();
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, CartItem[]>>({});
  const [loadingOrderId, setLoadingOrderId] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribedEmail, setSubscribedEmail] = useState<string | null>(() => loadNewsletterEmail());
  const [newsletterError, setNewsletterError] = useState<string | null>(null);

  const handleToggleOrder = async (order: PlacedOrder) => {
    if (expandedOrderId === order.id) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(order.id);
    if (order.items && order.items.length > 0) {
      return;
    }
    if (!orderItemsMap[order.id] && user && (isVerifiedUser ?? user.emailVerified)) {
      setLoadingOrderId(order.id);
      try {
        const loaded = await fetchOrderItems(user.uid, order.id);
        setOrderItemsMap((prev) => ({ ...prev, [order.id]: loaded }));
      } finally {
        setLoadingOrderId(null);
      }
    }
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError('Enter a valid email address.');
      return;
    }
    setNewsletterError(null);
    saveNewsletterEmail(trimmed);
    setSubscribedEmail(trimmed.toLowerCase());
    setNewsletterEmail('');
  };

  return (
    <>
      {/* Section 3: Craftsmanship & Provenance */}
      <section
        id="craftsmanship"
        className="border-t border-[#E6E2D8] bg-white"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] w-full h-full rounded-xl overflow-hidden border border-[#E6E2D8] bg-[#F2EFE9]">
                <img
                  src="/src/assets/images/story_craftsmanship_studio_1795609436837.jpg"
                  alt="Design workshop table with walnut timber, brushed brass hardware, and linen swatches"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs uppercase tracking-widest text-[#57534E] font-medium mb-3">
                Materials &amp; Architecture
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight [text-wrap:balance] mb-5">
                Built around honest materials and ready for your live catalog.
              </h2>
              <p className="text-base text-[#57534E] leading-relaxed mb-8">
                Every storefront flow—browsing, filtering, accounts, wishlist, full-page checkout, and receipts—runs independently from the product source so swapping in your production catalog takes minutes.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#E6E2D8]">
                <div>
                  <p className="text-sm font-semibold text-[#141413] mb-1">01. Live Feeds</p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    Swap DummyJSON for FakeStoreAPI, Medusa, WooCommerce, or your own REST API anytime.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#141413] mb-1">02. Synced Lists</p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    Guest bags, wishlists, and addresses persist locally and merge on sign-in.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#141413] mb-1">03. Full Checkout</p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    Dedicated checkout page with promo codes, delivery options, tax, and receipts.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Order History */}
      <section
        id="orders"
        className="border-t border-[#E6E2D8] bg-[#FAF9F6]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#57534E] font-medium mb-2">
                Account &amp; Dispatch
              </p>
              <h2 className="font-display text-3xl font-medium text-[#141413] tracking-tight">
                Recent Orders
              </h2>
            </div>

            {!user ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="px-4 py-2 bg-white border border-[#E6E2D8] text-sm font-medium text-[#141413] rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="px-4 py-2 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAccount}
                className="px-4 py-2 bg-white border border-[#E6E2D8] text-sm font-medium text-[#141413] rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage Account
              </button>
            )}
          </div>

          {orders.length === 0 ? (
            <div className="bg-white border border-[#E6E2D8] rounded-xl p-8 text-center">
              <p className="text-sm text-[#57534E]">
                {user
                  ? 'You have not placed any orders yet. Add objects to your bag to complete checkout.'
                  : 'No orders placed yet. Orders you place are saved locally on this device or synced to your account.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const isExpanded = expandedOrderId === order.id;
                const lineItems = order.items ?? orderItemsMap[order.id] ?? [];
                return (
                  <div
                    key={order.id}
                    className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleOrder(order)}
                      aria-expanded={isExpanded}
                      className="w-full px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-left hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-3 text-sm">
                        <span className="font-mono-tabular font-semibold text-[#141413]">
                          #{order.orderNumber}
                        </span>
                        <span className="text-[#57534E]" aria-hidden="true">·</span>
                        <span className="text-[#57534E]">
                          {new Date(order.createdAtMs).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="text-[#57534E]" aria-hidden="true">·</span>
                        <span
                          className={`font-medium ${
                            order.fulfillmentStatus === 'cancelled' ||
                            order.fulfillmentStatus === 'returned'
                              ? 'text-red-700'
                              : order.fulfillmentStatus === 'return_requested'
                                ? 'text-[#B45309]'
                                : order.fulfillmentStatus === 'delivered'
                                  ? 'text-emerald-700'
                                  : 'text-[#141413]'
                          }`}
                        >
                          {FULFILLMENT_STATUS_LABELS[order.fulfillmentStatus ?? 'confirmed']}
                        </span>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-xs text-[#57534E]">
                          {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
                        </span>
                        <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                          {formatPrice(order.total)}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-6 py-5 border-t border-[#E6E2D8] bg-[#FAF9F6] text-xs space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[#57534E]">
                          <div>
                            <p className="font-medium text-[#141413] mb-0.5">Shipping</p>
                            <p>
                              {order.customerName} — {order.shippingAddress}, {order.city}{' '}
                              {order.postalCode}
                            </p>
                            {order.phone && <p className="mt-0.5">Phone: {order.phone}</p>}
                            {order.deliveryNotes && (
                              <p className="mt-0.5">Note: {order.deliveryNotes}</p>
                            )}
                            {order.returnReason && (
                              <p className="mt-1 text-[#B45309] font-medium">
                                Return / cancel note: {order.returnReason}
                              </p>
                            )}
                          </div>
                          <div className="sm:text-right">
                            <p className="font-medium text-[#141413] mb-0.5">Payment &amp; Delivery</p>
                            <p>
                              {order.paymentMethod === 'cod'
                                ? 'Cash on Delivery'
                                : order.paymentMethod === 'stripe'
                                  ? order.paymentStatus === 'paid'
                                    ? 'Stripe · Paid'
                                    : 'Stripe Checkout'
                                  : `Card${order.cardLast4 ? ` ···· ${order.cardLast4}` : ''}`}
                              {' · '}
                              {order.deliverySpeed === 'express' ? 'Express' : 'Standard'}
                            </p>
                            <p className="mt-0.5 font-mono-tabular">
                              Subtotal {formatPrice(order.subtotal)}
                              {order.discount && order.discount > 0
                                ? ` · Discount -${formatPrice(order.discount)}`
                                : ''}
                              {typeof order.tax === 'number' && order.tax > 0
                                ? ` · Tax ${formatPrice(order.tax)}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        {loadingOrderId === order.id ? (
                          <p className="text-[#57534E]">Loading line items...</p>
                        ) : lineItems.length > 0 ? (
                          <ul className="divide-y divide-[#E6E2D8] bg-white border border-[#E6E2D8] rounded-lg px-4">
                            {lineItems.map((li) => (
                              <li
                                key={`${li.productId}::${li.variantLabel || 'default'}`}
                                className="py-2.5 flex items-center justify-between gap-4"
                              >
                                <span className="text-[#141413]">
                                  {li.title}
                                  {li.variantLabel ? (
                                    <span className="text-[#B45309] ml-1.5">({li.variantLabel})</span>
                                  ) : null}{' '}
                                  <span className="text-[#57534E] font-mono-tabular">
                                    × {li.quantity}
                                  </span>
                                </span>
                                <span className="font-mono-tabular text-[#141413]">
                                  {formatPrice(li.price * li.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => onTrackOrder(order, lineItems)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] transition-colors cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Track &amp; Manage</span>
                          </button>
                          {lineItems.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onReorder(lineItems)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E6E2D8] text-[#141413] rounded-lg text-xs font-medium hover:bg-[#F2EFE9] transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reorder Items</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadOrderReceipt(order, lineItems)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E6E2D8] text-[#141413] rounded-lg text-xs font-medium hover:bg-[#F2EFE9] transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Download Receipt</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Real-Site Multi-Column Footer */}
      <footer className="border-t border-[#E6E2D8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5 space-y-4">
              <p className="font-display text-xl font-semibold text-[#141413]">Velorie</p>
              <p className="text-sm text-[#57534E] leading-relaxed max-w-sm">
                Thoughtful essentials for home, beauty, fragrance, kitchen, and daily wear. Easy browsing and clear checkout.
              </p>

              {subscribedEmail ? (
                <p className="inline-flex items-center gap-2 text-xs text-emerald-700 font-medium pt-1">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Saved locally for updates ({subscribedEmail}).</span>
                </p>
              ) : (
                <form onSubmit={handleNewsletterSubmit} className="max-w-sm pt-1" noValidate>
                  <label
                    htmlFor="footer-newsletter"
                    className="block text-xs font-medium text-[#141413] mb-1.5"
                  >
                    Newsletter &amp; New Releases
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="footer-newsletter"
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#141413] text-white text-xs font-medium rounded-lg hover:bg-[#292926] cursor-pointer whitespace-nowrap"
                    >
                      Subscribe
                    </button>
                  </div>
                  {newsletterError && (
                    <p className="text-xs text-red-700 mt-1">{newsletterError}</p>
                  )}
                </form>
              )}
            </div>

            <div className="md:col-span-2 space-y-3 text-sm">
              <p className="text-xs uppercase tracking-wider font-semibold text-[#141413]">Shop</p>
              <ul className="space-y-2 text-[#57534E]">
                <li>
                  <a href="#collection" className="hover:text-[#141413]">
                    Collection
                  </a>
                </li>
                <li>
                  <a href="#craftsmanship" className="hover:text-[#141413]">
                    Craft &amp; Materials
                  </a>
                </li>
                <li>
                  <button type="button" onClick={onOpenWishlist} className="hover:text-[#141413] cursor-pointer">
                    Saved Items
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenApiConfig} className="hover:text-[#141413] cursor-pointer">
                    API Source
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3 text-sm">
              <p className="text-xs uppercase tracking-wider font-semibold text-[#141413]">Account</p>
              <ul className="space-y-2 text-[#57534E]">
                <li>
                  {user ? (
                    <button type="button" onClick={onOpenAccount} className="hover:text-[#141413] cursor-pointer">
                      My Account
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signin')}
                      className="hover:text-[#141413] cursor-pointer"
                    >
                      Sign In
                    </button>
                  )}
                </li>
                {!user && (
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="hover:text-[#141413] cursor-pointer"
                    >
                      Create Account
                    </button>
                  </li>
                )}
                <li>
                  <a href="#orders" className="hover:text-[#141413]">
                    Order History
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3 text-sm">
              <p className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
                Customer Care
              </p>
              <ul className="space-y-2 text-[#57534E]">
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenInfoSheet('shipping')}
                    className="hover:text-[#141413] cursor-pointer"
                  >
                    Shipping &amp; Delivery
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenInfoSheet('returns')}
                    className="hover:text-[#141413] cursor-pointer"
                  >
                    Returns &amp; Warranty
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenInfoSheet('privacy')}
                    className="hover:text-[#141413] cursor-pointer"
                  >
                    Privacy &amp; Data
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenInfoSheet('terms')}
                    className="hover:text-[#141413] cursor-pointer"
                  >
                    Terms of Service
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#E6E2D8] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
            <p>© {new Date().getFullYear()} Velorie. All rights reserved.</p>
            <p>Simulated checkout mode · Easily swap product feeds in API Source</p>
          </div>
        </div>
      </footer>
    </>
  );
};
