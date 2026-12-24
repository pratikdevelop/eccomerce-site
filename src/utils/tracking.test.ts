import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderTracking, generateTrackingNumber, getCarrierName } from './tracking';

test('generateTrackingNumber is deterministic and starts with VSP-TRK-', () => {
  const t1 = generateTrackingNumber('VSP-1234-ABCDE');
  const t2 = generateTrackingNumber('VSP-1234-ABCDE');
  assert.equal(t1, t2);
  assert.match(t1, /^VSP-TRK-1234ABCDE-\d{4}$/);
});

test('buildOrderTracking computes stages across elapsed time and honors overrides', () => {
  const baseTime = Date.UTC(2026, 0, 1, 10, 0, 0);
  const order = {
    orderNumber: 'VSP-9012-XYZ12',
    createdAtMs: baseTime,
    deliverySpeed: 'express' as const,
    paymentMethod: 'stripe' as const,
    paymentStatus: 'paid' as const,
  };

  const justPlaced = buildOrderTracking(order, { nowMs: baseTime + 10 * 60 * 1000 });
  assert.equal(justPlaced.stages.length, 5);
  assert.equal(justPlaced.currentStageIndex, 1);
  assert.equal(justPlaced.carrier, getCarrierName('express'));
  assert.equal(justPlaced.stages[1].label, 'Payment Verified via Stripe');
  assert.equal(justPlaced.progressPercent, 25);

  const delivered = buildOrderTracking(order, { nowMs: baseTime + 72 * 60 * 60 * 1000 });
  assert.equal(delivered.isDelivered, true);
  assert.equal(delivered.currentStageIndex, 4);
  assert.equal(delivered.progressPercent, 100);

  const previewed = buildOrderTracking(order, { nowMs: baseTime + 1000, stageOverride: 3 });
  assert.equal(previewed.currentStageIndex, 3);
  assert.equal(previewed.stages[3].state, 'current');
  assert.equal(previewed.stages[4].state, 'upcoming');
});

test('buildOrderTracking honors explicit fulfillmentStatus and custom tracking number', () => {
  const baseTime = Date.UTC(2026, 0, 1, 10, 0, 0);
  const tracking = buildOrderTracking(
    {
      orderNumber: 'VSP-9012-ADM99',
      createdAtMs: baseTime,
      deliverySpeed: 'standard',
      paymentMethod: 'card',
      fulfillmentStatus: 'in_transit',
      trackingNumber: 'UPS-1Z999AA10123456784',
    },
    { nowMs: baseTime + 5000 }
  );
  assert.equal(tracking.currentStageIndex, 3);
  assert.equal(tracking.trackingNumber, 'UPS-1Z999AA10123456784');
});

