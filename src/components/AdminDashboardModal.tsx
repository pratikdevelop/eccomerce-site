import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
  Tag,
  Trash2,
  Webhook,
  X,
} from 'lucide-react';
import { RazorpayWebhookTab } from './RazorpayWebhookTab';
import { useCurrency } from '../context/CurrencyContext';
import { PlacedOrder } from '../services/storefrontDb';
import { CustomPromoCode, PROMO_CODES } from '../utils/cart';
import {
  FULFILLMENT_STATUS_LABELS,
  FULFILLMENT_STATUS_LIST,
  FulfillmentStatus,
} from '../utils/constants';

interface AdminDashboardModalProps {
  isOpen: boolean;
  adminEmail: string;
  orders: PlacedOrder[];
  customPromos: CustomPromoCode[];
  onClose: () => void;
  onUpdateOrder: (
    order: PlacedOrder,
    updates: {
      fulfillmentStatus: FulfillmentStatus;
      trackingNumber: string;
    }
  ) => Promise<void>;
  onUpsertPromo: (promo: CustomPromoCode) => Promise<void>;
  onDeletePromo: (codeId: string) => Promise<void>;
  razorpayWebhookConfigured?: boolean;
  getAdminIdToken?: () => Promise<string | null>;
}

type AdminTab = 'overview' | 'orders' | 'promos' | 'webhooks';

