import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);

test('firestore.rules enforces Eight Pillars security invariants', () => {
  assert.match(rulesContent, /rules_version = '2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /isValidId\(userId\)/);
  assert.match(rulesContent, /isValidUserProfile\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidSavedAddress\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidCartItem\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidWishlistItem\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidOrder\(incoming\(\)\)/);
  assert.match(rulesContent, /'razorpay'/);
  assert.match(rulesContent, /'stripe'/);
  assert.match(rulesContent, /giftMessage/);
  assert.match(rulesContent, /razorpayOrderId/);
  assert.match(rulesContent, /razorpayPaymentId/);
  assert.match(rulesContent, /isValidOrderItem\(incoming\(\), orderId\)/);
  assert.match(rulesContent, /isValidApiPreference\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidProductReview\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidPromoCode\(incoming\(\)\)/);
  assert.match(rulesContent, /pratikraut88895@gmail\.com/);
  assert.match(rulesContent, /existsAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\/orders\/\$\(orderId\)\)/);
  assert.match(rulesContent, /allow list: if \(isOwner\(userId\) && existing\(\)\.userId == request\.auth\.uid\) \|\| isAdmin\(\);/);
});

test('firebase-blueprint.json defines all 9 Firestore paths and matching entities', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.deepEqual(paths, [
    '/users/{userId}',
    '/users/{userId}/addresses/{addressId}',
    '/users/{userId}/cartItems/{itemId}',
    '/users/{userId}/wishlist/{itemId}',
    '/users/{userId}/orders/{orderId}',
    '/users/{userId}/orders/{orderId}/items/{itemId}',
    '/users/{userId}/preferences/{prefId}',
    '/productReviews/{reviewId}',
    '/promoCodes/{codeId}',
  ]);
  for (const entityKey of Object.keys(blueprint.entities)) {
    assert.equal(blueprint.entities[entityKey].type, 'object');
  }
});
