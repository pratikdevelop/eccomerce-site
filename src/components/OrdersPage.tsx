import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { ChevronDown, ChevronUp, Download, Gift, RotateCcw, ShoppingBag, Truck } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { fetchOrderItems, PlacedOrder } from '../services/storefrontDb';
import { CartItem, generateOrderReceiptText } from '../utils/cart';
import { FULFILLMENT_STATUS_LABELS } from '../utils/constants';
import { ParsedRoute } from '../utils/router';

interface OrdersPageProps {
  user: User | null;
  isVerifiedUser?: boolean;
  orders: PlacedOrder[];
  onNavigate: (route: ParsedRoute) => void;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onOpenAccount: () => void;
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

export const OrdersPage: React.FC<OrdersPageProps> = ({
  user,
  isVerifiedUser,
  orders,
  onNavigate,
  onOpenAuth,
  onOpenAccount,
  onReorder,
  onTrackOrder,
}) => {
  const { formatPrice } = useCurrency();
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(orders[0]?.id ?? null);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, CartItem[]>>({});
  const [loadingOrderId, setLoadingOrderId] = useState<string | null>(null);

  const handleToggleOrder = async (order: PlacedOrder) => {
    if (expandedOrderId === order.id) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(order.id);
    if (order.items && order.items.length > 0) return;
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

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 mb-8 border-b border-[#E6E2D8]">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#B45309] font-medium mb-2">
            Account &amp; Dispatch
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#141413] tracking-tight">
            Order History
          </h1>
          <p className="text-sm text-[#57534E] mt-2">
            View orders, download receipts, or request cancellations and returns.
          </p>
        </div>

        {!user ? (
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="px-4 py-2 bg-white border border-[#E6E2D8] text-sm font-medium text-[#141413] rounded-lg hover:bg-[#F2EFE9] cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="px-4 py-2 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] cursor-pointer"
            >
              Create Account
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAccount}
            className="px-4 py-2 bg-white border border-[#E6E2D8] text-sm font-medium text-[#141413] rounded-lg hover:bg-[#F2EFE9] cursor-pointer shrink-0"
          >
            Manage Account
          </button>
        )}
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-[#E6E2D8] rounded-2xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-[#F2EFE9] border border-[#E6E2D8] flex items-center justify-center text-[#57534E] mx-auto mb-4">
            <ShoppingBag className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl font-medium text-[#141413] mb-2">
            No orders yet
          </h2>
          <p className="text-sm text-[#57534E] max-w-md mx-auto mb-6">
            {user
              ? 'When you place an order, you can track progress and download receipts here.'
              : 'Orders stay saved on this device. Sign in to sync them across devices.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'shop' })}
            className="px-6 py-3 bg-[#141413] text-white text-sm font-medium rounded-lg hover:bg-[#292926] cursor-pointer"
          >
            Shop Now
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isExpanded = expandedOrderId === order.id;
            const lineItems = order.items ?? orderItemsMap[order.id] ?? [];
            const paymentLabel =
              order.paymentMethod === 'cod'
                ? 'Cash on Delivery'
                : order.paymentMethod === 'razorpay'
                  ? order.paymentStatus === 'paid'
                    ? 'Razorpay · Paid'
                    : 'Razorpay Checkout'
                  : order.paymentMethod === 'stripe'
                    ? order.paymentStatus === 'paid'
                      ? 'Stripe · Paid'
                      : 'Stripe Checkout'
                    : `Card${order.cardLast4 ? ` ···· ${order.cardLast4}` : ''}`;

            return (
              <div
                key={order.id}
                className="bg-white border border-[#E6E2D8] rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => void handleToggleOrder(order)}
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[#57534E]">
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
                        {order.giftMessage && (
                          <p className="mt-2 inline-flex items-start gap-1.5 text-[#141413] italic bg-white border border-[#E6E2D8] rounded-lg px-2.5 py-1.5">
                            <Gift className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>&ldquo;{order.giftMessage}&rdquo;</span>
                          </p>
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
                          {paymentLabel} · {order.deliverySpeed === 'express' ? 'Express' : 'Standard'}
                        </p>
                        {order.razorpayPaymentId && (
                          <p className="font-mono-tabular text-[11px] mt-0.5">
                            Ref: {order.razorpayPaymentId}
                          </p>
                        )}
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
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Track &amp; Manage</span>
                      </button>
                      {lineItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onReorder(lineItems)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E6E2D8] text-[#141413] rounded-lg text-xs font-medium hover:bg-[#F2EFE9] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reorder Items</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => downloadOrderReceipt(order, lineItems)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E6E2D8] text-[#141413] rounded-lg text-xs font-medium hover:bg-[#F2EFE9] cursor-pointer"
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
    </section>
  );
};
