import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { fetchOrderItems, PlacedOrder } from '../services/storefrontDb';
import { CartItem } from '../utils/cart';
import { formatCurrency } from '../utils/catalog';

interface CraftAndOrdersSectionProps {
  user: User | null;
  orders: PlacedOrder[];
  onSignIn: () => void;
}

export const CraftAndOrdersSection: React.FC<CraftAndOrdersSectionProps> = ({
  user,
  orders,
  onSignIn,
}) => {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, CartItem[]>>({});
  const [loadingOrderId, setLoadingOrderId] = useState<string | null>(null);

  const handleToggleOrder = async (order: PlacedOrder) => {
    if (expandedOrderId === order.id) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(order.id);
    if (order.items && order.items.length > 0) {
      return;
    }
    if (!orderItemsMap[order.id] && user) {
      setLoadingOrderId(order.id);
      try {
        const loaded = await fetchOrderItems(user.uid, order.id);
        setOrderItemsMap((prev) => ({ ...prev, [order.id]: loaded }));
      } finally {
        setLoadingOrderId(null);
      }
    }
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
                Materials & Architecture
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight [text-wrap:balance] mb-5">
                Built around honest materials and open catalog standards.
              </h2>
              <p className="text-base text-[#57534E] leading-relaxed mb-8">
                Every piece in the Vespera Atelier index is normalized cleanly from live REST inventory feeds, pairing architectural restraint with persistent shopper accounts.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#E6E2D8]">
                <div>
                  <p className="text-sm font-semibold text-[#141413] mb-1">01. Live Feeds</p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    Connect DummyJSON, FakeStoreAPI, or your own REST API with custom headers.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#141413] mb-1">02. Synced Bag</p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    Sign in with Google to persist your shopping bag and preferences in Firestore.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#141413] mb-1">03. Atomic Orders</p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    Mock checkout records itemized receipts and clears your bag atomically.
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
                Account & Dispatch
              </p>
              <h2 className="font-display text-3xl font-medium text-[#141413] tracking-tight">
                Recent Orders
              </h2>
            </div>

            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 bg-white border border-[#E6E2D8] text-sm font-medium text-[#141413] rounded-lg hover:bg-[#F2EFE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In with Google to Sync Orders
              </button>
            )}
          </div>

          {orders.length === 0 ? (
            <div className="bg-white border border-[#E6E2D8] rounded-xl p-8 text-center">
              <p className="text-sm text-[#57534E]">
                {user
                  ? 'You have not placed any orders yet. Add objects to your bag to complete a checkout.'
                  : 'No orders placed in this session yet. Complete a checkout or sign in with Google to view saved orders.'}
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
                        <span className="text-[#141413]">Confirmed</span>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-xs text-[#57534E]">
                          {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
                        </span>
                        <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                          {formatCurrency(order.total)}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#57534E]" aria-hidden="true" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-6 py-4 border-t border-[#E6E2D8] bg-[#FAF9F6] text-xs space-y-3">
                        <div className="flex flex-wrap justify-between gap-2 text-[#57534E]">
                          <span>
                            Ship to: <strong className="text-[#141413] font-medium">{order.customerName}</strong> — {order.shippingAddress}, {order.city} {order.postalCode}
                          </span>
                          <span>
                            Payment: {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card'}
                          </span>
                        </div>

                        {loadingOrderId === order.id ? (
                          <p className="text-[#57534E]">Loading line items...</p>
                        ) : lineItems.length > 0 ? (
                          <ul className="divide-y divide-[#E6E2D8] bg-white border border-[#E6E2D8] rounded-lg px-4">
                            {lineItems.map((li) => (
                              <li
                                key={li.productId}
                                className="py-2.5 flex items-center justify-between gap-4"
                              >
                                <span className="text-[#141413]">
                                  {li.title}{' '}
                                  <span className="text-[#57534E] font-mono-tabular">
                                    × {li.quantity}
                                  </span>
                                </span>
                                <span className="font-mono-tabular text-[#141413]">
                                  {formatCurrency(li.price * li.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="border-t border-[#E6E2D8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E]">
          <p className="font-display text-sm font-medium text-[#141413]">
            Vespera Atelier
          </p>
          <div className="flex items-center gap-6">
            <a href="#collection" className="hover:text-[#141413]">
              Collection
            </a>
            <a href="#craftsmanship" className="hover:text-[#141413]">
              Craft
            </a>
            <a href="#orders" className="hover:text-[#141413]">
              Orders
            </a>
          </div>
          <p>© {new Date().getFullYear()} Vespera Atelier</p>
        </div>
      </footer>
    </>
  );
};
