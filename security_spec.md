# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Identity & PII Isolation**: `/users/{userId}` and all subcollections (`cartItems`, `orders`, `preferences`) are strictly private to the authenticated, email-verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **Master Gate & Relational Sync**:
   - Cart items in `/users/{userId}/cartItems/{itemId}` require the parent user profile document to exist or match `userId == request.auth.uid`.
   - Order line items in `/users/{userId}/orders/{orderId}/items/{itemId}` require the parent order `/users/{userId}/orders/{orderId}` to exist (via `existsAfter` for atomic batch checkout or `exists`), enforcing `userId == request.auth.uid` and `orderId == orderId`.
3. **Immutable Terminal Orders**: Placed orders have `status == 'confirmed'` and cannot be updated or deleted once placed, preserving purchase audit integrity.
4. **Strict Timestamps & Bounds**: `createdAt` and `updatedAt` must equal `request.time`; all string fields have strict `size()` limits; numeric prices, fees, totals, and quantities are range-checked (`price >= 0 && price <= 1000000`, `quantity >= 1 && quantity <= 99`).
5. **No Shadow Fields**: Every `create` checks `keys().hasAll(...) && keys().hasOnly(...)`; every `update` checks `diff(existing()).affectedKeys().hasOnly(...)` and runs `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-User Profile Hijack**: Authenticated user B attempts `set` on `/users/userA` with `uid: "userA"` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile**: User A attempts `create` on `/users/userA` adding `isAdmin: true` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: User A with `email_verified: false` attempts `create` on `/users/userA/cartItems/item1` -> `PERMISSION_DENIED`.
4. **Negative Price Injection**: User A attempts `create` on `/users/userA/cartItems/item1` with `price: -50` -> `PERMISSION_DENIED`.
5. **Excessive Quantity Exhaustion**: User A attempts `update` on `/users/userA/cartItems/item1` with `quantity: 50000` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: User A attempts `create` on `/users/userA/orders/ord1` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
7. **Orphaned Order Item Write**: User A attempts `create` on `/users/userA/orders/nonexistent/items/i1` without an existing or atomic parent order -> `PERMISSION_DENIED`.
8. **Terminal Order Tampering**: User A attempts `update` on `/users/userA/orders/ord1` to alter `total: 0` or `status: 'refunded'` -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: User A attempts `create` on `/users/userA/cartItems/bad..id$!` -> `PERMISSION_DENIED` (`isValidId` rejects).
10. **1MB String Exhaustion**: User A attempts `create` on `/users/userA/cartItems/item1` with 20,000-character `title` -> `PERMISSION_DENIED`.
11. **Blanket List Scraping**: User B attempts `list` on `/users/userA/orders` -> `PERMISSION_DENIED` (`resource.data.userId == request.auth.uid` and `userId == request.auth.uid` reject).
12. **Secret Exfiltration / Invalid Preset**: User A attempts `create` on `/users/userA/preferences/apiConfig` with invalid `preset: "malicious"` or missing `headerType` -> `PERMISSION_DENIED`.
