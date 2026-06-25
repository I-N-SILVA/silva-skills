/**
 * TEMPLATE, StripePaymentAdapter. Implements BasePaymentAdapter on Stripe.
 * Lazy-import the Stripe SDK. Pass Stripe's `idempotencyKey` through on every
 * write so retries never double-charge. Webhook verify uses Stripe's own
 * signature check and THROWS on failure. Reference, not compiled here.
 */
import type Stripe from 'stripe';

import { BasePaymentAdapter, PaymentError, PAYMENT_ERROR_CODES } from '@yourorg/payments-kit';
import type {
  CheckoutSession,
  CreateCheckoutInput,
  PaymentCapabilities,
  PaymentWebhookEvent,
  Refund,
  RefundInput,
} from '@yourorg/payments-kit';

export interface StripeConfig {
  client: Stripe;
  successUrl: string;
  cancelUrl: string;
  webhookSecret: string;
}

export class StripePaymentAdapter extends BasePaymentAdapter {
  readonly name = 'stripe';
  readonly capabilities: PaymentCapabilities = { refunds: true, subscriptions: true, customerPortal: true };

  constructor(private readonly config: StripeConfig) {
    super();
  }

  async createCheckout(input: CreateCheckoutInput): Promise<CheckoutSession> {
    const session = await this.config.client.checkout.sessions.create(
      {
        mode: 'payment',
        success_url: this.config.successUrl,
        cancel_url: this.config.cancelUrl,
        customer: input.customerId,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: input.amount.currency.toLowerCase(),
              unit_amount: input.amount.amount,
              product_data: { name: input.description ?? 'Payment' },
            },
          },
        ],
        metadata: input.metadata,
      },
      { idempotencyKey: input.idempotencyKey }, // retries never double-charge
    );
    return {
      id: session.id,
      url: session.url ?? '',
      amount: input.amount,
      status: session.status === 'complete' ? 'complete' : 'open',
    };
  }

  async refund(input: RefundInput): Promise<Refund> {
    const refund = await this.config.client.refunds.create(
      { charge: input.chargeId, amount: input.amount?.amount },
      { idempotencyKey: input.idempotencyKey },
    );
    return {
      id: refund.id,
      chargeId: input.chargeId,
      amount: input.amount ?? { amount: refund.amount, currency: refund.currency.toUpperCase() },
      status: refund.status === 'succeeded' ? 'succeeded' : 'pending',
    };
  }

  verifyWebhook(headers: Record<string, string>, body: string, secret: string): void {
    try {
      this.config.client.webhooks.constructEvent(body, headers['stripe-signature'] ?? '', secret);
    } catch (err) {
      throw new PaymentError('stripe webhook signature invalid', PAYMENT_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID, {
        cause: String(err),
      });
    }
  }

  parseWebhook(body: string): PaymentWebhookEvent {
    const evt = JSON.parse(body) as { id: string; type: string; data?: { object?: Record<string, unknown> } };
    return { id: evt.id, type: evt.type, data: evt.data?.object ?? {} };
  }
}
