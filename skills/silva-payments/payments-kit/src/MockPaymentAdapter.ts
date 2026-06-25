/**
 * MockPaymentAdapter. A working in-memory processor for tests and local dev.
 * Demonstrates the two payment invariants every real adapter must honour:
 *   1. Idempotency: the same idempotencyKey returns the same session/refund,
 *      never a second charge.
 *   2. Refunds cannot exceed the original charge.
 * Webhook verification uses a shared-secret bearer scheme (throws on mismatch).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

import { PaymentError, PAYMENT_ERROR_CODES } from './errors.js';
import { BasePaymentAdapter } from './BasePaymentAdapter.js';
import type {
  CheckoutSession,
  CreateCheckoutInput,
  Money,
  PaymentCapabilities,
  PaymentWebhookEvent,
  Refund,
  RefundInput,
} from './types.js';

let counter = 0;
const id = (p: string): string => `${p}_${Date.now()}_${counter++}`;

export class MockPaymentAdapter extends BasePaymentAdapter {
  readonly name = 'mock';
  readonly capabilities: PaymentCapabilities = { refunds: true, subscriptions: false, customerPortal: false };

  private readonly sessions = new Map<string, CheckoutSession>(); // by idempotencyKey
  private readonly charges = new Map<string, Money>(); // chargeId -> amount
  private readonly refunds = new Map<string, Refund>(); // by idempotencyKey
  private readonly refundedByCharge = new Map<string, number>(); // chargeId -> minor units refunded

  async createCheckout(input: CreateCheckoutInput): Promise<CheckoutSession> {
    const existing = this.sessions.get(input.idempotencyKey);
    if (existing) return existing; // idempotent: no double charge

    const chargeId = id('ch');
    this.charges.set(chargeId, input.amount);
    const session: CheckoutSession = {
      id: chargeId,
      url: `https://mock.pay/${chargeId}`,
      amount: input.amount,
      status: 'complete',
    };
    this.sessions.set(input.idempotencyKey, session);
    return session;
  }

  async refund(input: RefundInput): Promise<Refund> {
    const existing = this.refunds.get(input.idempotencyKey);
    if (existing) return existing; // idempotent

    const charge = this.charges.get(input.chargeId);
    if (!charge) {
      throw new PaymentError(`Unknown charge '${input.chargeId}'`, PAYMENT_ERROR_CODES.UNKNOWN_CHARGE, { chargeId: input.chargeId });
    }
    const amount = input.amount ?? charge;
    const alreadyRefunded = this.refundedByCharge.get(input.chargeId) ?? 0;
    if (alreadyRefunded + amount.amount > charge.amount) {
      throw new PaymentError(
        `Refund exceeds charge: ${alreadyRefunded + amount.amount} > ${charge.amount}`,
        PAYMENT_ERROR_CODES.REFUND_EXCEEDS_CHARGE,
        { chargeId: input.chargeId },
      );
    }
    this.refundedByCharge.set(input.chargeId, alreadyRefunded + amount.amount);
    const refund: Refund = { id: id('re'), chargeId: input.chargeId, amount, status: 'succeeded' };
    this.refunds.set(input.idempotencyKey, refund);
    return refund;
  }

  verifyWebhook(headers: Record<string, string>, body: string, secret: string): void {
    const supplied = headers['mock-signature'] ?? '';
    const expected = createHmac('sha256', secret).update(body).digest('hex');
    const a = Buffer.from(supplied);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new PaymentError('webhook signature mismatch', PAYMENT_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID);
    }
  }

  parseWebhook(body: string): PaymentWebhookEvent {
    const parsed = JSON.parse(body) as { id?: string; type?: string; data?: Record<string, unknown> };
    return { id: parsed.id ?? 'evt_unknown', type: parsed.type ?? 'unknown', data: parsed.data ?? {} };
  }
}
