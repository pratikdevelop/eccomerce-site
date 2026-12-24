export type DeliverySpeed = 'standard' | 'express';

export interface CartItem {
  productId: string;
  title: string;
  category: string;
  price: number;
  quantity: number;
  image: string;
  variantLabel?: string;
}

export interface CustomPromoCode {
  id?: string;
  code: string;
  type: 'percent' | 'fixed' | 'freeship';
  value: number;
  minSubtotal: number;
  description: string;
  active: boolean;
}

export interface WishlistItem {
  productId: string;
  title: string;
  category: string;
  price: number;
  image: string;
  ratingRate?: number;
}

export interface PromoEvaluation {
  code: string;
  label: string;
  discountAmount: number;
  waivesStandardShipping: boolean;
  error: string | null;
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  discount: number;
  shippingFee: number;
  tax: number;
  total: number;
  promoCode: string | null;
  promoLabel: string | null;
  deliverySpeed: DeliverySpeed;
  remainingForFreeShipping: number;
  qualifiesForFreeShipping: boolean;
}

export interface CheckoutFormData {
  customerName: string;
  customerEmail: string;
  phone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  deliverySpeed: DeliverySpeed;
  deliveryNotes: string;
  giftMessage: string;
  paymentMethod: 'card' | 'cod' | 'razorpay' | 'stripe';
  cardholderName: string;
  cardNumber: string;
  cardExpiry: string;
  cardCvc: string;
  saveAddress: boolean;
}

export const FREE_SHIPPING_THRESHOLD = 150;
export const STANDARD_SHIPPING_FEE = 12;
export const EXPRESS_SHIPPING_FEE = 18;
export const EXPRESS_DISCOUNTED_FEE = 8;
export const ESTIMATED_TAX_RATE = 0.0825;

export const PROMO_CODES = [
  { code: 'VELORIE10', description: '10% off your order subtotal' },
  { code: 'WELCOME15', description: '$15 off orders of $100 or more' },
  { code: 'FREESHIP', description: 'Free standard shipping on any order' },
] as const;

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) {
    return 1;
  }
  return Math.min(99, Math.max(1, Math.round(quantity)));
}

export function evaluatePromoCode(
  rawCode: string,
  subtotal: number,
  customPromos: CustomPromoCode[] = []
): PromoEvaluation {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return {
      code: '',
      label: '',
      discountAmount: 0,
      waivesStandardShipping: false,
      error: null,
    };
  }

  // Check active admin-managed custom promo codes first
  const matchedCustom = customPromos.find(
    (p) => p.active && p.code.trim().toUpperCase() === code
  );
  if (matchedCustom) {
    if (subtotal < matchedCustom.minSubtotal) {
      return {
        code,
        label: '',
        discountAmount: 0,
        waivesStandardShipping: false,
        error: `${code} requires a minimum subtotal of $${matchedCustom.minSubtotal.toFixed(2)}.`,
      };
    }
    if (matchedCustom.type === 'percent') {
      const pct = Math.min(90, Math.max(0, matchedCustom.value));
      return {
        code,
        label: matchedCustom.description || `${pct}% off subtotal`,
        discountAmount: roundCurrency((subtotal * pct) / 100),
        waivesStandardShipping: false,
        error: null,
      };
    }
    if (matchedCustom.type === 'fixed') {
      return {
        code,
        label: matchedCustom.description || `$${matchedCustom.value.toFixed(2)} off`,
        discountAmount: Math.min(subtotal, roundCurrency(Math.max(0, matchedCustom.value))),
        waivesStandardShipping: false,
        error: null,
      };
    }
    return {
      code,
      label: matchedCustom.description || 'Free standard shipping',
      discountAmount: 0,
      waivesStandardShipping: true,
      error: null,
    };
  }

  if (code === 'VELORIE10') {
    const discountAmount = roundCurrency(subtotal * 0.1);
    return {
      code,
      label: '10% off subtotal',
      discountAmount,
      waivesStandardShipping: false,
      error: null,
    };
  }

  if (code === 'WELCOME15') {
    if (subtotal < 100) {
      return {
        code,
        label: '',
        discountAmount: 0,
        waivesStandardShipping: false,
        error: 'WELCOME15 requires a minimum subtotal of $100.00.',
      };
    }
    return {
      code,
      label: '$15.00 welcome credit',
      discountAmount: 15,
      waivesStandardShipping: false,
      error: null,
    };
  }

  if (code === 'FREESHIP') {
    return {
      code,
      label: 'Free standard shipping',
      discountAmount: 0,
      waivesStandardShipping: true,
      error: null,
    };
  }

  return {
    code,
    label: '',
    discountAmount: 0,
    waivesStandardShipping: false,
    error: `Code "${code}" is not recognized. Try VELORIE10, WELCOME15, or FREESHIP.`,
  };
}