function getStatusClassName(status: FulfillmentStatus): string {
  switch (status) {
    case 'delivered':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'in_transit':
    case 'preparing':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'return_requested':
      return 'bg-orange-50 text-orange-800 border-orange-200';
    case 'cancelled':
    case 'returned':
      return 'bg-red-50 text-red-800 border-red-200';
    default:
      return 'bg-[#F2EFE9] text-[#141413] border-[#E6E2D8]';
  }
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  adminEmail,
  orders,
  customPromos,
  onClose,
  onUpdateOrder,
  onUpsertPromo,
  onDeletePromo,
  razorpayWebhookConfigured = false,
  getAdminIdToken,
}) => {
  const { formatPrice } = useCurrency();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [statusDrafts, setStatusDrafts] = useState<Record<string, FulfillmentStatus>>({});
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [savedOrderId, setSavedOrderId] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);

  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed' | 'freeship'>('percent');
  const [promoValue, setPromoValue] = useState('15');
  const [promoMinSubtotal, setPromoMinSubtotal] = useState('0');
  const [promoDescription, setPromoDescription] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => o.fulfillmentStatus !== 'cancelled' && o.fulfillmentStatus !== 'returned'
    );
    const revenue = activeOrders.reduce((sum, o) => sum + o.total, 0);
    const avgOrderValue = activeOrders.length > 0 ? revenue / activeOrders.length : 0;
    const pendingReturns = orders.filter((o) => o.fulfillmentStatus === 'return_requested').length;
    const activePromosCount =
      PROMO_CODES.length + customPromos.filter((p) => p.active).length;

    const breakdown: Array<{ status: FulfillmentStatus; count: number }> = FULFILLMENT_STATUS_LIST.map(
      (status) => ({
        status,
        count: orders.filter((o) => (o.fulfillmentStatus ?? 'confirmed') === status).length,
      })
    ).filter((row) => row.count > 0);

    return {
      revenue,
      totalOrders: orders.length,
      avgOrderValue,
      pendingReturns,
      activePromosCount,
      breakdown,
    };
  }, [orders, customPromos]);

  if (!isOpen) return null;

  const handleSaveOrderRow = async (order: PlacedOrder) => {
    const nextStatus = statusDrafts[order.id] ?? order.fulfillmentStatus ?? 'confirmed';
    const nextTracking = (trackingDrafts[order.id] ?? order.trackingNumber ?? '').trim();
    setSavingOrderId(order.id);
    setOrderError(null);
    try {
      await onUpdateOrder(order, {
        fulfillmentStatus: nextStatus,
        trackingNumber: nextTracking,
      });
      setSavedOrderId(order.id);
      window.setTimeout(() => {
        setSavedOrderId((curr) => (curr === order.id ? null : curr));
      }, 1800);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (normalized.length < 3) {
      setPromoError('Enter a promo code of at least 3 letters or numbers.');
      return;
    }
    const numericVal = promoType === 'freeship' ? 0 : Math.max(0, Number(promoValue) || 0);
    if (promoType === 'percent' && (numericVal <= 0 || numericVal > 90)) {
      setPromoError('Percent discounts must be between 1 and 90.');
      return;
    }
    if (promoType === 'fixed' && numericVal <= 0) {
      setPromoError('Fixed discounts must be greater than 0.');
      return;
    }
    setPromoBusy(true);
    setPromoError(null);
    try {
      await onUpsertPromo({
        code: normalized,
        type: promoType,
        value: numericVal,
        minSubtotal: Math.max(0, Number(promoMinSubtotal) || 0),
        description:
          promoDescription.trim() ||
          (promoType === 'freeship'
            ? 'Free standard shipping'
            : promoType === 'percent'
              ? `${numericVal}% off subtotal`
              : `$${numericVal.toFixed(2)} off order`),
        active: true,
      });
      setPromoCode('');
      setPromoDescription('');
      setPromoMinSubtotal('0');
      setPromoValue('15');
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'Unable to save promo code.');
    } finally {
      setPromoBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#141413]/55 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-modal-title"
        className="relative w-full max-w-5xl max-h-[92vh] bg-[#FAF9F6] border border-[#E6E2D8] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-white border-b border-[#E6E2D8] px-6 sm:px-8 py-5 flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-[#B45309] font-semibold mb-1">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Store Administration · {adminEmail}</span>
            </p>
            <h2
              id="admin-modal-title"
              className="font-display text-2xl sm:text-3xl font-medium text-[#141413]"
            >
              Operations Console
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin console"
            className="w-9 h-9 rounded-lg border border-[#E6E2D8] bg-[#FAF9F6] flex items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="bg-white border-b border-[#E6E2D8] px-6 sm:px-8 flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'overview' as const, label: 'Overview', icon: BarChart3 },
            { id: 'orders' as const, label: `Orders (${orders.length})`, icon: Package },
            { id: 'promos' as const, label: `Promo Codes (${metrics.activePromosCount})`, icon: Tag },
            { id: 'webhooks' as const, label: 'Webhooks', icon: Webhook },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#141413] text-[#141413]'
                    : 'border-transparent text-[#57534E] hover:text-[#141413]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E6E2D8] rounded-xl p-5">
                  <p className="text-xs uppercase tracking-wider text-[#57534E] mb-1">
                    Net Revenue
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                    {formatPrice(metrics.revenue)}
                  </p>
                  <p className="text-[11px] text-[#57534E] mt-1">
                    Excludes cancelled &amp; returned
                  </p>
                </div>

                <div className="bg-white border border-[#E6E2D8] rounded-xl p-5">
                  <p className="text-xs uppercase tracking-wider text-[#57534E] mb-1">
                    Total Orders
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                    {metrics.totalOrders}
                  </p>
                  <p className="text-[11px] text-[#57534E] mt-1">
                    Across all storefront checkouts
                  </p>
                </div>

                <div className="bg-white border border-[#E6E2D8] rounded-xl p-5">
                  <p className="text-xs uppercase tracking-wider text-[#57534E] mb-1">
                    Avg. Order Value
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#141413]">
                    {formatPrice(metrics.avgOrderValue)}
                  </p>
                  <p className="text-[11px] text-[#57534E] mt-1">
                    Active fulfilled revenue avg
                  </p>
                </div>

                <div className="bg-white border border-[#E6E2D8] rounded-xl p-5">
                  <p className="text-xs uppercase tracking-wider text-[#57534E] mb-1">
                    Pending Returns
                  </p>
                  <p
                    className={`font-mono-tabular text-2xl font-semibold ${
                      metrics.pendingReturns > 0 ? 'text-[#B45309]' : 'text-[#141413]'
                    }`}
                  >
                    {metrics.pendingReturns}
                  </p>
                  <p className="text-[11px] text-[#57534E] mt-1">
                    {metrics.activePromosCount} active promo codes
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-medium text-[#141413]">
                    Fulfillment Status Breakdown
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    Catalog source remains curated demo data until live feed is connected
                  </p>
                </div>

                {metrics.breakdown.length === 0 ? (
                  <p className="text-sm text-[#57534E]">
                    No orders recorded yet. Place a test order at checkout to populate analytics.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {metrics.breakdown.map((row) => {
                      const pct =
                        metrics.totalOrders > 0
                          ? Math.round((row.count / metrics.totalOrders) * 100)
                          : 0;
                      return (
                        <div key={row.status} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#141413]">
                              {FULFILLMENT_STATUS_LABELS[row.status]}
                            </span>
                            <span className="font-mono-tabular text-[#57534E]">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[#F2EFE9] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#141413] rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              {orderError && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
                >
                  {orderError}
                </div>
              )}

              {orders.length === 0 ? (
                <div className="bg-white border border-[#E6E2D8] rounded-xl p-10 text-center text-sm text-[#57534E]">
                  No storefront orders found yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => {
                    const currentStatus =
                      statusDrafts[order.id] ?? order.fulfillmentStatus ?? 'confirmed';
                    const currentTracking =
                      trackingDrafts[order.id] ?? order.trackingNumber ?? '';
                    const isSaving = savingOrderId === order.id;
                    const isSaved = savedOrderId === order.id;
                    const isDirty =
                      currentStatus !== (order.fulfillmentStatus ?? 'confirmed') ||
                      currentTracking !== (order.trackingNumber ?? '');

                    return (
                      <div
                        key={`${order.userId || 'local'}-${order.id}`}
                        className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-tabular text-sm font-semibold text-[#141413]">
                                #{order.orderNumber}
                              </span>
                              <span
                                className={`text-[11px] font-medium px-2 py-0.5 border rounded ${getStatusClassName(
                                  order.fulfillmentStatus ?? 'confirmed'
                                )}`}
                              >
                                {FULFILLMENT_STATUS_LABELS[order.fulfillmentStatus ?? 'confirmed']}
                              </span>
                            </div>
                            <p className="text-xs text-[#57534E] mt-1">
                              {order.customerName} · {order.customerEmail} ·{' '}
                              {order.itemCount} item{order.itemCount === 1 ? '' : 's'}
                            </p>
                            {order.returnReason && (
                              <p className="inline-flex items-center gap-1.5 text-xs text-[#B45309] mt-1.5 font-medium">
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Customer reason: {order.returnReason}</span>
                              </p>
                            )}
                          </div>

                          <div className="text-right">
                            <p className="font-mono-tabular text-sm font-semibold text-[#141413]">
                              {formatPrice(order.total)}
                            </p>
                            <p className="text-[11px] text-[#57534E]">
                              {new Date(order.createdAtMs).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-[#E6E2D8] items-end">
                          <div className="sm:col-span-5">
                            <label
                              htmlFor={`admin-status-${order.id}`}
                              className="block text-[11px] uppercase tracking-wider text-[#57534E] font-medium mb-1"
                            >
                              Fulfillment Status
                            </label>
                            <select
                              id={`admin-status-${order.id}`}
                              value={currentStatus}
                              onChange={(e) =>
                                setStatusDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value as FulfillmentStatus,
                                }))
                              }
                              className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
                            >
                              {FULFILLMENT_STATUS_LIST.map((st) => (
                                <option key={st} value={st}>
                                  {FULFILLMENT_STATUS_LABELS[st]}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-5">
                            <label
                              htmlFor={`admin-tracking-${order.id}`}
                              className="block text-[11px] uppercase tracking-wider text-[#57534E] font-medium mb-1"
                            >
                              Tracking Number
                            </label>
                            <input
                              id={`admin-tracking-${order.id}`}
                              type="text"
                              value={currentTracking}
                              onChange={(e) =>
                                setTrackingDrafts((prev) => ({
                                  ...prev,
                                  [order.id]: e.target.value,
                                }))
                              }
                              placeholder="VSP-884209-TRK"
                              className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <button
                              type="button"
                              disabled={isSaving || (!isDirty && !isSaved)}
                              onClick={() => void handleSaveOrderRow(order)}
                              className="w-full py-2 px-3 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] transition-colors disabled:opacity-45 cursor-pointer inline-flex items-center justify-center gap-1"
                            >
                              {isSaved ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Saved</span>
                                </>
                              ) : isSaving ? (
                                <span>Saving...</span>
                              ) : (
                                <span>Save</span>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'promos' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => void handleCreatePromo(e)}
                className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-medium text-[#141413]">
                    Create Custom Promo Code
                  </h3>
                  <span className="text-[11px] text-[#57534E]">
                    Applies to Simulated Card &amp; COD orders
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label
                      htmlFor="promo-new-code"
                      className="block text-xs font-medium text-[#141413] mb-1"
                    >
                      Code
                    </label>
                    <input
                      id="promo-new-code"
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                      placeholder="STUDIO20"
                      className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono uppercase text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="promo-new-type"
                      className="block text-xs font-medium text-[#141413] mb-1"
                    >
                      Discount Type
                    </label>
                    <select
                      id="promo-new-type"
                      value={promoType}
                      onChange={(e) =>
                        setPromoType(e.target.value as 'percent' | 'fixed' | 'freeship')
                      }
                      className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs text-[#141413] focus:outline-none focus:border-[#141413] cursor-pointer"
                    >
                      <option value="percent">Percent Off (%)</option>
                      <option value="fixed">Fixed Amount ($)</option>
                      <option value="freeship">Free Standard Shipping</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="promo-new-value"
                      className="block text-xs font-medium text-[#141413] mb-1"
                    >
                      Value {promoType === 'percent' ? '(%)' : promoType === 'fixed' ? '(USD)' : ''}
                    </label>
                    <input
                      id="promo-new-value"
                      type="number"
                      min="0"
                      disabled={promoType === 'freeship'}
                      value={promoType === 'freeship' ? '0' : promoValue}
                      onChange={(e) => setPromoValue(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono-tabular text-[#141413] disabled:opacity-50 focus:outline-none focus:border-[#141413]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="promo-new-min"
                      className="block text-xs font-medium text-[#141413] mb-1"
                    >
                      Min Subtotal (USD)
                    </label>
                    <input
                      id="promo-new-min"
                      type="number"
                      min="0"
                      value={promoMinSubtotal}
                      onChange={(e) => setPromoMinSubtotal(e.target.value)}
                      className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs font-mono-tabular text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="promo-new-desc"
                      className="block text-xs font-medium text-[#141413] mb-1"
                    >
                      Description
                    </label>
                    <input
                      id="promo-new-desc"
                      type="text"
                      value={promoDescription}
                      onChange={(e) => setPromoDescription(e.target.value)}
                      placeholder="20% off weekend studio launch"
                      className="w-full px-3 py-2 bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg text-xs text-[#141413] focus:outline-none focus:border-[#141413]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={promoBusy}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#141413] text-white rounded-lg text-xs font-medium hover:bg-[#292926] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{promoBusy ? 'Saving...' : 'Save Promo'}</span>
                  </button>
                </div>
                {promoError && <p className="text-xs text-red-700">{promoError}</p>}
              </form>

              <div className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-3">
                <h4 className="text-xs uppercase tracking-wider font-semibold text-[#57534E]">
                  Custom Storefront Promos ({customPromos.length})
                </h4>
                {customPromos.length === 0 ? (
                  <p className="text-xs text-[#57534E]">No custom promo codes created yet.</p>
                ) : (
                  <ul className="divide-y divide-[#E6E2D8]">
                    {customPromos.map((p) => (
                      <li
                        key={p.id || p.code}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-[#141413]">
                              {p.code}
                            </span>
                            <span
                              className={`text-[11px] font-medium ${
                                p.active ? 'text-emerald-700' : 'text-[#57534E]'
                              }`}
                            >
                              {p.active ? 'Active' : 'Paused'}
                            </span>
                          </div>
                          <p className="text-xs text-[#57534E] mt-0.5">
                            {p.description}
                            {p.minSubtotal > 0 ? ` · Min ${formatPrice(p.minSubtotal)}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void onUpsertPromo({ ...p, active: !p.active })}
                            className="px-3 py-1.5 border border-[#E6E2D8] rounded-md text-xs font-medium text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
                          >
                            {p.active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeletePromo(p.id || p.code)}
                            aria-label={`Delete promo code ${p.code}`}
                            className="p-1.5 text-[#57534E] hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-2.5">
                <h4 className="text-xs uppercase tracking-wider font-semibold text-[#57534E]">
                  Built-In Checkout Promos (Razorpay Verified)
                </h4>
                <ul className="divide-y divide-[#E6E2D8]">
                  {PROMO_CODES.map((code) => (
                    <li
                      key={code.code}
                      className="py-2.5 flex items-center justify-between text-xs gap-4"
                    >
                      <span className="font-mono font-semibold text-[#141413]">{code.code}</span>
                      <span className="text-[#57534E]">{code.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'webhooks' && (
            <RazorpayWebhookTab
              orders={orders}
              razorpayWebhookConfigured={razorpayWebhookConfigured}
              getAdminIdToken={getAdminIdToken}
            />
          )}
        </div>
      </div>
    </div>
  );
};
