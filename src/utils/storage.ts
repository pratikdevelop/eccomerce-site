import { CartItem, WishlistItem } from './cart';
import { ApiConfig, ApiHeaderType, ApiSourcePreset } from './catalog';
import { PlacedOrder } from '../services/storefrontDb';

const KEYS = {
  cart: 'vespera_guest_cart_v1',
  wishlist: 'vespera_guest_wishlist_v1',
  orders: 'vespera_guest_orders_v1',
  apiPref: 'vespera_api_pref_v1',
  shipping: 'vespera_saved_shipping_v1',
  reviews: 'vespera_guest_reviews_v1',
  pendingStripe: 'vespera_pending_stripe_v1',
  addressBook: 'vespera_address_book_v1',
  recentlyViewed: 'vespera_recently_viewed_v1',
  currency: 'vespera_currency_v1',
  giftMessage: 'vespera_gift_message_v1',
} as const;

export interface SavedShippingInfo {
  id?: string;
  label?: string;
  isDefault?: boolean;
  customerName: string;
  customerEmail: string;
  phone?: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
}

export interface StoredApiPreference {
  preset: ApiSourcePreset;
  endpointUrl: string;
  headerType: ApiHeaderType;
  useProxy: boolean;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors safely
  }
}

export function loadGuestCart(): CartItem[] {
  const data = readJson<unknown>(KEYS.cart, []);
  return Array.isArray(data) ? (data as CartItem[]) : [];
}

export function saveGuestCart(items: CartItem[]): void {
  writeJson(KEYS.cart, items.slice(0, 100));
}

export function loadGuestWishlist(): WishlistItem[] {
  const data = readJson<unknown>(KEYS.wishlist, []);
  return Array.isArray(data) ? (data as WishlistItem[]) : [];
}

export function saveGuestWishlist(items: WishlistItem[]): void {
  writeJson(KEYS.wishlist, items.slice(0, 150));
}

export function loadGuestOrders(): PlacedOrder[] {
  const data = readJson<unknown>(KEYS.orders, []);
  return Array.isArray(data) ? (data as PlacedOrder[]) : [];
}

export function saveGuestOrders(orders: PlacedOrder[]): void {
  writeJson(KEYS.orders, orders.slice(0, 50));
}

export function loadStoredApiPreference(): StoredApiPreference | null {
  const data = readJson<Partial<StoredApiPreference> | null>(KEYS.apiPref, null);
  if (!data || typeof data.endpointUrl !== 'string' || !data.endpointUrl.trim()) {
    return null;
  }
  const preset: ApiSourcePreset =
    data.preset === 'fakestore' || data.preset === 'custom' ? data.preset : 'dummyjson';
  const headerType: ApiHeaderType =
    data.headerType === 'x-api-key' || data.headerType === 'query' ? data.headerType : 'bearer';
  return {
    preset,
    endpointUrl: data.endpointUrl,
    headerType,
    useProxy: Boolean(data.useProxy),
  };
}

export function saveStoredApiPreference(config: ApiConfig): void {
  // Never store raw API keys in localStorage
  writeJson<StoredApiPreference>(KEYS.apiPref, {
    preset: config.preset,
    endpointUrl: config.endpointUrl.trim(),
    headerType: config.headerType,
    useProxy: Boolean(config.useProxy),
  });
}

export function loadSavedShipping(): SavedShippingInfo | null {
  const data = readJson<Partial<SavedShippingInfo> | null>(KEYS.shipping, null);
  if (!data || typeof data.shippingAddress !== 'string' || !data.shippingAddress.trim()) {
    return null;
  }
  return {
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    phone: typeof data.phone === 'string' ? data.phone : '',
    shippingAddress: String(data.shippingAddress ?? ''),
    city: String(data.city ?? ''),
    postalCode: String(data.postalCode ?? ''),
  };
}

