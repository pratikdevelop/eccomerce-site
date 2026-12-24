import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  MapPin,
  Package,
  RotateCcw,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';
import { PlacedOrder } from '../services/storefrontDb';
import { CartItem, generateOrderReceiptText } from '../utils/cart';
import { FULFILLMENT_STATUS_LABELS, RETURN_REASONS } from '../utils/constants';
import {
  buildOrderTracking,
  formatTrackingTimestamp,
  TrackingStage,
} from '../utils/tracking';
import { ResilientImage } from './ResilientImage';

interface OrderTrackingModalProps {
  order: PlacedOrder | null;
  lineItems?: CartItem[];
  onClose: () => void;
  onRequestReturnOrCancel?: (
    order: PlacedOrder,
    action: 'cancelled' | 'return_requested',
    reason: string
  ) => Promise<void>;
}

function getStageIcon(id: TrackingStage['id']) {
  switch (id) {
    case 'confirmed':
      return ClipboardCheck;
    case 'payment_verified':
      return ShieldCheck;
    case 'preparing':
      return Package;
    case 'in_transit':
      return Truck;
    case 'delivered':
      return CheckCircle2;
  }
}

function downloadReceipt(order: PlacedOrder, items: CartItem[]) {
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

export const OrderTrackingModal: React.FC<OrderTrackingModalProps> = ({
  order,
  lineItems = [],
  onClose,
  onRequestReturnOrCancel,
}) => {
  const { formatPrice } = useCurrency();
  const [stageOverride, setStageOverride] = useState<number | undefined>(undefined);
  const [copiedTracking, setCopiedTracking] = useState(false);
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>(RETURN_REASONS[0]);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setStageOverride(undefined);
    setCopiedTracking(false);
    setShowReturnForm(false);
    setSelectedReason(RETURN_REASONS[0]);
    setActionError(null);
  }, [order?.id]);

  useEffect(() => {
    if (!order) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [order, onClose]);

  if (!order) {
    return null;
  }

  const items = lineItems.length > 0 ? lineItems : order.items ?? [];
  const effectiveStatus = order.fulfillmentStatus ?? 'confirmed';
  const tracking = buildOrderTracking(
    {
      ...order,
      fulfillmentStatus: effectiveStatus,
      trackingNumber: order.trackingNumber,
    },
    { stageOverride }
  );
  const canCancel =
    effectiveStatus === 'confirmed' ||
    effectiveStatus === 'payment_verified' ||
    effectiveStatus === 'preparing';
  const canReturn = effectiveStatus === 'in_transit' || effectiveStatus === 'delivered';
  const targetAction: 'cancelled' | 'return_requested' = canCancel
    ? 'cancelled'
    : 'return_requested';
  const showReturnOrCancelOption = Boolean(onRequestReturnOrCancel && (canCancel || canReturn));

  const paymentSummary =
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

  const handleCopyTracking = () => {
    const finishCopied = () => {
      setCopiedTracking(true);
      window.setTimeout(() => setCopiedTracking(false), 1800);
    };
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(tracking.trackingNumber).then(finishCopied).catch(finishCopied);
    } else {
      finishCopied();
    }
  };

  const handlePreviewNext = () => {
    setStageOverride((prev) => {
      const current = prev ?? tracking.currentStageIndex;
      return current >= 4 ? 0 : current + 1;
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#141413]/50 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tracking-modal-title"
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white border border-[#E6E2D8] rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-[#E6E2D8] px-6 sm:px-8 py-5 flex items-start justify-between gap-4">
          <div>
            <p className="font-mono-tabular text-xs uppercase tracking-wider text-[#B45309] mb-1">
              Order #{order.orderNumber}
            </p>
            <h2
              id="tracking-modal-title"
              className="font-display text-2xl font-medium text-[#141413]"
            >
              Tracking &amp; Fulfillment
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tracking"
            className="w-9 h-9 rounded-lg bg-[#FAF9F6] border border-[#E6E2D8] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-7">
          {/* Status Summary Strip */}
          <div className="bg-[#FAF9F6] border border-[#E6E2D8] rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-[#57534E] uppercase tracking-wider mb-1">Current Status</p>
                <p className="text-sm font-semibold text-[#141413]">
                  {effectiveStatus === 'cancelled' ||
                  effectiveStatus === 'return_requested' ||
                  effectiveStatus === 'returned'
                    ? FULFILLMENT_STATUS_LABELS[effectiveStatus]
                    : tracking.currentStageLabel}
                </p>
                {order.returnReason && (
                  <p className="text-[11px] text-[#B45309] mt-0.5">
                    Reason: {order.returnReason}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[#57534E] uppercase tracking-wider mb-1">Estimated Arrival</p>
                <p className="text-sm font-semibold text-[#141413]">
                  {tracking.estimatedDeliveryDate}
                </p>
              </div>
              <div>
                <p className="text-[#57534E] uppercase tracking-wider mb-1">Carrier &amp; Ref</p>
                <p className="text-sm font-medium text-[#141413]">{tracking.carrier}</p>
                <button
                  type="button"
                  onClick={handleCopyTracking}
                  className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#B45309] hover:underline mt-0.5 cursor-pointer"
                >
                  <span>{tracking.trackingNumber}</span>
                  {copiedTracking ? (
                    <Check className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span className="sr-only">Copy tracking number</span>
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            <div>
              <div className="h-2 w-full bg-[#E6E2D8] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#141413] transition-all duration-300"
                  style={{ width: `${tracking.progressPercent}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-[11px] text-[#57534E]">
                <span className="font-mono-tabular">
                  {tracking.progressPercent}% complete · {paymentSummary}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePreviewNext}
                    className="font-medium text-[#B45309] hover:underline cursor-pointer"
                  >
                    {tracking.currentStageIndex >= 4 ? 'Restart preview' : 'Preview next stage'}
                  </button>
                  {stageOverride !== undefined && (
                    <button
                      type="button"
                      onClick={() => setStageOverride(undefined)}
                      className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#141413] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Live status</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 5-Stage Vertical Timeline */}
          <div>
            <h3 className="font-sans text-xs uppercase tracking-widest text-[#57534E] font-semibold mb-4">
              Fulfillment Timeline
            </h3>
            <ol className="relative space-y-5 pl-2">
              {tracking.stages.map((stage, idx) => {
                const Icon = getStageIcon(stage.id);
                const isLast = idx === tracking.stages.length - 1;
                const isCompleted = stage.state === 'completed';
                const isCurrent = stage.state === 'current';
                return (
                  <li key={stage.id} className="relative flex items-start gap-4">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-[17px] top-9 -bottom-5 w-0.5 ${
                          isCompleted ? 'bg-[#141413]' : 'bg-[#E6E2D8]'
                        }`}
                      />
                    )}
                    <div
                      className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                        isCompleted
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : isCurrent
                            ? 'bg-[#B45309] text-white border-[#B45309] ring-4 ring-[#B45309]/15'
                            : 'bg-[#FAF9F6] text-[#57534E] border-[#E6E2D8]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="flex-1 pt-1 min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p
                          className={`text-sm font-semibold ${
                            stage.state === 'upcoming' ? 'text-[#57534E]' : 'text-[#141413]'
                          }`}
                        >
                          {stage.label}
                          {isCurrent && (
                            <span className="ml-2 text-[11px] font-medium text-[#B45309]">
                              Current
                            </span>
                          )}
                        </p>
                        <span className="font-mono-tabular text-[11px] text-[#57534E]">
                          {stage.state === 'upcoming' ? 'Pending' : formatTrackingTimestamp(stage.timestampMs)}
                        </span>
                      </div>
                      <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                        {stage.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Destination & Items */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-[#E6E2D8]">
            <div className="space-y-1.5 text-xs">
              <p className="inline-flex items-center gap-1.5 uppercase tracking-wider text-[#57534E] font-semibold mb-1">
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Shipping Destination</span>
              </p>
              <p className="text-sm font-medium text-[#141413]">{order.customerName}</p>
              <p className="text-[#57534E]">{order.shippingAddress}</p>
              <p className="text-[#57534E]">
                {order.city} {order.postalCode}
              </p>
              <p className="text-[#57534E]">{order.customerEmail}</p>
              {order.phone && <p className="text-[#57534E]">{order.phone}</p>}
              {order.deliveryNotes && (
                <p className="text-[#57534E] pt-1">Note: {order.deliveryNotes}</p>
              )}
              {order.giftMessage && (
                <p className="text-[#141413] italic bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg px-3 py-2 mt-2">
                  Gift note: &ldquo;{order.giftMessage}&rdquo;
                </p>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <p className="uppercase tracking-wider text-[#57534E] font-semibold mb-1">
                Order Summary
              </p>
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal ({order.itemCount} item{order.itemCount === 1 ? '' : 's'})</span>
                <span className="font-mono-tabular text-[#141413]">
                  {formatPrice(order.subtotal)}
                </span>
              </div>
              {order.discount && order.discount > 0 ? (
                <div className="flex justify-between text-emerald-700">
                  <span>Promo ({order.promoCode || 'Discount'})</span>
                  <span className="font-mono-tabular">-{formatPrice(order.discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-[#57534E]">
                <span>Shipping ({order.deliverySpeed === 'express' ? 'Express' : 'Standard'})</span>
                <span className="font-mono-tabular text-[#141413]">
                  {order.shippingFee === 0 ? 'Free' : formatPrice(order.shippingFee)}
                </span>
              </div>
              {typeof order.tax === 'number' && order.tax > 0 && (
                <div className="flex justify-between text-[#57534E]">
                  <span>Estimated Tax</span>
                  <span className="font-mono-tabular text-[#141413]">
                    {formatPrice(order.tax)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-semibold text-[#141413] pt-2 border-t border-[#E6E2D8]">
                <span>Total</span>
                <span className="font-mono-tabular">{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>

          {items.length > 0 && (
            <div className="pt-5 border-t border-[#E6E2D8]">
              <p className="text-xs uppercase tracking-wider text-[#57534E] font-semibold mb-3">
                Items in Shipment
              </p>
              <ul className="divide-y divide-[#E6E2D8] border border-[#E6E2D8] rounded-xl px-4 bg-[#FAF9F6]">
                {items.map((item) => (
                  <li
                    key={`${item.productId}::${item.variantLabel || 'default'}`}
                    className="py-3 flex items-center gap-3.5"
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#F2EFE9] border border-[#E6E2D8] overflow-hidden shrink-0">
                      <ResilientImage src={item.image} alt={item.title} fit="contain" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[#141413] truncate">{item.title}</p>
                      {item.variantLabel && (
                        <p className="text-[11px] font-medium text-[#B45309] truncate">
                          {item.variantLabel}
                        </p>
                      )}
                      <p className="font-mono-tabular text-[11px] text-[#57534E]">
                        Qty {item.quantity} · {formatPrice(item.price)}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#141413]">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Cancel Order / Request Return inline panel */}
          {showReturnOrCancelOption && showReturnForm && (
            <div className="p-5 bg-[#FAF9F6] border border-[#B45309]/30 rounded-xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#141413]">
                  {canCancel ? 'Cancel This Order' : 'Request a Return'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowReturnForm(false)}
                  className="text-xs text-[#57534E] hover:text-[#141413] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div>
                <label
                  htmlFor="return-reason-select"
                  className="block text-xs font-medium text-[#141413] mb-1"
                >
                  Reason
                </label>
                <select
                  id="return-reason-select"
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E6E2D8] rounded-lg text-xs text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              {actionError && <p className="text-xs text-red-700">{actionError}</p>}
              <button
                type="button"
                disabled={submittingAction}
                onClick={() => {
                  if (!onRequestReturnOrCancel) return;
                  setSubmittingAction(true);
                  setActionError(null);
                  void onRequestReturnOrCancel(order, targetAction, selectedReason)
                    .then(() => {
                      setShowReturnForm(false);
                    })
                    .catch((err) => {
                      setActionError(
                        err instanceof Error ? err.message : 'Could not submit your request.'
                      );
                    })
                    .finally(() => setSubmittingAction(false));
                }}
                className="px-4 py-2 bg-[#B45309] text-white text-xs font-medium rounded-lg hover:bg-[#92400E] cursor-pointer disabled:opacity-50"
              >
                {submittingAction
                  ? 'Submitting...'
                  : canCancel
                    ? 'Confirm Cancellation'
                    : 'Submit Return Request'}
              </button>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E6E2D8]">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => downloadReceipt(order, items)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E6E2D8] rounded-lg text-xs font-medium text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Receipt</span>
              </button>
              {showReturnOrCancelOption && !showReturnForm && (
                <button
                  type="button"
                  onClick={() => setShowReturnForm(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#B45309]/40 rounded-lg text-xs font-medium text-[#B45309] hover:bg-amber-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{canCancel ? 'Cancel Order' : 'Request Return'}</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