export function calculateCartTotals(
  items: CartItem[],
  options?: { promoCode?: string; deliverySpeed?: DeliverySpeed; customPromos?: CustomPromoCode[] }
): CartTotals {
  const deliverySpeed: DeliverySpeed = options?.deliverySpeed === 'express' ? 'express' : 'standard';
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = roundCurrency(items.reduce((sum, item) => sum + item.price * item.quantity, 0));

  const promo =
    items.length > 0 && options?.promoCode
      ? evaluatePromoCode(options.promoCode, subtotal, options?.customPromos)
      : { code: '', label: '', discountAmount: 0, waivesStandardShipping: false, error: null };

  const appliedDiscount = promo.error ? 0 : Math.min(subtotal, promo.discountAmount);
  const discountedSubtotal = roundCurrency(Math.max(0, subtotal - appliedDiscount));

  const qualifiesForFreeShipping =
    items.length > 0 && (subtotal >= FREE_SHIPPING_THRESHOLD || (!promo.error && promo.waivesStandardShipping));

  let shippingFee = 0;
  if (items.length > 0) {
    if (deliverySpeed === 'express') {
      shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? EXPRESS_DISCOUNTED_FEE : EXPRESS_SHIPPING_FEE;
    } else {
      shippingFee = qualifiesForFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
    }
  }

  const tax = items.length > 0 ? roundCurrency(discountedSubtotal * ESTIMATED_TAX_RATE) : 0;
  const total = roundCurrency(discountedSubtotal + shippingFee + tax);
  const remainingForFreeShipping =
    subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : roundCurrency(FREE_SHIPPING_THRESHOLD - subtotal);

  return {
    itemCount,
    subtotal,
    discount: appliedDiscount,
    shippingFee,
    tax,
    total,
    promoCode: promo.error || !promo.code ? null : promo.code,
    promoLabel: promo.error || !promo.label ? null : promo.label,
    deliverySpeed,
    remainingForFreeShipping,
    qualifiesForFreeShipping,
  };
}

export function addCartItem(
  items: CartItem[],
  product: {
    id: string;
    title: string;
    category: string;
    price: number;
    image: string;
    variantLabel?: string;
  },
  quantityToAdd = 1
): CartItem[] {
  const safeAdd = clampQuantity(quantityToAdd);
  const safeVariant = product.variantLabel?.trim().slice(0, 80) || undefined;
  const existingIndex = items.findIndex(
    (item) => item.productId === product.id && (item.variantLabel || undefined) === safeVariant
  );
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
        ...(safeVariant ? { variantLabel: safeVariant } : {}),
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
  nextQuantity: number,
  variantLabel?: string
): CartItem[] {
  const targetVariant = variantLabel?.trim() || undefined;
  const matchesTarget = (item: CartItem) =>
    item.productId === productId && (item.variantLabel || undefined) === targetVariant;

  if (nextQuantity <= 0) {
    return items.filter((item) => !matchesTarget(item));
  }
  const clamped = clampQuantity(nextQuantity);
  return items.map((item) => (matchesTarget(item) ? { ...item, quantity: clamped } : item));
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
        variantLabel: guestItem.variantLabel,
      },
      guestItem.quantity
    );
  }
  return merged;
}

export function mergeGuestAndRemoteWishlist(
  guestItems: WishlistItem[],
  remoteItems: WishlistItem[]
): WishlistItem[] {
  const byId = new Map<string, WishlistItem>();
  for (const item of remoteItems) {
    byId.set(item.productId, item);
  }
  for (const item of guestItems) {
    if (!byId.has(item.productId)) {
      byId.set(item.productId, item);
    }
  }
  return Array.from(byId.values());
}

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function extractCardLast4(raw: string): string | undefined {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return undefined;
  return digits.slice(-4);
}

