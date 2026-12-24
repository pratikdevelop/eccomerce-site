import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Webhook,
  XCircle,
} from 'lucide-react';
import { PlacedOrder } from '../services/storefrontDb';
import {
  getRazorpayWebhookEventDef,
  RAZORPAY_WEBHOOK_EVENTS,
  RAZORPAY_WEBHOOK_URL,
  RazorpayWebhookCategory,
  RazorpayWebhookEventName,
  WebhookDeliveryOutcome,
  WebhookDeliveryRecord,
  WebhookEventsFeedResponse,
  WebhookSimulationResponse,
} from '../utils/razorpayWebhooks';

interface RazorpayWebhookTabProps {
  orders: PlacedOrder[];
  razorpayWebhookConfigured: boolean;
  getAdminIdToken?: () => Promise<string | null>;
}

const CATEGORY_ORDER: RazorpayWebhookCategory[] = [
  'Payment',
  'Order',
  'Refund',
  'Subscription',
];

function generateShortSuffix(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < 10; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function getOutcomeBadgeClass(outcome: WebhookDeliveryOutcome): string {
  switch (outcome) {
    case 'processed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'acknowledged':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'rejected':
      return 'bg-red-50 text-red-800 border-red-200';
    default:
      return 'bg-[#F2EFE9] text-[#57534E] border-[#E6E2D8]';
  }
}

export const RazorpayWebhookTab: React.FC<RazorpayWebhookTabProps> = ({
  orders,
  razorpayWebhookConfigured,
  getAdminIdToken,
}) => {
  const [selectedEvent, setSelectedEvent] =
    useState<RazorpayWebhookEventName>('payment.captured');
  const [orderId, setOrderId] = useState(() => `order_Sim${generateShortSuffix()}`);
  const [paymentId, setPaymentId] = useState(() => `pay_Sim${generateShortSuffix()}`);
  const [subscriptionId, setSubscriptionId] = useState(() => `sub_Sim${generateShortSuffix()}`);
  const [refundId, setRefundId] = useState(() => `rfnd_Sim${generateShortSuffix()}`);
  const [amountInr, setAmountInr] = useState('4999');
  const [forceInvalidSignature, setForceInvalidSignature] = useState(false);

  const [copiedUrl, setCopiedUrl] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<WebhookSimulationResponse | null>(null);

  const [loadingEvents, setLoadingEvents] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [secretConfigured, setSecretConfigured] = useState(razorpayWebhookConfigured);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryRecord[]>([]);
  const [expandedDeliveryId, setExpandedDeliveryId] = useState<string | null>(null);

  const selectedDef = useMemo(
    () => getRazorpayWebhookEventDef(selectedEvent) ?? RAZORPAY_WEBHOOK_EVENTS[0],
    [selectedEvent]
  );

  const razorpayOrders = useMemo(
    () => orders.filter((order) => Boolean(order.razorpayOrderId)),
    [orders]
  );

  const groupedEvents = useMemo(
    () =>
      CATEGORY_ORDER.map((category) => ({
        category,
        events: RAZORPAY_WEBHOOK_EVENTS.filter((item) => item.category === category),
      })).filter((group) => group.events.length > 0),
    []
  );

  const fetchDeliveries = useCallback(async () => {
    if (!getAdminIdToken) {
      setFeedError('Sign in with your admin account to view server webhook activity.');
      return;
    }
    setLoadingEvents(true);
    setFeedError(null);
    try {
      const token = await getAdminIdToken();
      if (!token) {
        setFeedError('Admin session token is unavailable. Please sign in again.');
        return;
      }
      const res = await fetch('/api/admin/razorpay/webhook-events', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = (await res.json().catch(() => null)) as
        | (WebhookEventsFeedResponse & { error?: string })
        | null;
      if (!res.ok || !data) {
        throw new Error(data?.error || `Unable to load webhook log (HTTP ${res.status}).`);
      }
      setSecretConfigured(Boolean(data.webhookSecretConfigured));
      setVerifiedCount(Number(data.verifiedCount || 0));
      setDeliveries(Array.isArray(data.events) ? data.events : []);
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Unable to load webhook log.');
    } finally {
      setLoadingEvents(false);
    }
  }, [getAdminIdToken]);

  useEffect(() => {
    void fetchDeliveries();
  }, [fetchDeliveries]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(RAZORPAY_WEBHOOK_URL);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(false);
    }
  };

  const handleRandomizeIds = () => {
    setOrderId(`order_Sim${generateShortSuffix()}`);
    setPaymentId(`pay_Sim${generateShortSuffix()}`);
    setSubscriptionId(`sub_Sim${generateShortSuffix()}`);
    setRefundId(`rfnd_Sim${generateShortSuffix()}`);
  };

  const handleSelectExistingOrder = (razorpayOrderId: string) => {
    if (!razorpayOrderId) return;
    setOrderId(razorpayOrderId);
    const matched = razorpayOrders.find((order) => order.razorpayOrderId === razorpayOrderId);
    if (matched) {
      const approxInr = Math.max(1, Math.round(matched.total * 84));
      setAmountInr(String(approxInr));
    }
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!getAdminIdToken) {
      setSendError('Sign in with your admin account to run webhook simulations.');
      return;
    }

    setSending(true);
    setSendError(null);
    try {
      const token = await getAdminIdToken();
      if (!token) {
        throw new Error('Admin session token is unavailable. Please sign in again.');
      }

      const parsedAmount = Number(amountInr);
      const res = await fetch('/api/admin/razorpay/simulate-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          event: selectedEvent,
          orderId: orderId.trim(),
          paymentId: paymentId.trim(),
          subscriptionId: subscriptionId.trim(),
          refundId: refundId.trim(),
          amountInr: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 4999,
          forceInvalidSignature,
        }),
      });

      const data = (await res.json().catch(() => null)) as
        | (WebhookSimulationResponse & { error?: string })
        | null;

      if (!data) {
        throw new Error(`Simulation request returned an empty response (HTTP ${res.status}).`);
      }

      if (res.status === 401 || res.status === 403 || res.status === 429) {
        throw new Error(data.error || `Request denied (HTTP ${res.status}).`);
      }

      if (!res.ok && !data.eventRecord) {
        throw new Error(data.error || `Simulation failed (HTTP ${res.status}).`);
      }

      setLatestResult(data);
      setSecretConfigured(data.signingMode === 'server_secret');
      setDeliveries((prev) => [
        data.eventRecord,
        ...prev.filter((item) => item.id !== data.eventRecord.id).slice(0, 49),
      ]);
      if (data.outcome === 'processed') {
        void fetchDeliveries();
      }
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Unable to simulate webhook event.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div className="bg-white border border-[#E6E2D8] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Webhook className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
            <h3 className="font-display text-lg font-medium text-[#141413]">
              Razorpay Webhook Simulator
            </h3>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 border rounded ${
                secretConfigured
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {secretConfigured ? (
                <>
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  <span>Server Secret Active</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                  <span>Preview Mode (Ephemeral Key)</span>
                </>
              )}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
            <span className="truncate font-mono bg-[#FAF9F6] border border-[#E6E2D8] rounded px-2 py-1 text-[#141413]">
              {RAZORPAY_WEBHOOK_URL}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E6E2D8] rounded text-xs font-medium text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy URL</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0 border-t lg:border-t-0 lg:border-l border-[#E6E2D8] pt-3 lg:pt-0 lg:pl-5">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#57534E]">Verified Orders</p>
            <p className="font-mono-tabular text-xl font-semibold text-[#141413]">
              {verifiedCount}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#57534E]">Recent Events</p>
            <p className="font-mono-tabular text-xl font-semibold text-[#141413]">
              {deliveries.length}
            </p>
          </div>
        </div>
      </div>

      {/* Simulator Form */}
      <form
        onSubmit={(e) => void handleSimulate(e)}
        className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-base font-medium text-[#141413]">
              Dispatch Test Event (In-Process)
            </h4>
            <p className="text-xs text-[#57534E] mt-0.5">
              Signs the payload server-side with HMAC-SHA256 and runs it through the same handler
              used by your live Razorpay webhook.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRandomizeIds}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E6E2D8] rounded-lg text-xs font-medium text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Generate IDs</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="webhook-event-select"
              className="block text-xs font-medium text-[#141413] mb-1"
            >
              Webhook Event
            </label>
            <select
              id="webhook-event-select"
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value as RazorpayWebhookEventName)}
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
            >
              {groupedEvents.map((group) => (
                <optgroup key={group.category} label={group.category}>
                  {group.events.map((item) => (
                    <option key={item.event} value={item.event}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="text-[11px] text-[#57534E] mt-1">{selectedDef.description}</p>
          </div>

          <div>
            <label
              htmlFor="webhook-amount-inr"
              className="block text-xs font-medium text-[#141413] mb-1"
            >
              Amount (INR)
            </label>
            <input
              id="webhook-amount-inr"
              type="number"
              min="1"
              max="500000"
              step="0.01"
              value={amountInr}
              onChange={(e) => setAmountInr(e.target.value)}
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono-tabular text-[#141413] focus:outline-none focus:border-[#141413]"
            />
            {razorpayOrders.length > 0 && (
              <div className="mt-1.5 flex items-center gap-2">
                <label
                  htmlFor="webhook-existing-order"
                  className="text-[11px] text-[#57534E] whitespace-nowrap"
                >
                  Fill from order:
                </label>
                <select
                  id="webhook-existing-order"
                  defaultValue=""
                  onChange={(e) => handleSelectExistingOrder(e.target.value)}
                  className="flex-1 min-w-0 px-2 py-1 bg-[#FAF9F6] border border-[#E6E2D8] rounded text-[11px] font-mono text-[#141413] cursor-pointer"
                >
                  <option value="">Choose Razorpay order...</option>
                  {razorpayOrders.map((order) => (
                    <option key={order.id} value={order.razorpayOrderId}>
                      #{order.orderNumber} ({order.razorpayOrderId})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="webhook-order-id"
              className="block text-xs font-medium text-[#141413] mb-1"
            >
              Razorpay Order ID
            </label>
            <input
              id="webhook-order-id"
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="order_Sim12345"
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label
              htmlFor="webhook-payment-id"
              className="block text-xs font-medium text-[#141413] mb-1"
            >
              Razorpay Payment ID
            </label>
            <input
              id="webhook-payment-id"
              type="text"
              value={paymentId}
              onChange={(e) => setPaymentId(e.target.value)}
              placeholder="pay_Sim12345"
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          {selectedDef.requiresSubscriptionId && (
            <div>
              <label
                htmlFor="webhook-sub-id"
                className="block text-xs font-medium text-[#141413] mb-1"
              >
                Subscription ID
              </label>
              <input
                id="webhook-sub-id"
                type="text"
                value={subscriptionId}
                onChange={(e) => setSubscriptionId(e.target.value)}
                placeholder="sub_Sim12345"
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
          )}

          {selectedDef.requiresRefundId && (
            <div>
              <label
                htmlFor="webhook-refund-id"
                className="block text-xs font-medium text-[#141413] mb-1"
              >
                Refund ID
              </label>
              <input
                id="webhook-refund-id"
                type="text"
                value={refundId}
                onChange={(e) => setRefundId(e.target.value)}
                placeholder="rfnd_Sim12345"
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#E6E2D8]">
          <label className="inline-flex items-center gap-2 text-xs text-[#141413] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={forceInvalidSignature}
              onChange={(e) => setForceInvalidSignature(e.target.checked)}
              className="rounded border-[#E6E2D8] text-[#141413] focus:ring-[#141413]"
            />
            <span>Test invalid HMAC signature (verify HTTP 400 rejection)</span>
          </label>

          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{sending ? 'Sending...' : 'Send Test Webhook'}</span>
          </button>
        </div>

        {sendError && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
          >
            {sendError}
          </div>
        )}
      </form>

      {/* Latest Result */}
      {latestResult && (
        <div className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {latestResult.signatureValid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              ) : (
                <XCircle className="w-4 h-4 text-red-700" aria-hidden="true" />
              )}
              <h4 className="font-display text-base font-medium text-[#141413]">
                Latest Simulation Response
              </h4>
              <span
                className={`text-[11px] font-mono-tabular font-semibold px-2 py-0.5 border rounded ${
                  latestResult.httpStatus === 200
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-red-50 text-red-800 border-red-200'
                }`}
              >
                HTTP {latestResult.httpStatus}
              </span>
              <span
                className={`text-[11px] uppercase tracking-wider font-medium px-2 py-0.5 border rounded ${getOutcomeBadgeClass(
                  latestResult.outcome
                )}`}
              >
                {latestResult.outcome}
              </span>
            </div>
            <span className="text-[11px] text-[#57534E] font-mono">
              HMAC: {latestResult.signaturePreview}
            </span>
          </div>

          <p className="text-xs text-[#57534E]">
            {latestResult.summary} · Signed using{' '}
            <span className="font-medium text-[#141413]">
              {latestResult.signingMode === 'server_secret'
                ? 'configured RAZORPAY_WEBHOOK_SECRET'
                : 'temporary ephemeral preview key'}
            </span>
            .
          </p>

          <pre className="bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg p-3.5 text-[11px] font-mono text-[#141413] overflow-x-auto max-h-64">
            <code>{JSON.stringify(latestResult.payload, null, 2)}</code>
          </pre>
        </div>
      )}

      {/* Recent Deliveries */}
      <div className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs uppercase tracking-wider font-semibold text-[#57534E]">
              Recent Webhook Deliveries ({deliveries.length})
            </h4>
            <p className="text-[11px] text-[#57534E] mt-0.5">
              In-memory log of the last 50 live and simulated events received by this server.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingEvents}
            onClick={() => void fetchDeliveries()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E6E2D8] rounded-lg text-xs font-medium text-[#141413] hover:bg-[#F2EFE9] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingEvents ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {feedError && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
          >
            {feedError}
          </div>
        )}

        {deliveries.length === 0 ? (
          <p className="text-xs text-[#57534E] py-4">
            No webhook events logged yet. Run a simulation above to verify signature handling and
            event parsing.
          </p>
        ) : (
          <ul className="divide-y divide-[#E6E2D8]">
            {deliveries.map((entry) => {
              const isExpanded = expandedDeliveryId === entry.id;
              return (
                <li key={entry.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        className={`text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded border ${
                          entry.source === 'live'
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-[#F2EFE9] text-[#141413] border-[#E6E2D8]'
                        }`}
                      >
                        {entry.source === 'live' ? 'LIVE' : 'TEST'}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#141413]">
                        {entry.event}
                      </span>
                      <span
                        className={`text-[10px] uppercase tracking-wider font-medium px-1.5 py-0.5 border rounded ${getOutcomeBadgeClass(
                          entry.outcome
                        )}`}
                      >
                        {entry.outcome} · {entry.statusCode}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-[#57534E]">
                      <span className="font-mono-tabular">
                        {new Date(entry.receivedAt).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                      {entry.payload && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDeliveryId((curr) => (curr === entry.id ? null : entry.id))
                          }
                          className="inline-flex items-center gap-1 text-[#141413] hover:text-[#B45309] font-medium cursor-pointer"
                        >
                          <span>{isExpanded ? 'Hide JSON' : 'Payload'}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#57534E]">
                    {entry.summary}
                    {entry.orderId ? ` · Order ${entry.orderId}` : ''}
                    {entry.paymentId ? ` · Payment ${entry.paymentId}` : ''}
                    {entry.subscriptionId ? ` · Sub ${entry.subscriptionId}` : ''}
                    {entry.refundId ? ` · Refund ${entry.refundId}` : ''}
                  </p>

                  {isExpanded && entry.payload && (
                    <pre className="bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg p-3 text-[11px] font-mono text-[#141413] overflow-x-auto max-h-56">
                      <code>{JSON.stringify(entry.payload, null, 2)}</code>
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
