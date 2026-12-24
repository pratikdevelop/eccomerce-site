export const RAZORPAY_WEBHOOK_URL =
  'https://velorie-alpha.vercel.app/api/payments/razorpay/webhook';

export type RazorpayWebhookCategory = 'Payment' | 'Order' | 'Refund' | 'Subscription';

export type RazorpayWebhookEventName =
  | 'payment.captured'
  | 'order.paid'
  | 'payment.authorized'
  | 'payment.failed'
  | 'refund.processed'
  | 'refund.failed'
  | 'subscription.activated'
  | 'subscription.charged'
  | 'subscription.paused'
  | 'subscription.cancelled';

export type WebhookDeliveryOutcome = 'processed' | 'acknowledged' | 'ignored' | 'rejected';

export interface RazorpayWebhookEventDefinition {
  event: RazorpayWebhookEventName;
  category: RazorpayWebhookCategory;
  label: string;
  description: string;
  recordsPaymentVerification: boolean;
  requiresSubscriptionId: boolean;
  requiresRefundId: boolean;
}

export const RAZORPAY_WEBHOOK_EVENTS: readonly RazorpayWebhookEventDefinition[] = [
  {
    event: 'payment.captured',
    category: 'Payment',
    label: 'payment.captured',
    description: 'Marks the Razorpay order as verified in server memory once captured.',
    recordsPaymentVerification: true,
    requiresSubscriptionId: false,
    requiresRefundId: false,
  },
  {
    event: 'order.paid',
    category: 'Order',
    label: 'order.paid',
    description: 'Records the paid order and payment ID in the verified payment map.',
    recordsPaymentVerification: true,
    requiresSubscriptionId: false,
    requiresRefundId: false,
  },
  {
    event: 'payment.authorized',
    category: 'Payment',
    label: 'payment.authorized',
    description: 'Validates signature and logs an authorized payment pending capture.',
    recordsPaymentVerification: false,
    requiresSubscriptionId: false,
    requiresRefundId: false,
  },
  {
    event: 'payment.failed',
    category: 'Payment',
    label: 'payment.failed',
    description: 'Logs a failed payment attempt with error metadata for troubleshooting.',
    recordsPaymentVerification: false,
    requiresSubscriptionId: false,
    requiresRefundId: false,
  },
  {
    event: 'refund.processed',
    category: 'Refund',
    label: 'refund.processed',
    description: 'Acknowledges a completed refund linked to an existing payment ID.',
    recordsPaymentVerification: false,
    requiresSubscriptionId: false,
    requiresRefundId: true,
  },
  {
    event: 'refund.failed',
    category: 'Refund',
    label: 'refund.failed',
    description: 'Acknowledges a failed refund event so support can review it.',
    recordsPaymentVerification: false,
    requiresSubscriptionId: false,
    requiresRefundId: true,
  },
  {
    event: 'subscription.activated',
    category: 'Subscription',
    label: 'subscription.activated',
    description: 'Tests HMAC handling for newly activated Razorpay subscriptions.',
    recordsPaymentVerification: false,
    requiresSubscriptionId: true,
    requiresRefundId: false,
  },
  {
    event: 'subscription.charged',
    category: 'Subscription',
    label: 'subscription.charged',
    description: 'Simulates a recurring subscription charge alongside its payment entity.',
    recordsPaymentVerification: false,
    requiresSubscriptionId: true,
    requiresRefundId: false,
  },
  {
    event: 'subscription.paused',
    category: 'Subscription',
    label: 'subscription.paused',
    description: 'Simulates a paused recurring subscription lifecycle notification.',
    recordsPaymentVerification: false,
    requiresSubscriptionId: true,
    requiresRefundId: false,
  },
  {
    event: 'subscription.cancelled',
    category: 'Subscription',
    label: 'subscription.cancelled',
    description: 'Simulates a cancelled recurring subscription webhook delivery.',
    recordsPaymentVerification: false,
    requiresSubscriptionId: true,
    requiresRefundId: false,
  },
];

const EVENT_LOOKUP = new Map<string, RazorpayWebhookEventDefinition>(
  RAZORPAY_WEBHOOK_EVENTS.map((def) => [def.event, def])
);

export function getRazorpayWebhookEventDef(
  eventName: string
): RazorpayWebhookEventDefinition | undefined {
  return EVENT_LOOKUP.get(eventName.trim());
}

export function isSupportedRazorpayEvent(eventName: string): eventName is RazorpayWebhookEventName {
  return EVENT_LOOKUP.has(eventName.trim());
}

export function sanitizeRazorpayEntityId(
  raw: unknown,
  prefix: 'order' | 'pay' | 'rfnd' | 'sub',
  fallbackSuffix: string
): string {
  const pattern = new RegExp(`^${prefix}_[a-zA-Z0-9]{4,32}$`);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (pattern.test(trimmed)) return trimmed;
  }
  const safeSuffix = fallbackSuffix.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) || 'SIM001';
  return `${prefix}_${safeSuffix}`;
}

