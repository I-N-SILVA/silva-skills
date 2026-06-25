import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHmac } from 'node:crypto';

import { MockPaymentAdapter, PaymentError, type Money } from '../src/index.js';

const gbp = (amount: number): Money => ({ amount, currency: 'GBP' });

test('createCheckout is idempotent: same key never double-charges', async () => {
  const pay = new MockPaymentAdapter();
  const a = await pay.createCheckout({ amount: gbp(1000), idempotencyKey: 'order-1' });
  const b = await pay.createCheckout({ amount: gbp(1000), idempotencyKey: 'order-1' });
  assert.equal(a.id, b.id); // same session, not a second charge
  assert.equal(a.status, 'complete');
});

test('refund is idempotent and cannot exceed the charge', async () => {
  const pay = new MockPaymentAdapter();
  const session = await pay.createCheckout({ amount: gbp(1000), idempotencyKey: 'o2' });

  const r1 = await pay.refund({ chargeId: session.id, amount: gbp(400), idempotencyKey: 'rf-1' });
  const r1again = await pay.refund({ chargeId: session.id, amount: gbp(400), idempotencyKey: 'rf-1' });
  assert.equal(r1.id, r1again.id); // idempotent

  // 400 already refunded; another 700 would exceed 1000.
  await assert.rejects(
    pay.refund({ chargeId: session.id, amount: gbp(700), idempotencyKey: 'rf-2' }),
    (e: PaymentError) => e.code === 'PAYMENT_REFUND_EXCEEDS_CHARGE',
  );
});

test('refund on unknown charge throws', async () => {
  const pay = new MockPaymentAdapter();
  await assert.rejects(
    pay.refund({ chargeId: 'nope', idempotencyKey: 'x' }),
    (e: PaymentError) => e.code === 'PAYMENT_UNKNOWN_CHARGE',
  );
});

test('verifyWebhook throws on bad signature, passes on good', () => {
  const pay = new MockPaymentAdapter();
  const body = JSON.stringify({ id: 'evt_1', type: 'checkout.completed' });
  const good = createHmac('sha256', 'whsec').update(body).digest('hex');
  pay.verifyWebhook({ 'mock-signature': good }, body, 'whsec'); // no throw
  assert.throws(
    () => pay.verifyWebhook({ 'mock-signature': 'bad' }, body, 'whsec'),
    (e: PaymentError) => e.code === 'PAYMENT_WEBHOOK_SIGNATURE_INVALID',
  );
  assert.deepEqual(pay.parseWebhook(body), { id: 'evt_1', type: 'checkout.completed', data: {} });
});
