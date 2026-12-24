import { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CartItem,
  CartTotals,
  CheckoutFormData,
  CustomPromoCode,
  DeliverySpeed,
  extractCardLast4,
  WishlistItem,
} from '../utils/cart';
import { FulfillmentStatus } from '../utils/constants';
import { ApiConfig, ApiHeaderType, ApiSourcePreset } from '../utils/catalog';
import { SavedShippingInfo } from '../utils/storage';

export interface PlacedOrder {
  id: string;
  userId?: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  phone?: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  deliverySpeed?: DeliverySpeed;
  deliveryNotes?: string;
  giftMessage?: string;
  paymentMethod: 'card' | 'cod' | 'razorpay' | 'stripe';
  paymentProvider?: 'razorpay' | 'stripe' | 'simulated' | 'cod';
  paymentStatus?: 'paid' | 'pending' | 'simulated';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  stripeSessionId?: string;
  cardLast4?: string;
  promoCode?: string;
  subtotal: number;
  discount?: number;
  shippingFee: number;
  tax?: number;
  total: number;
  itemCount: number;
  status: 'confirmed';
  fulfillmentStatus?: FulfillmentStatus;
  trackingNumber?: string;
  returnReason?: string;
  createdAtMs: number;
  items?: CartItem[];
}

export interface ProductReviewRecord {
  id: string;
  userId: string;
  productId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAtMs: number;
  source: 'cloud' | 'local';
}

export function toSafeFirestoreId(rawId: string): string {
  const sanitized = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return sanitized.length > 0 ? sanitized : 'item-1';
}

