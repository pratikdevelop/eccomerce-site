import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCartItem,
  calculateCartTotals,
  mergeGuestAndRemoteCart,
  updateCartItemQuantity,
  validateCheckoutForm,
} from './cart';

test('addCartItem and updateCartItemQuantity maintain bounded quantities and totals', () => {
  let cart = addCartItem([], {
    id: 'p1',
    title: 'Lamp',
    category: 'lighting',
    price: 80,
    image: '',
  });
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 1);

  let totals = calculateCartTotals(cart);
  assert.equal(totals.subtotal, 80);
  assert.equal(totals.shippingFee, 12);
  assert.equal(totals.total, 92);
  assert.equal(totals.remainingForFreeShipping, 70);

  cart = updateCartItemQuantity(cart, 'p1', 2);
  totals = calculateCartTotals(cart);
  assert.equal(totals.subtotal, 160);
  assert.equal(totals.shippingFee, 0);
  assert.equal(totals.total, 160);
  assert.equal(totals.qualifiesForFreeShipping, true);

  cart = updateCartItemQuantity(cart, 'p1', 0);
  assert.equal(cart.length, 0);
  assert.equal(calculateCartTotals(cart).total, 0);
});

test('mergeGuestAndRemoteCart combines quantities cleanly', () => {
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
  assert.equal(merged.find((i) => i.productId === '2')?.quantity, 2);
});

test('validateCheckoutForm rejects empty or invalid inputs and accepts valid data', () => {
  const invalidErrors = validateCheckoutForm({
    customerName: 'A',
    customerEmail: 'bad-email',
    shippingAddress: '12',
    city: '',
    postalCode: '1',
    paymentMethod: 'card',
  });
  assert.ok(invalidErrors.customerName);
  assert.ok(invalidErrors.customerEmail);
  assert.ok(invalidErrors.shippingAddress);
  assert.ok(invalidErrors.city);
  assert.ok(invalidErrors.postalCode);

  const validErrors = validateCheckoutForm({
    customerName: 'Elena Vance',
    customerEmail: 'elena@example.com',
    shippingAddress: '412 Mercer Street, Apt 4B',
    city: 'New York',
    postalCode: '10013',
    paymentMethod: 'card',
  });
  assert.deepEqual(validErrors, {});
});
