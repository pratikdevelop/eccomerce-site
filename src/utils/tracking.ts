import { DeliverySpeed } from './cart';
import { FulfillmentStatus } from './constants';

export interface TrackingStage {
  id: 'confirmed' | 'payment_verified' | 'preparing' | 'in_transit' | 'delivered';
  label: string;
  description: string;
  timestampMs: number;
  state: 'completed' | 'current' | 'upcoming';
}

export interface OrderTrackingDetails {
  trackingNumber: string;
  carrier: string;
  currentStageIndex: number;
  currentStageLabel: string;
  estimatedDeliveryDate: string;
  isDelivered: boolean;
  progressPercent: number;
  stages: TrackingStage[];
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function generateTrackingNumber(orderNumber: string): string {
  const cleaned = orderNumber.replace(/^VSP-/, '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const suffix = String(hashString(orderNumber) % 9000 + 1000);
  return `VSP-TRK-${cleaned || '0000'}-${suffix}`;
}

export function getCarrierName(deliverySpeed?: DeliverySpeed): string {
  return deliverySpeed === 'express' ? 'Velorie Express Courier' : 'Velorie Standard Courier';
}

export function formatShortDate(timestampMs: number): string {
  return new Date(timestampMs).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTrackingTimestamp(timestampMs: number): string {
  return new Date(timestampMs).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function buildOrderTracking(
  order: {
    orderNumber: string;
    createdAtMs: number;
    deliverySpeed?: DeliverySpeed;
    paymentMethod: 'card' | 'cod' | 'razorpay' | 'stripe';
    paymentStatus?: 'paid' | 'pending' | 'simulated';
    fulfillmentStatus?: FulfillmentStatus;
    trackingNumber?: string;
  },
  options?: { nowMs?: number; stageOverride?: number }
): OrderTrackingDetails {
  const nowMs = options?.nowMs ?? Date.now();
  const isExpress = order.deliverySpeed === 'express';
  const elapsedMs = Math.max(0, nowMs - order.createdAtMs);

  // Elapsed-time progression mirrors real fulfillment cadence when no admin status is set
  const prepThreshold = isExpress ? 2 * HOUR_MS : 6 * HOUR_MS;
  const transitThreshold = isExpress ? 12 * HOUR_MS : 36 * HOUR_MS;
  const deliveredThreshold = isExpress ? 48 * HOUR_MS : 5 * DAY_MS;

  const statusToIndex: Partial<Record<FulfillmentStatus, number>> = {
    confirmed: 0,
    payment_verified: 1,
    preparing: 2,
    in_transit: 3,
    delivered: 4,
    return_requested: 4,
    returned: 4,
    cancelled: 0,
  };

  let naturalIndex = 1;
  if (order.fulfillmentStatus && statusToIndex[order.fulfillmentStatus] !== undefined) {
    naturalIndex = statusToIndex[order.fulfillmentStatus] as number;
  } else if (elapsedMs >= deliveredThreshold) {
    naturalIndex = 4;
  } else if (elapsedMs >= transitThreshold) {
    naturalIndex = 3;
  } else if (elapsedMs >= prepThreshold) {
    naturalIndex = 2;
  }

  const currentStageIndex =
    typeof options?.stageOverride === 'number'
      ? Math.max(0, Math.min(4, Math.floor(options.stageOverride)))
      : naturalIndex;

  const paymentLabel =
    order.paymentMethod === 'cod'
      ? 'Payment on Delivery Scheduled'
      : order.paymentMethod === 'razorpay' && order.paymentStatus === 'paid'
        ? 'Payment Verified via Razorpay'
        : order.paymentMethod === 'stripe' && order.paymentStatus === 'paid'
          ? 'Payment Verified via Stripe'
          : 'Payment Authorized';

  const paymentDescription =
    order.paymentMethod === 'cod'
      ? 'Cash payment will be collected when your parcel arrives.'
      : order.paymentMethod === 'razorpay' && order.paymentStatus === 'paid'
        ? 'Razorpay verified your payment signature securely and released the order for fulfillment.'
        : order.paymentMethod === 'stripe' && order.paymentStatus === 'paid'
          ? 'Stripe confirmed your charge securely and released the order for fulfillment.'
          : 'Checkout details were recorded and queued for studio preparation.';

  const defs: Array<{
    id: TrackingStage['id'];
    label: string;
    description: string;
    offsetMs: number;
  }> = [
    {
      id: 'confirmed',
      label: 'Order Confirmed',
      description: `Order #${order.orderNumber} was received by Velorie.`,
      offsetMs: 0,
    },
    {
      id: 'payment_verified',
      label: paymentLabel,
      description: paymentDescription,
      offsetMs: 5 * 60 * 1000,
    },
    {
      id: 'preparing',
      label: 'Preparing Shipment',
      description: 'Objects are being inspected, wrapped in protective tissue, and packed.',
      offsetMs: prepThreshold,
    },
    {
      id: 'in_transit',
      label: 'In Transit',
      description: `Handed off to ${getCarrierName(order.deliverySpeed)} and en route to your address.`,
      offsetMs: transitThreshold,
    },
    {
      id: 'delivered',
      label: 'Delivered',
      description: 'Package delivered to the shipping destination.',
      offsetMs: deliveredThreshold,
    },
  ];

  const stages: TrackingStage[] = defs.map((def, idx) => ({
    id: def.id,
    label: def.label,
    description: def.description,
    timestampMs: order.createdAtMs + def.offsetMs,
    state: idx < currentStageIndex ? 'completed' : idx === currentStageIndex ? 'current' : 'upcoming',
  }));

  const etaStart = order.createdAtMs + (isExpress ? DAY_MS : 3 * DAY_MS);
  const etaEnd = order.createdAtMs + (isExpress ? 2 * DAY_MS : 5 * DAY_MS);
  const estimatedDeliveryDate =
    currentStageIndex === 4
      ? `Delivered ${formatShortDate(order.createdAtMs + deliveredThreshold)}`
      : `${formatShortDate(etaStart)} – ${formatShortDate(etaEnd)}`;

  return {
    trackingNumber: order.trackingNumber?.trim() || generateTrackingNumber(order.orderNumber),
    carrier: getCarrierName(order.deliverySpeed),
    currentStageIndex,
    currentStageLabel:
      order.fulfillmentStatus === 'cancelled'
        ? 'Cancelled'
        : order.fulfillmentStatus === 'return_requested'
          ? 'Return Requested'
          : order.fulfillmentStatus === 'returned'
            ? 'Returned & Refunded'
            : stages[currentStageIndex].label,
    estimatedDeliveryDate:
      order.fulfillmentStatus === 'cancelled'
        ? 'Order cancelled'
        : estimatedDeliveryDate,
    isDelivered: currentStageIndex === 4 && order.fulfillmentStatus !== 'cancelled',
    progressPercent:
      order.fulfillmentStatus === 'cancelled'
        ? 0
        : Math.round((currentStageIndex / 4) * 100),
    stages,
  };
}
