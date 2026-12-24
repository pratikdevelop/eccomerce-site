import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSampleRazorpayPayload,
  isSupportedRazorpayEvent,
  RAZORPAY_WEBHOOK_EVENTS,
  sanitizeRazorpayEntityId,
} from './razorpayWebhooks.ts';

test('supports all listed Razorpay simulation events and rejects unknown ones', () => {
  assert.ok(RAZORPAY_WEBHOOK_EVENTS.length >= 10);
  assert.equal(isSupportedRazorpayEvent('payment.captured'), true);
  assert.equal(isSupportedRazorpayEvent('order.paid'), true);
  assert.equal(isSupportedRazorpayEvent('subscription.activated'), true);
  assert.equal(isSupportedRazorpayEvent('payment.unknown_event'), false);
  assert.equal(isSupportedRazorpayEvent(''), false);
});

test('sanitizes valid Razorpay entity IDs and falls back safely on malformed input', () => {
  assert.equal(sanitizeRazorpayEntityId('order_AbC12345', 'order', 'FALLBACK1'), 'order_AbC12345');
  assert.equal(sanitizeRazorpayEntityId('bad-id;drop', 'pay', 'Sim9999'), 'pay_Sim9999');
  assert.equal(sanitizeRazorpayEntityId(undefined, 'sub', 'Sub!@#12'), 'sub_Sub12');
});

test('builds realistic payment.captured payload with paise conversion', () => {
  const payload = buildSampleRazorpayPayload({
    event: 'payment.captured',
    orderId: 'order_SimOrder01',
    paymentId: 'pay_SimPay001',
    subscriptionId: 'sub_SimSub001',
    refundId: 'rfnd_SimRef001',
    amountInr: 1250.5,
    nowUnixSec: 1700000000,
  });

  assert.equal(payload.event, 'payment.captured');
  assert.deepEqual(payload.contains, ['payment']);
  const entity = (payload.payload as { payment: { entity: Record<string, unknown> } }).payment.entity;
  assert.equal(entity.id, 'pay_SimPay001');
  assert.equal(entity.order_id, 'order_SimOrder01');
  assert.equal(entity.amount, 125050);
  assert.equal(entity.status, 'captured');
});

test('builds subscription.activated and refund.processed payloads cleanly', () => {
  const subPayload = buildSampleRazorpayPayload({
    event: 'subscription.activated',
    orderId: 'order_SimOrder02',
    paymentId: 'pay_SimPay002',
    subscriptionId: 'sub_SimSub002',
    refundId: 'rfnd_SimRef002',
    amountInr: 999,
    nowUnixSec: 1700000100,
  });
  assert.deepEqual(subPayload.contains, ['subscription']);
  const subEntity = (subPayload.payload as { subscription: { entity: Record<string, unknown> } })
    .subscription.entity;
  assert.equal(subEntity.id, 'sub_SimSub002');
  assert.equal(subEntity.status, 'active');

  const refundPayload = buildSampleRazorpayPayload({
    event: 'refund.processed',
    orderId: 'order_SimOrder02',
    paymentId: 'pay_SimPay002',
    subscriptionId: 'sub_SimSub002',
    refundId: 'rfnd_SimRef002',
    amountInr: 999,
    nowUnixSec: 1700000100,
  });
  assert.deepEqual(refundPayload.contains, ['refund']);
  const refundEntity = (refundPayload.payload as { refund: { entity: Record<string, unknown> } })
    .refund.entity;
  assert.equal(refundEntity.id, 'rfnd_SimRef002');
  assert.equal(refundEntity.payment_id, 'pay_SimPay002');
});