export interface SampleWebhookPayloadInput {
  event: RazorpayWebhookEventName;
  orderId: string;
  paymentId: string;
  subscriptionId: string;
  refundId: string;
  amountInr: number;
  nowUnixSec?: number;
}

export function buildSampleRazorpayPayload(input: SampleWebhookPayloadInput): Record<string, unknown> {
  const nowSec = input.nowUnixSec ?? Math.floor(Date.now() / 1000);
  const clampedInr = Number.isFinite(input.amountInr)
    ? Math.max(1, Math.min(500000, Math.round(input.amountInr * 100) / 100))
    : 4999;
  const amountPaise = Math.round(clampedInr * 100);

  const contains: string[] = [];
  const payload: Record<string, unknown> = {};

  const isFailedPayment = input.event === 'payment.failed';
  const isAuthorized = input.event === 'payment.authorized';
  const paymentStatus = isFailedPayment
    ? 'failed'
    : isAuthorized
      ? 'authorized'
      : 'captured';

  if (
    input.event === 'payment.captured' ||
    input.event === 'payment.authorized' ||
    input.event === 'payment.failed' ||
    input.event === 'order.paid' ||
    input.event === 'subscription.charged'
  ) {
    contains.push('payment');
    payload.payment = {
      entity: {
        id: input.paymentId,
        entity: 'payment',
        amount: amountPaise,
        currency: 'INR',
        status: paymentStatus,
        order_id: input.orderId,
        method: 'upi',
        captured: paymentStatus === 'captured',
        description: 'Velorie simulated webhook check',
        email: 'customer@example.com',
        created_at: nowSec,
        ...(isFailedPayment
          ? {
              error_code: 'BAD_REQUEST_ERROR',
              error_description: 'Simulated payment failure for admin testing.',
            }
          : {}),
        notes: {
          simulated: 'true',
          storefront: 'Velorie',
        },
      },
    };
  }

  if (input.event === 'order.paid') {
    contains.push('order');
    payload.order = {
      entity: {
        id: input.orderId,
        entity: 'order',
        amount: amountPaise,
        amount_paid: amountPaise,
        amount_due: 0,
        currency: 'INR',
        receipt: `VSP-SIM-${String(nowSec).slice(-6)}`,
        status: 'paid',
        attempts: 1,
        created_at: nowSec,
      },
    };
  }

  if (input.event === 'refund.processed' || input.event === 'refund.failed') {
    contains.push('refund');
    payload.refund = {
      entity: {
        id: input.refundId,
        entity: 'refund',
        amount: amountPaise,
        currency: 'INR',
        payment_id: input.paymentId,
        status: input.event === 'refund.processed' ? 'processed' : 'failed',
        speed_requested: 'normal',
        created_at: nowSec,
        notes: {
          simulated: 'true',
        },
      },
    };
  }

  if (input.event.startsWith('subscription.')) {
    contains.push('subscription');
    const subStatusMap: Record<string, string> = {
      'subscription.activated': 'active',
      'subscription.charged': 'active',
      'subscription.paused': 'paused',
      'subscription.cancelled': 'cancelled',
    };
    payload.subscription = {
      entity: {
        id: input.subscriptionId,
        entity: 'subscription',
        plan_id: 'plan_velorie_sim',
        status: subStatusMap[input.event] ?? 'active',
        current_start: nowSec,
        current_end: nowSec + 30 * 24 * 60 * 60,
        quantity: 1,
        charge_at: nowSec + 30 * 24 * 60 * 60,
        created_at: nowSec,
        notes: {
          simulated: 'true',
          storefront: 'Velorie',
        },
      },
    };
  }

  return {
    entity: 'event',
    account_id: 'acc_velorie_sim',
    event: input.event,
    contains,
    payload,
    created_at: nowSec,
  };
}

export interface WebhookDeliveryRecord {
  id: string;
  source: 'live' | 'simulated';
  event: string;
  statusCode: number;
  outcome: WebhookDeliveryOutcome;
  summary: string;
  orderId?: string;
  paymentId?: string;
  subscriptionId?: string;
  refundId?: string;
  signatureValid: boolean;
  signaturePreview: string;
  signingMode: 'server_secret' | 'ephemeral_preview' | 'none';
  receivedAt: number;
  payload: Record<string, unknown> | null;
}

export interface WebhookSimulationResponse {
  ok: boolean;
  httpStatus: number;
  signatureValid: boolean;
  signingMode: 'server_secret' | 'ephemeral_preview';
  signaturePreview: string;
  outcome: WebhookDeliveryOutcome;
  summary: string;
  eventRecord: WebhookDeliveryRecord;
  payload: Record<string, unknown>;
}

export interface WebhookEventsFeedResponse {
  webhookSecretConfigured: boolean;
  razorpayConfigured: boolean;
  verifiedCount: number;
  events: WebhookDeliveryRecord[];
}