export function saveLocalShipping(info: SavedShippingInfo): void {
  writeJson<SavedShippingInfo>(KEYS.shipping, info);
}

const NEWSLETTER_KEY = 'vespera_newsletter_email_v1';

export function loadNewsletterEmail(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(NEWSLETTER_KEY);
  } catch {
    return null;
  }
}

export function saveNewsletterEmail(email: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NEWSLETTER_KEY, email.trim().toLowerCase());
  } catch {
    // Ignore storage quota or private-mode errors safely
  }
}

export interface GuestProductReview {
  id: string;
  productId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAtMs: number;
}

export function loadGuestReviews(): GuestProductReview[] {
  const data = readJson<unknown>(KEYS.reviews, []);
  return Array.isArray(data) ? (data as GuestProductReview[]) : [];
}

export function saveGuestReviews(reviews: GuestProductReview[]): void {
  writeJson(KEYS.reviews, reviews.slice(0, 200));
}

export interface PendingStripeCheckout {
  sessionId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  deliverySpeed: 'standard' | 'express';
  deliveryNotes: string;
  saveAddress: boolean;
  promoCode: string;
  items: CartItem[];
  totals: {
    itemCount: number;
    subtotal: number;
    discount: number;
    shippingFee: number;
    tax: number;
    total: number;
  };
  createdAtMs: number;
}

export function savePendingStripeCheckout(payload: PendingStripeCheckout): void {
  writeJson<PendingStripeCheckout>(KEYS.pendingStripe, payload);
}

export function loadPendingStripeCheckout(): PendingStripeCheckout | null {
  const data = readJson<Partial<PendingStripeCheckout> | null>(KEYS.pendingStripe, null);
  if (!data || typeof data.sessionId !== 'string' || typeof data.orderNumber !== 'string') {
    return null;
  }
  return data as PendingStripeCheckout;
}

export function clearPendingStripeCheckout(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(KEYS.pendingStripe);
  } catch {
    // Ignore storage errors
  }
}

export function loadAddressBook(): SavedShippingInfo[] {
  const data = readJson<unknown>(KEYS.addressBook, []);
  if (Array.isArray(data) && data.length > 0) {
    return data as SavedShippingInfo[];
  }
  const single = loadSavedShipping();
  if (single) {
    return [{ ...single, id: 'default', label: single.label || 'Default', isDefault: true }];
  }
  return [];
}

export function saveAddressBook(addresses: SavedShippingInfo[]): void {
  writeJson<SavedShippingInfo[]>(KEYS.addressBook, addresses.slice(0, 12));
  const def = addresses.find((a) => a.isDefault) ?? addresses[0];
  if (def) {
    saveLocalShipping(def);
  }
}

export function loadRecentlyViewedIds(): string[] {
  const data = readJson<unknown>(KEYS.recentlyViewed, []);
  return Array.isArray(data) ? data.filter((v): v is string => typeof v === 'string').slice(0, 8) : [];
}

export function saveRecentlyViewedIds(ids: string[]): void {
  writeJson<string[]>(KEYS.recentlyViewed, ids.slice(0, 8));
}

export function loadStoredCurrency(): 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY' {
  if (typeof window === 'undefined') return 'USD';
  try {
    const val = window.localStorage.getItem(KEYS.currency);
    if (val === 'EUR' || val === 'GBP' || val === 'INR' || val === 'JPY') return val;
    return 'USD';
  } catch {
    return 'USD';
  }
}

export function saveStoredCurrency(code: 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEYS.currency, code);
  } catch {
    // Ignore storage errors
  }
}

export function loadGuestGiftMessage(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(KEYS.giftMessage) ?? '').slice(0, 400);
  } catch {
    return '';
  }
}

export function saveGuestGiftMessage(note: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = note.slice(0, 400);
    if (!trimmed) {
      window.localStorage.removeItem(KEYS.giftMessage);
    } else {
      window.localStorage.setItem(KEYS.giftMessage, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}