export function getCartLineId(productId: string, variantLabel?: string): string {
  if (!variantLabel?.trim()) return toSafeFirestoreId(productId);
  return toSafeFirestoreId(`${productId}--${variantLabel.trim()}`);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const safeEmail = (user.email || `${user.uid}@example.com`).slice(0, 254);
  const safeDisplayName = (user.displayName || safeEmail.split('@')[0] || 'Shopper').slice(0, 120);
  const safePhoto = user.photoURL ? user.photoURL.slice(0, 500) : undefined;

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!existingSnap.exists()) {
    const createPayload: Record<string, unknown> = {
      uid: user.uid,
      email: safeEmail,
      displayName: safeDisplayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (safePhoto) {
      createPayload.photoURL = safePhoto;
    }
    try {
      await setDoc(userRef, createPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  } else {
    const updatePayload: Record<string, unknown> = {
      email: safeEmail,
      displayName: safeDisplayName,
      updatedAt: serverTimestamp(),
    };
    if (safePhoto) {
      updatePayload.photoURL = safePhoto;
    }
    try {
      await updateDoc(userRef, updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }
}

export function subscribeToCartItems(
  uid: string,
  onData: (items: CartItem[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/cartItems`;
  const cartQuery = query(collection(db, 'users', uid, 'cartItems'), where('userId', '==', uid));

  return onSnapshot(
    cartQuery,
    (snapshot) => {
      const items: CartItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          productId: String(data.productId ?? d.id),
          title: String(data.title ?? ''),
          category: String(data.category ?? 'general'),
          price: typeof data.price === 'number' ? data.price : 0,
          quantity: typeof data.quantity === 'number' ? data.quantity : 1,
          image: String(data.image ?? ''),
          variantLabel: typeof data.variantLabel === 'string' && data.variantLabel ? data.variantLabel : undefined,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error('Failed to sync cart.'));
      }
    }
  );
}

export async function upsertRemoteCartItem(uid: string, item: CartItem): Promise<void> {
  const safeId = getCartLineId(item.productId, item.variantLabel);
  const path = `users/${uid}/cartItems/${safeId}`;
  const itemRef = doc(db, 'users', uid, 'cartItems', safeId);

  try {
    const existingSnap = await getDoc(itemRef);
    const variantPayload = item.variantLabel ? { variantLabel: item.variantLabel.slice(0, 80) } : {};
    if (existingSnap.exists()) {
      await updateDoc(itemRef, {
        title: item.title.slice(0, 200),
        category: item.category.slice(0, 80),
        price: Math.min(1000000, Math.max(0, item.price)),
        quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
        image: item.image.slice(0, 1000),
        ...variantPayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(itemRef, {
        userId: uid,
        productId: item.productId.slice(0, 128),
        title: item.title.slice(0, 200),
        category: item.category.slice(0, 80),
        price: Math.min(1000000, Math.max(0, item.price)),
        quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
        image: item.image.slice(0, 1000),
        ...variantPayload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRemoteCartItem(
  uid: string,
  productId: string,
  variantLabel?: string
): Promise<void> {
  const safeId = getCartLineId(productId, variantLabel);
  const path = `users/${uid}/cartItems/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cartItems', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToWishlist(
  uid: string,
  onData: (items: WishlistItem[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/wishlist`;
  const wishQuery = query(collection(db, 'users', uid, 'wishlist'), where('userId', '==', uid));

  return onSnapshot(
    wishQuery,
    (snapshot) => {
      const items: WishlistItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          productId: String(data.productId ?? d.id),
          title: String(data.title ?? ''),
          category: String(data.category ?? 'general'),
          price: typeof data.price === 'number' ? data.price : 0,
          image: String(data.image ?? ''),
          ratingRate: typeof data.ratingRate === 'number' ? data.ratingRate : undefined,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error('Failed to sync wishlist.'));
      }
    }
  );
}

export async function addRemoteWishlistItem(uid: string, item: WishlistItem): Promise<void> {
  const safeId = toSafeFirestoreId(item.productId);
  const path = `users/${uid}/wishlist/${safeId}`;
  const itemRef = doc(db, 'users', uid, 'wishlist', safeId);

  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      productId: item.productId.slice(0, 128),
      title: item.title.slice(0, 200),
      category: item.category.slice(0, 80),
      price: Math.min(1000000, Math.max(0, item.price)),
      image: item.image.slice(0, 1000),
      createdAt: serverTimestamp(),
    };
    if (typeof item.ratingRate === 'number' && Number.isFinite(item.ratingRate)) {
      payload.ratingRate = Math.min(5, Math.max(0, item.ratingRate));
    }
    await setDoc(itemRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeRemoteWishlistItem(uid: string, productId: string): Promise<void> {
  const safeId = toSafeFirestoreId(productId);
  const path = `users/${uid}/wishlist/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'wishlist', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRemoteAddress(
  uid: string,
  info: SavedShippingInfo,
  addressId = 'default'
): Promise<string> {
  const safeId = toSafeFirestoreId(info.id || addressId);
  const path = `users/${uid}/addresses/${safeId}`;
  const addrRef = doc(db, 'users', uid, 'addresses', safeId);

  try {
    const existingSnap = await getDoc(addrRef);
    const payload: Record<string, unknown> = {
      customerName: info.customerName.trim().slice(0, 120),
      customerEmail: info.customerEmail.trim().slice(0, 254),
      shippingAddress: info.shippingAddress.trim().slice(0, 250),
      city: info.city.trim().slice(0, 100),
      postalCode: info.postalCode.trim().slice(0, 24),
      updatedAt: serverTimestamp(),
    };
    if (info.phone && info.phone.trim()) {
      payload.phone = info.phone.trim().slice(0, 40);
    }
    if (info.label && info.label.trim()) {
      payload.label = info.label.trim().slice(0, 40);
    }
    if (typeof info.isDefault === 'boolean') {
      payload.isDefault = info.isDefault;
    }

    if (existingSnap.exists()) {
      await updateDoc(addrRef, payload);
    } else {
      await setDoc(addrRef, {
        userId: uid,
        ...payload,
      });
    }
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToAddresses(
  uid: string,
  onData: (addresses: SavedShippingInfo[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(db, 'users', uid, 'addresses'), where('userId', '==', uid), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: SavedShippingInfo[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          label: typeof data.label === 'string' && data.label ? data.label : 'Saved Address',
          isDefault: Boolean(data.isDefault) || d.id === 'default',
          customerName: String(data.customerName ?? ''),
          customerEmail: String(data.customerEmail ?? ''),
          phone: typeof data.phone === 'string' ? data.phone : '',
          shippingAddress: String(data.shippingAddress ?? ''),
          city: String(data.city ?? ''),
          postalCode: String(data.postalCode ?? ''),
        };
      });
      onData(rows);
    },
    (error) => {
      onError?.(error instanceof Error ? error : new Error('Failed to load addresses.'));
    }
  );
}

export async function deleteRemoteAddress(uid: string, addressId: string): Promise<void> {
  const safeId = toSafeFirestoreId(addressId);
  const path = `users/${uid}/addresses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadRemoteAddress(uid: string): Promise<SavedShippingInfo | null> {
  const path = `users/${uid}/addresses/default`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'addresses', 'default'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      label: typeof data.label === 'string' ? data.label : 'Default',
      isDefault: true,
      customerName: String(data.customerName ?? ''),
      customerEmail: String(data.customerEmail ?? ''),
      phone: typeof data.phone === 'string' ? data.phone : '',
      shippingAddress: String(data.shippingAddress ?? ''),
      city: String(data.city ?? ''),
      postalCode: String(data.postalCode ?? ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function placeOrderInFirestore(
  uid: string,
  params: {
    orderNumber: string;
    formData: CheckoutFormData;
    totals: CartTotals;
    items: CartItem[];
    paymentProvider?: 'razorpay' | 'stripe' | 'simulated' | 'cod';
    paymentStatus?: 'paid' | 'pending' | 'simulated';
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    stripeSessionId?: string;
  }
): Promise<PlacedOrder> {
  const orderId = toSafeFirestoreId(params.orderNumber);
  const orderPath = `users/${uid}/orders/${orderId}`;
  const orderRef = doc(db, 'users', uid, 'orders', orderId);

  const cardLast4 =
    params.formData.paymentMethod === 'card'
      ? extractCardLast4(params.formData.cardNumber)
      : undefined;

  const paymentProvider =
    params.paymentProvider ??
    (params.formData.paymentMethod === 'razorpay'
      ? 'razorpay'
      : params.formData.paymentMethod === 'stripe'
        ? 'stripe'
        : params.formData.paymentMethod === 'cod'
          ? 'cod'
          : 'simulated');

  const paymentStatus =
    params.paymentStatus ??
    (params.formData.paymentMethod === 'cod' ? 'pending' : 'simulated');

  try {
    const batch = writeBatch(db);

    const orderDoc: Record<string, unknown> = {
      userId: uid,
      orderNumber: params.orderNumber.slice(0, 40),
      customerName: params.formData.customerName.trim().slice(0, 120),
      customerEmail: params.formData.customerEmail.trim().slice(0, 254),
      shippingAddress: params.formData.shippingAddress.trim().slice(0, 250),
      city: params.formData.city.trim().slice(0, 100),
      postalCode: params.formData.postalCode.trim().slice(0, 24),
      deliverySpeed: params.formData.deliverySpeed,
      paymentMethod: params.formData.paymentMethod,
      paymentProvider,
      paymentStatus,
      subtotal: params.totals.subtotal,
      discount: params.totals.discount,
      shippingFee: params.totals.shippingFee,
      tax: params.totals.tax,
      total: params.totals.total,
      itemCount: params.totals.itemCount,
      status: 'confirmed',
      fulfillmentStatus: 'confirmed',
      createdAt: serverTimestamp(),
    };

    if (params.formData.phone.trim()) {
      orderDoc.phone = params.formData.phone.trim().slice(0, 40);
    }
    if (params.formData.deliveryNotes.trim()) {
      orderDoc.deliveryNotes = params.formData.deliveryNotes.trim().slice(0, 300);
    }
    if (params.formData.giftMessage.trim()) {
      orderDoc.giftMessage = params.formData.giftMessage.trim().slice(0, 400);
    }
    if (params.razorpayOrderId) {
      orderDoc.razorpayOrderId = params.razorpayOrderId.slice(0, 100);
    }
    if (params.razorpayPaymentId) {
      orderDoc.razorpayPaymentId = params.razorpayPaymentId.slice(0, 100);
    }
    if (params.stripeSessionId) {
      orderDoc.stripeSessionId = params.stripeSessionId.slice(0, 200);
    }
    if (cardLast4) {
      orderDoc.cardLast4 = cardLast4;
    }
    if (params.totals.promoCode) {
      orderDoc.promoCode = params.totals.promoCode.slice(0, 30);
    }

    batch.set(orderRef, orderDoc);

    for (const item of params.items) {
      const safeItemId = getCartLineId(item.productId, item.variantLabel);
      const orderItemRef = doc(db, 'users', uid, 'orders', orderId, 'items', safeItemId);
      const orderItemPayload: Record<string, unknown> = {
        userId: uid,
        orderId,
        productId: item.productId.slice(0, 128),
        title: item.title.slice(0, 200),
        price: Math.min(1000000, Math.max(0, item.price)),
        quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
        image: item.image.slice(0, 1000),
      };
      if (item.variantLabel) {
        orderItemPayload.variantLabel = item.variantLabel.slice(0, 80);
      }
      batch.set(orderItemRef, orderItemPayload);

      const cartItemRef = doc(db, 'users', uid, 'cartItems', safeItemId);
      batch.delete(cartItemRef);
    }

    await batch.commit();

    return {
      id: orderId,
      userId: uid,
      orderNumber: params.orderNumber,
      customerName: params.formData.customerName.trim(),
      customerEmail: params.formData.customerEmail.trim(),
      phone: params.formData.phone.trim() || undefined,
      shippingAddress: params.formData.shippingAddress.trim(),
      city: params.formData.city.trim(),
      postalCode: params.formData.postalCode.trim(),
      deliverySpeed: params.formData.deliverySpeed,
      deliveryNotes: params.formData.deliveryNotes.trim() || undefined,
      giftMessage: params.formData.giftMessage.trim() || undefined,
      paymentMethod: params.formData.paymentMethod,
      paymentProvider,
      paymentStatus,
      razorpayOrderId: params.razorpayOrderId,
      razorpayPaymentId: params.razorpayPaymentId,
      stripeSessionId: params.stripeSessionId,
      cardLast4,
      promoCode: params.totals.promoCode || undefined,
      subtotal: params.totals.subtotal,
      discount: params.totals.discount,
      shippingFee: params.totals.shippingFee,
      tax: params.totals.tax,
      total: params.totals.total,
      itemCount: params.totals.itemCount,
      status: 'confirmed',
      createdAtMs: Date.now(),
      items: params.items,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export function subscribeToOrders(
  uid: string,
  onData: (orders: PlacedOrder[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/orders`;
  const ordersQuery = query(collection(db, 'users', uid, 'orders'), where('userId', '==', uid));

  return onSnapshot(
    ordersQuery,
    (snapshot) => {
      const orders: PlacedOrder[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            userId: String(data.userId ?? uid),
            orderNumber: String(data.orderNumber ?? d.id),
            customerName: String(data.customerName ?? ''),
            customerEmail: String(data.customerEmail ?? ''),
            phone: typeof data.phone === 'string' ? data.phone : undefined,
            shippingAddress: String(data.shippingAddress ?? ''),
            city: String(data.city ?? ''),
            postalCode: String(data.postalCode ?? ''),
            deliverySpeed: (data.deliverySpeed === 'express' ? 'express' : 'standard') as DeliverySpeed,
            deliveryNotes: typeof data.deliveryNotes === 'string' ? data.deliveryNotes : undefined,
            giftMessage: typeof data.giftMessage === 'string' ? data.giftMessage : undefined,
            paymentMethod: (data.paymentMethod === 'cod'
              ? 'cod'
              : data.paymentMethod === 'razorpay'
                ? 'razorpay'
                : data.paymentMethod === 'stripe'
                  ? 'stripe'
                  : 'card') as 'card' | 'cod' | 'razorpay' | 'stripe',
            paymentProvider:
              data.paymentProvider === 'razorpay' ||
              data.paymentProvider === 'stripe' ||
              data.paymentProvider === 'cod' ||
              data.paymentProvider === 'simulated'
                ? data.paymentProvider
                : undefined,
            paymentStatus:
              data.paymentStatus === 'paid' ||
              data.paymentStatus === 'pending' ||
              data.paymentStatus === 'simulated'
                ? data.paymentStatus
                : undefined,
            razorpayOrderId:
              typeof data.razorpayOrderId === 'string' ? data.razorpayOrderId : undefined,
            razorpayPaymentId:
              typeof data.razorpayPaymentId === 'string' ? data.razorpayPaymentId : undefined,
            stripeSessionId:
              typeof data.stripeSessionId === 'string' ? data.stripeSessionId : undefined,
            cardLast4: typeof data.cardLast4 === 'string' ? data.cardLast4 : undefined,
            promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
            subtotal: typeof data.subtotal === 'number' ? data.subtotal : 0,
            discount: typeof data.discount === 'number' ? data.discount : 0,
            shippingFee: typeof data.shippingFee === 'number' ? data.shippingFee : 0,
            tax: typeof data.tax === 'number' ? data.tax : 0,
            total: typeof data.total === 'number' ? data.total : 0,
            itemCount: typeof data.itemCount === 'number' ? data.itemCount : 0,
            status: 'confirmed' as const,
            fulfillmentStatus:
              typeof data.fulfillmentStatus === 'string'
                ? (data.fulfillmentStatus as FulfillmentStatus)
                : undefined,
            trackingNumber: typeof data.trackingNumber === 'string' ? data.trackingNumber : undefined,
            returnReason: typeof data.returnReason === 'string' ? data.returnReason : undefined,
            createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error('Failed to load orders.'));
      }
    }
  );
}

export async function fetchOrderItems(uid: string, orderId: string): Promise<CartItem[]> {
  const path = `users/${uid}/orders/${orderId}/items`;
  try {
    const q = query(collection(db, 'users', uid, 'orders', orderId, 'items'), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        productId: String(data.productId ?? d.id),
        title: String(data.title ?? ''),
        category: 'order',
        price: typeof data.price === 'number' ? data.price : 0,
        quantity: typeof data.quantity === 'number' ? data.quantity : 1,
        image: String(data.image ?? ''),
        variantLabel:
          typeof data.variantLabel === 'string' && data.variantLabel ? data.variantLabel : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveApiPreference(uid: string, config: ApiConfig): Promise<void> {
  const path = `users/${uid}/preferences/apiConfig`;
  const prefRef = doc(db, 'users', uid, 'preferences', 'apiConfig');
  const safeEndpoint = config.endpointUrl.trim().slice(0, 500);

  try {
    const existingSnap = await getDoc(prefRef);
    const payload = {
      preset: config.preset,
      endpointUrl: safeEndpoint,
      headerType: config.headerType,
      useProxy: Boolean(config.useProxy),
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(prefRef, payload);
    } else {
      await setDoc(prefRef, {
        userId: uid,
        ...payload,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadApiPreference(
  uid: string
): Promise<{
  preset: ApiSourcePreset;
  endpointUrl: string;
  headerType: ApiHeaderType;
  useProxy: boolean;
} | null> {
  const path = `users/${uid}/preferences/apiConfig`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'apiConfig'));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    const preset =
      data.preset === 'fakestore' || data.preset === 'custom' ? data.preset : 'dummyjson';
    const headerType =
      data.headerType === 'x-api-key' || data.headerType === 'query' ? data.headerType : 'bearer';
    return {
      preset,
      endpointUrl: String(data.endpointUrl ?? ''),
      headerType,
      useProxy: Boolean(data.useProxy),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToProductReviews(
  productId: string,
  onData: (reviews: ProductReviewRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'productReviews';
  const reviewsQuery = query(
    collection(db, 'productReviews'),
    where('productId', '==', productId),
    limit(50)
  );

  return onSnapshot(
    reviewsQuery,
    (snapshot) => {
      const reviews: ProductReviewRecord[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            userId: String(data.userId ?? ''),
            productId: String(data.productId ?? productId),
            reviewerName: String(data.reviewerName ?? 'Customer'),
            rating:
              typeof data.rating === 'number'
                ? Math.min(5, Math.max(1, Math.round(data.rating)))
                : 5,
            comment: String(data.comment ?? ''),
            createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
            source: 'cloud' as const,
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(reviews);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error('Failed to load customer reviews.'));
      }
    }
  );
}

export async function addRemoteProductReview(
  uid: string,
  params: {
    productId: string;
    reviewerName: string;
    rating: number;
    comment: string;
  }
): Promise<ProductReviewRecord> {
  const reviewId = toSafeFirestoreId(`rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const path = `productReviews/${reviewId}`;
  const reviewRef = doc(db, 'productReviews', reviewId);
  const safeName = params.reviewerName.trim().slice(0, 80);
  const safeComment = params.comment.trim().slice(0, 1000);
  const safeRating = Math.min(5, Math.max(1, Math.round(params.rating)));

  try {
    await setDoc(reviewRef, {
      userId: uid,
      productId: params.productId.slice(0, 128),
      reviewerName: safeName,
      rating: safeRating,
      comment: safeComment,
      createdAt: serverTimestamp(),
    });
    return {
      id: reviewId,
      userId: uid,
      productId: params.productId,
      reviewerName: safeName,
      rating: safeRating,
      comment: safeComment,
      createdAtMs: Date.now(),
      source: 'cloud',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteRemoteProductReview(reviewId: string): Promise<void> {
  const safeId = toSafeFirestoreId(reviewId);
  const path = `productReviews/${safeId}`;
  try {
    await deleteDoc(doc(db, 'productReviews', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function requestOrderReturnOrCancel(
  uid: string,
  orderId: string,
  action: 'cancelled' | 'return_requested',
  reason: string
): Promise<void> {
  const safeId = toSafeFirestoreId(orderId);
  const path = `users/${uid}/orders/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'orders', safeId), {
      fulfillmentStatus: action,
      returnReason: reason.trim().slice(0, 400),
      returnRequestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToAllOrdersAdmin(
  onData: (orders: PlacedOrder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collectionGroup(db, 'orders'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const orders: PlacedOrder[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: d.id,
            userId: String(data.userId ?? ''),
            orderNumber: String(data.orderNumber ?? d.id),
            customerName: String(data.customerName ?? ''),
            customerEmail: String(data.customerEmail ?? ''),
            phone: typeof data.phone === 'string' ? data.phone : undefined,
            shippingAddress: String(data.shippingAddress ?? ''),
            city: String(data.city ?? ''),
            postalCode: String(data.postalCode ?? ''),
            deliverySpeed: (data.deliverySpeed === 'express' ? 'express' : 'standard') as DeliverySpeed,
            deliveryNotes: typeof data.deliveryNotes === 'string' ? data.deliveryNotes : undefined,
            giftMessage: typeof data.giftMessage === 'string' ? data.giftMessage : undefined,
            paymentMethod: (data.paymentMethod === 'cod'
              ? 'cod'
              : data.paymentMethod === 'razorpay'
                ? 'razorpay'
                : data.paymentMethod === 'stripe'
                  ? 'stripe'
                  : 'card') as 'card' | 'cod' | 'razorpay' | 'stripe',
            paymentProvider:
              data.paymentProvider === 'razorpay' ||
              data.paymentProvider === 'stripe' ||
              data.paymentProvider === 'cod' ||
              data.paymentProvider === 'simulated'
                ? data.paymentProvider
                : undefined,
            paymentStatus:
              data.paymentStatus === 'paid' ||
              data.paymentStatus === 'pending' ||
              data.paymentStatus === 'simulated'
                ? data.paymentStatus
                : undefined,
            razorpayOrderId:
              typeof data.razorpayOrderId === 'string' ? data.razorpayOrderId : undefined,
            razorpayPaymentId:
              typeof data.razorpayPaymentId === 'string' ? data.razorpayPaymentId : undefined,
            stripeSessionId: typeof data.stripeSessionId === 'string' ? data.stripeSessionId : undefined,
            cardLast4: typeof data.cardLast4 === 'string' ? data.cardLast4 : undefined,
            promoCode: typeof data.promoCode === 'string' ? data.promoCode : undefined,
            subtotal: typeof data.subtotal === 'number' ? data.subtotal : 0,
            discount: typeof data.discount === 'number' ? data.discount : 0,
            shippingFee: typeof data.shippingFee === 'number' ? data.shippingFee : 0,
            tax: typeof data.tax === 'number' ? data.tax : 0,
            total: typeof data.total === 'number' ? data.total : 0,
            itemCount: typeof data.itemCount === 'number' ? data.itemCount : 0,
            status: 'confirmed' as const,
            fulfillmentStatus:
              typeof data.fulfillmentStatus === 'string'
                ? (data.fulfillmentStatus as FulfillmentStatus)
                : 'confirmed',
            trackingNumber: typeof data.trackingNumber === 'string' ? data.trackingNumber : undefined,
            returnReason: typeof data.returnReason === 'string' ? data.returnReason : undefined,
            createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(orders);
    },
    (error) => {
      onError?.(error instanceof Error ? error : new Error('Failed to load store orders.'));
    }
  );
}

export async function updateOrderFulfillmentAdmin(
  ownerUid: string,
  orderId: string,
  updates: {
    fulfillmentStatus?: FulfillmentStatus;
    trackingNumber?: string;
    paymentStatus?: 'paid' | 'pending' | 'simulated';
  }
): Promise<void> {
  const safeOrderId = toSafeFirestoreId(orderId);
  const path = `users/${ownerUid}/orders/${safeOrderId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.fulfillmentStatus) payload.fulfillmentStatus = updates.fulfillmentStatus;
  if (typeof updates.trackingNumber === 'string') {
    payload.trackingNumber = updates.trackingNumber.trim().slice(0, 60);
  }
  if (updates.paymentStatus) payload.paymentStatus = updates.paymentStatus;
  try {
    await updateDoc(doc(db, 'users', ownerUid, 'orders', safeOrderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToPromoCodes(
  onData: (promos: CustomPromoCode[]) => void
): () => void {
  const q = query(collection(db, 'promoCodes'), limit(30));
  return onSnapshot(
    q,
    (snapshot) => {
      const promos: CustomPromoCode[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code ?? d.id).toUpperCase(),
          type:
            data.type === 'fixed' || data.type === 'freeship' ? data.type : 'percent',
          value: typeof data.value === 'number' ? data.value : 0,
          minSubtotal: typeof data.minSubtotal === 'number' ? data.minSubtotal : 0,
          description: String(data.description ?? ''),
          active: Boolean(data.active),
        };
      });
      onData(promos);
    },
    () => {
      onData([]);
    }
  );
}

export async function upsertPromoCodeAdmin(promo: CustomPromoCode): Promise<void> {
  const code = promo.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const codeId = toSafeFirestoreId(code);
  const ref = doc(db, 'promoCodes', codeId);
  const path = `promoCodes/${codeId}`;
  try {
    const existing = await getDoc(ref);
    const payload = {
      type: promo.type,
      value: Math.min(500, Math.max(0, Number(promo.value) || 0)),
      minSubtotal: Math.min(100000, Math.max(0, Number(promo.minSubtotal) || 0)),
      description: promo.description.trim().slice(0, 140) || 'Store promotion',
      active: Boolean(promo.active),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        code,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePromoCodeAdmin(codeId: string): Promise<void> {
  const safeId = toSafeFirestoreId(codeId);
  try {
    await deleteDoc(doc(db, 'promoCodes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `promoCodes/${safeId}`);
  }
}

