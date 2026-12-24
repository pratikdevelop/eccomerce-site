import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCartItem,
  calculateCartTotals,
  evaluatePromoCode,
  extractCardLast4,
  formatCardNumber,
  formatExpiry,
  generateOrderReceiptText,
  mergeGuestAndRemoteCart,
  mergeGuestAndRemoteWishlist,
  updateCartItemQuantity,
  validateCheckoutForm,
} from './cart';

test('calculateCartTotals applies promo codes, delivery speed, and estimated tax', () => {
  const cart = addCartItem([], {
    id: 'p1',
    title: 'Lamp',
    category: 'lighting',
    price: 100,
    image: '',
  });

  // Base standard shipping + 8.25% tax
  const standard = calculateCartTotals(cart);
  assert.equal(standard.subtotal, 100);
  assert.equal(standard.shippingFee, 12);
  assert.equal(standard.tax, 8.25);
  assert.equal(standard.total, 120.25);

  // VELORIE10: 10% off ($10), discounted subtotal $90, tax $7.43
  const withPromo = calculateCartTotals(cart, { promoCode: 'VELORIE10' });
  assert.equal(withPromo.discount, 10);
  assert.equal(withPromo.promoCode, 'VELORIE10');
  assert.equal(withPromo.tax, 7.43);

  // FREESHIP removes standard shipping fee
  const freeShip = calculateCartTotals(cart, { promoCode: 'FREESHIP', deliverySpeed: 'standard' });
  assert.equal(freeShip.shippingFee, 0);

  // Express shipping
  const express = calculateCartTotals(cart, { deliverySpeed: 'express' });
  assert.equal(express.shippingFee, 18);

  // WELCOME15 rejects subtotals under $100
  const rejected = evaluatePromoCode('WELCOME15', 80);
  assert.ok(rejected.error);

  const removed = updateCartItemQuantity(cart, 'p1', 0);
  assert.equal(calculateCartTotals(removed).total, 0);
});

test('mergeGuestAndRemoteCart and wishlist merge cleanly', () => {
  const guest = [
    { productId: '1', title: 'Watch', category: 'watches', price: 120, quantity: 1, image: '' },
    { productId: '2', title: 'Scent', category: 'fragrances', price: 90, quantity: 2, image: '' },
  ];
  const remote = [
    { productId: '1', title: 'Watch', category: 'watches', price: 120, quantity: 2, image: '' },
  ];
  const merged = mergeGuestAndRemoteCart(guest, remote);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((i) => i.productId === '1')?.quantity, 3);

  const mergedWish = mergeGuestAndRemoteWishlist(
    [{ productId: 'a', title: 'Lamp', category: 'lighting', price: 100, image: '' }],
    [
      { productId: 'a', title: 'Lamp', category: 'lighting', price: 100, image: '' },
      { productId: 'b', title: 'Chair', category: 'furniture', price: 300, image: '' },
    ]
  );
  assert.equal(mergedWish.length, 2);
});

test('card formatting, checkout validation, and receipt text generation work accurately', () => {
  assert.equal(formatCardNumber('4242424242424242'), '4242 4242 4242 4242');
  assert.equal(formatExpiry('1229'), '12/29');
  assert.equal(extractCardLast4('4242 4242 4242 4242'), '4242');

  const invalid = validateCheckoutForm({
    customerName: 'A',
    customerEmail: 'bad',
    phone: '',
    shippingAddress: '12',
    city: '',
    postalCode: '1',
    deliverySpeed: 'standard',
    deliveryNotes: '',
    giftMessage: '',
    paymentMethod: 'card',
    cardholderName: '',
    cardNumber: '123',
    cardExpiry: '13/99',
    cardCvc: '1',
    saveAddress: false,
  });
  assert.ok(invalid.customerName);
  assert.ok(invalid.cardNumber);
  assert.ok(invalid.cardExpiry);
  assert.ok(invalid.cardCvc);

  const valid = validateCheckoutForm({
    customerName: 'Elena Vance',
    customerEmail: 'elena@example.com',
    phone: '212-555-0192',
    shippingAddress: '412 Mercer Street, Apt 4B',
    city: 'New York',
    postalCode: '10013',
    deliverySpeed: 'express',
    deliveryNotes: 'Leave with concierge',
    giftMessage: 'Happy Housewarming!',
    paymentMethod: 'card',
    cardholderName: 'Elena Vance',
    cardNumber: '4242 4242 4242 4242',
    cardExpiry: '08/29',
    cardCvc: '424',
    saveAddress: true,
  });
  assert.deepEqual(valid, {});

  const receipt = generateOrderReceiptText({
    orderNumber: 'VSP-1234-ABCD',
    customerName: 'Elena Vance',
    customerEmail: 'elena@example.com',
    shippingAddress: '412 Mercer Street',
    city: 'New York',
    postalCode: '10013',
    giftMessage: 'Happy Housewarming!',
    paymentMethod: 'razorpay',
    paymentStatus: 'paid',
    razorpayPaymentId: 'pay_ABC123456',
    subtotal: 200,
    discount: 20,
    promoCode: 'VELORIE10',
    shippingFee: 0,
    tax: 14.85,
    total: 194.85,
    createdAtMs: Date.now(),
    items: [{ productId: '1', title: 'Lamp', category: 'lighting', price: 200, quantity: 1, image: '' }],
  });
  assert.match(receipt, /VSP-1234-ABCD/);
  assert.match(receipt, /VELORIE10/);
  assert.match(receipt, /VELORIE — ORDER RECEIPT/);
  assert.match(receipt, /GIFT NOTE/);
  assert.match(receipt, /Happy Housewarming!/);
  assert.match(receipt, /Razorpay \(Paid\)/);
  assert.match(receipt, /pay_ABC123456/);
});

test('variant-aware cart lines and custom admin promo codes work accurately', () => {
  let cart = addCartItem([], {
    id: 'chair-1',
    title: 'Atelier Chair',
    category: 'furniture',
    price: 300,
    image: '',
    variantLabel: 'Natural Oak / Standard',
  });
  cart = addCartItem(cart, {
    id: 'chair-1',
    title: 'Atelier Chair',
    category: 'furniture',
    price: 345,
    image: '',
    variantLabel: 'Smoked Walnut / Standard',
  });
  assert.equal(cart.length, 2);

  cart = updateCartItemQuantity(cart, 'chair-1', 3, 'Smoked Walnut / Standard');
  assert.equal(cart.find((i) => i.variantLabel === 'Natural Oak / Standard')?.quantity, 1);
  assert.equal(cart.find((i) => i.variantLabel === 'Smoked Walnut / Standard')?.quantity, 3);

  const afterRemove = updateCartItemQuantity(cart, 'chair-1', 0, 'Natural Oak / Standard');
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].variantLabel, 'Smoked Walnut / Standard');

  const customPromos = [
    {
      code: 'STUDIO20',
      type: 'percent' as const,
      value: 20,
      minSubtotal: 200,
      description: '20% off studio launch',
      active: true,
    },
    {
      code: 'PAUSED50',
      type: 'fixed' as const,
      value: 50,
      minSubtotal: 0,
      description: 'Paused promo',
      active: false,
    },
  ];
  const applied = evaluatePromoCode('STUDIO20', 500, customPromos);
  assert.equal(applied.error, null);
  assert.equal(applied.discountAmount, 100);

  const paused = evaluatePromoCode('PAUSED50', 500, customPromos);
  assert.ok(paused.error);
});