export function isValidCardDigits(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 13 && digits.length <= 19;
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

  if (data.paymentMethod === 'card') {
    if (data.cardholderName.trim().length < 2) {
      errors.cardholderName = 'Enter the name printed on the card.';
    }
    if (!isValidCardDigits(data.cardNumber)) {
      errors.cardNumber = 'Enter a valid 13–19 digit test card number.';
    }
    const expiryMatch = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(data.cardExpiry.trim());
    if (!expiryMatch) {
      errors.cardExpiry = 'Use MM/YY format.';
    }
    if (!/^\d{3,4}$/.test(data.cardCvc.trim())) {
      errors.cardCvc = 'Enter a 3 or 4 digit security code.';
    }
  }

  return errors;
}

export function generateOrderNumber(): string {
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  const timePart = Date.now().toString().slice(-4);
  return `VSP-${timePart}-${randomPart}`;
}

export function generateOrderReceiptText(order: {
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
  createdAtMs: number;
  items?: CartItem[];
}): string {
  const lines = [
    'VELORIE — ORDER RECEIPT',
    '========================',
    `Order Number: #${order.orderNumber}`,
    `Date: ${new Date(order.createdAtMs).toLocaleString('en-US')}`,
    `Status: Confirmed — Preparing Shipment`,
    '',
    'SHIPPING DETAILS',
    `${order.customerName}`,
    `${order.customerEmail}${order.phone ? ` | ${order.phone}` : ''}`,
    `${order.shippingAddress}`,
    `${order.city} ${order.postalCode}`,
    `Method: ${order.deliverySpeed === 'express' ? 'Express Delivery' : 'Standard Delivery'}`,
  ];

  if (order.deliveryNotes) {
    lines.push(`Notes: ${order.deliveryNotes}`);
  }

  if (order.giftMessage && order.giftMessage.trim()) {
    lines.push('', 'GIFT NOTE', `"${order.giftMessage.trim()}"`);
  }

  lines.push('', 'PAYMENT');
  lines.push(
    order.paymentMethod === 'cod'
      ? 'Cash on Delivery'
      : order.paymentMethod === 'razorpay'
        ? `Razorpay${order.paymentStatus === 'paid' ? ' (Paid)' : ''}${order.razorpayPaymentId ? ` · Pay ID ${order.razorpayPaymentId}` : ''}`
        : order.paymentMethod === 'stripe'
          ? `Stripe Checkout${order.paymentStatus === 'paid' ? ' (Paid)' : ''}${order.stripeSessionId ? ` · Ref ${order.stripeSessionId.slice(-10)}` : ''}`
          : `Card (Simulated Checkout)${order.cardLast4 ? ` ending in ${order.cardLast4}` : ''}`
  );

  if (order.items && order.items.length > 0) {
    lines.push('', 'ITEMS');
    for (const item of order.items) {
      const lineTotal = (item.price * item.quantity).toFixed(2);
      const variantSuffix = item.variantLabel ? ` (${item.variantLabel})` : '';
      lines.push(`- ${item.title}${variantSuffix} x ${item.quantity} ... $${lineTotal}`);
    }
  }

  lines.push('', 'SUMMARY');
  lines.push(`Subtotal: $${order.subtotal.toFixed(2)}`);
  if (order.discount && order.discount > 0) {
    lines.push(
      `Discount${order.promoCode ? ` (${order.promoCode})` : ''}: -$${order.discount.toFixed(2)}`
    );
  }
  lines.push(`Shipping: ${order.shippingFee === 0 ? 'Free' : `$${order.shippingFee.toFixed(2)}`}`);
  if (typeof order.tax === 'number' && order.tax > 0) {
    lines.push(`Estimated Tax (8.25%): $${order.tax.toFixed(2)}`);
  }
  lines.push(`Total: $${order.total.toFixed(2)}`);
  lines.push('', 'Thank you for shopping with Velorie.');

  return lines.join('\n');
}
