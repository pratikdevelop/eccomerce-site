export const ADMIN_EMAIL = 'pratikraut88895@gmail.com';

export type FulfillmentStatus =
  | 'confirmed'
  | 'payment_verified'
  | 'preparing'
  | 'in_transit'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'returned';

export const FULFILLMENT_STATUS_LABELS: Record<FulfillmentStatus, string> = {
  confirmed: 'Order Confirmed',
  payment_verified: 'Payment Verified',
  preparing: 'Preparing Shipment',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  return_requested: 'Return Requested',
  returned: 'Returned & Refunded',
};

export const FULFILLMENT_STATUS_LIST: FulfillmentStatus[] = [
  'confirmed',
  'payment_verified',
  'preparing',
  'in_transit',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
];

export const RETURN_REASONS = [
  'Changed my mind',
  'Item arrived damaged',
  'Wrong size or finish selected',
  'Not as expected from photos',
  'Shipping delay / duplicate order',
] as const;

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
}
