export interface CartItem {
  productId: string;
  title: string;
  category: string;
  price: number;
  quantity: number;
  image: string;
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  remainingForFreeShipping: number;
  qualifiesForFreeShipping: boolean;
}

export interface CheckoutFormData {
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: 'card' | 'cod';
}

export const FREE_SHIPPING_THRESHOLD = 150;
export const STANDARD_SHIPPING_FEE = 12;

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) {
    return 1;
  }
  return Math.min(99, Math.max(1, Math.round(quantity)));
}

export function calculateCartTotals(items: CartItem[]): CartTotals {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  );
  const qualifiesForFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0;
  const shippingFee = items.length === 0 || qualifiesForFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const total = roundCurrency(subtotal + shippingFee);
  const remainingForFreeShipping =
    subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : roundCurrency(FREE_SHIPPING_THRESHOLD - subtotal);

  return {
    itemCount,
    subtotal,
    shippingFee,
    total,
    remainingForFreeShipping,
    qualifiesForFreeShipping: items.length > 0 && subtotal >= FREE_SHIPPING_THRESHOLD,
  };
}

export function addCartItem(
  items: CartItem[],
  product: { id: string; title: string; category: string; price: number; image: string },
  quantityToAdd = 1
): CartItem[] {
  const safeAdd = clampQuantity(quantityToAdd);
  const existingIndex = items.findIndex((item) => item.productId === product.id);
  if (existingIndex === -1) {
    return [
      ...items,
      {
        productId: product.id,
        title: product.title.slice(0, 200),
        category: product.category.slice(0, 80),
        price: roundCurrency(Math.max(0, product.price)),
        quantity: safeAdd,
        image: product.image.slice(0, 1000),
      },
    ];
  }

  return items.map((item, idx) =>
    idx === existingIndex
      ? {
          ...item,
          quantity: clampQuantity(item.quantity + safeAdd),
        }
      : item
  );
}

export function updateCartItemQuantity(
  items: CartItem[],
  productId: string,
  nextQuantity: number
): CartItem[] {
  if (nextQuantity <= 0) {
    return items.filter((item) => item.productId !== productId);
  }
  const clamped = clampQuantity(nextQuantity);
  return items.map((item) =>
    item.productId === productId ? { ...item, quantity: clamped } : item
  );
}

export function mergeGuestAndRemoteCart(
  guestItems: CartItem[],
  remoteItems: CartItem[]
): CartItem[] {
  let merged = [...remoteItems];
  for (const guestItem of guestItems) {
    merged = addCartItem(
      merged,
      {
        id: guestItem.productId,
        title: guestItem.title,
        category: guestItem.category,
        price: guestItem.price,
        image: guestItem.image,
      },
      guestItem.quantity
    );
  }
  return merged;
}

export function validateCheckoutForm(data: CheckoutFormData): Record<string, string> {
  const errors: Record<string, string> = {};

  if (data.customerName.trim().length < 2) {
    errors.customerName = 'Please enter your full name (at least 2 characters).';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(data.customerEmail.trim())) {
    errors.customerEmail = 'Please enter a valid email address.';
  }
  if (data.shippingAddress.trim().length < 4) {
    errors.shippingAddress = 'Please enter a complete street address.';
  }
  if (data.city.trim().length < 2) {
    errors.city = 'Please enter your city.';
  }
  if (data.postalCode.trim().length < 2) {
    errors.postalCode = 'Please enter a valid postal code.';
  }

  return errors;
}

export function generateOrderNumber(): string {
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  const timePart = Date.now().toString().slice(-4);
  return `VSP-${timePart}-${randomPart}`;
}
