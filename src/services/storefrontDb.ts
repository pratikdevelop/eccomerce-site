import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CartItem, CartTotals, CheckoutFormData } from '../utils/cart';
import { ApiConfig, ApiHeaderType, ApiSourcePreset } from '../utils/catalog';

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: 'card' | 'cod';
  subtotal: number;
  shippingFee: number;
  total: number;
  itemCount: number;
  status: 'confirmed';
  createdAtMs: number;
  items?: CartItem[];
}

export function toSafeFirestoreId(rawId: string): string {
  const sanitized = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return sanitized.length > 0 ? sanitized : 'item-1';
}

export async function ensureUserProfile(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const safeEmail = (user.email || `${user.uid}@example.com`).slice(0, 254);
  const safeDisplayName = (user.displayName || safeEmail.split('@')[0] || 'Shopper').slice(0, 120);
  const safePhoto = user.photoURL ? user.photoURL.slice(0, 500) : undefined;

  try {
    const existingSnap = await getDoc(userRef);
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
      await setDoc(userRef, createPayload);
    } else {
      const updatePayload: Record<string, unknown> = {
        email: safeEmail,
        displayName: safeDisplayName,
        updatedAt: serverTimestamp(),
      };
      if (safePhoto) {
        updatePayload.photoURL = safePhoto;
      }
      await updateDoc(userRef, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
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
  const safeId = toSafeFirestoreId(item.productId);
  const path = `users/${uid}/cartItems/${safeId}`;
  const itemRef = doc(db, 'users', uid, 'cartItems', safeId);

  try {
    const existingSnap = await getDoc(itemRef);
    if (existingSnap.exists()) {
      await updateDoc(itemRef, {
        title: item.title.slice(0, 200),
        category: item.category.slice(0, 80),
        price: Math.min(1000000, Math.max(0, item.price)),
        quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
        image: item.image.slice(0, 1000),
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
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRemoteCartItem(uid: string, productId: string): Promise<void> {
  const safeId = toSafeFirestoreId(productId);
  const path = `users/${uid}/cartItems/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cartItems', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function placeOrderInFirestore(
  uid: string,
  params: {
    orderNumber: string;
    formData: CheckoutFormData;
    totals: CartTotals;
    items: CartItem[];
  }
): Promise<PlacedOrder> {
  const orderId = toSafeFirestoreId(params.orderNumber);
  const orderPath = `users/${uid}/orders/${orderId}`;
  const orderRef = doc(db, 'users', uid, 'orders', orderId);

  try {
    const batch = writeBatch(db);

    batch.set(orderRef, {
      userId: uid,
      orderNumber: params.orderNumber.slice(0, 40),
      customerName: params.formData.customerName.trim().slice(0, 120),
      customerEmail: params.formData.customerEmail.trim().slice(0, 254),
      shippingAddress: params.formData.shippingAddress.trim().slice(0, 250),
      city: params.formData.city.trim().slice(0, 100),
      postalCode: params.formData.postalCode.trim().slice(0, 24),
      paymentMethod: params.formData.paymentMethod,
      subtotal: params.totals.subtotal,
      shippingFee: params.totals.shippingFee,
      total: params.totals.total,
      itemCount: params.totals.itemCount,
      status: 'confirmed',
      createdAt: serverTimestamp(),
    });

    for (const item of params.items) {
      const safeItemId = toSafeFirestoreId(item.productId);
      const orderItemRef = doc(db, 'users', uid, 'orders', orderId, 'items', safeItemId);
      batch.set(orderItemRef, {
        userId: uid,
        orderId,
        productId: item.productId.slice(0, 128),
        title: item.title.slice(0, 200),
        price: Math.min(1000000, Math.max(0, item.price)),
        quantity: Math.min(99, Math.max(1, Math.round(item.quantity))),
        image: item.image.slice(0, 1000),
      });

      const cartItemRef = doc(db, 'users', uid, 'cartItems', safeItemId);
      batch.delete(cartItemRef);
    }

    await batch.commit();

    return {
      id: orderId,
      orderNumber: params.orderNumber,
      customerName: params.formData.customerName.trim(),
      customerEmail: params.formData.customerEmail.trim(),
      shippingAddress: params.formData.shippingAddress.trim(),
      city: params.formData.city.trim(),
      postalCode: params.formData.postalCode.trim(),
      paymentMethod: params.formData.paymentMethod,
      subtotal: params.totals.subtotal,
      shippingFee: params.totals.shippingFee,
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
            orderNumber: String(data.orderNumber ?? d.id),
            customerName: String(data.customerName ?? ''),
            customerEmail: String(data.customerEmail ?? ''),
            shippingAddress: String(data.shippingAddress ?? ''),
            city: String(data.city ?? ''),
            postalCode: String(data.postalCode ?? ''),
            paymentMethod: (data.paymentMethod === 'cod' ? 'cod' : 'card') as 'card' | 'cod',
            subtotal: typeof data.subtotal === 'number' ? data.subtotal : 0,
            shippingFee: typeof data.shippingFee === 'number' ? data.shippingFee : 0,
            total: typeof data.total === 'number' ? data.total : 0,
            itemCount: typeof data.itemCount === 'number' ? data.itemCount : 0,
            status: 'confirmed' as const,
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
    if (existingSnap.exists()) {
      await updateDoc(prefRef, {
        preset: config.preset,
        endpointUrl: safeEndpoint,
        headerType: config.headerType,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(prefRef, {
        userId: uid,
        preset: config.preset,
        endpointUrl: safeEndpoint,
        headerType: config.headerType,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadApiPreference(
  uid: string
): Promise<{ preset: ApiSourcePreset; endpointUrl: string; headerType: ApiHeaderType } | null> {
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
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
