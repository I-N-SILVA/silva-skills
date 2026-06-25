/**
 * BasePaymentAdapter. The payment contract every processor implements, behind
 * Core.payments. Webhook verification THROWS on failure (never returns false),
 * so a bad signature can never be mistaken for success. Optional surfaces
 * (customers, subscriptions) have throwing defaults.
 */
import { paymentNotImplemented } from './errors.js';
import type {
  CheckoutSession,
  CreateCheckoutInput,
  PaymentCapabilities,
  PaymentWebhookEvent,
  Refund,
  RefundInput,
} from './types.js';

export abstract class BasePaymentAdapter {
  abstract readonly name: string;
  abstract readonly capabilities: PaymentCapabilities;

  abstract createCheckout(input: CreateCheckoutInput): Promise<CheckoutSession>;
  abstract refund(input: RefundInput): Promise<Refund>;

  /** Throws on bad signature. Service treats a thrown error as 401. */
  abstract verifyWebhook(headers: Record<string, string>, body: string, secret: string): void;
  abstract parseWebhook(body: string): PaymentWebhookEvent;

  async createCustomer(_input: { email: string; metadata?: Record<string, string> }): Promise<{ id: string }> {
    throw paymentNotImplemented(this.name, 'createCustomer');
  }

  async initialize(): Promise<void> {
    return;
  }
}
