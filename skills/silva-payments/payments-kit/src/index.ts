/**
 * @yourorg/payments-kit. Swappable payment processing behind Core.payments.
 * BasePaymentAdapter + MockPaymentAdapter (idempotent, refund-safe), with
 * Stripe as a vendor template. Zero runtime deps in the core.
 */
export { BasePaymentAdapter } from './BasePaymentAdapter.js';
export { MockPaymentAdapter } from './MockPaymentAdapter.js';
export { PaymentError, PAYMENT_ERROR_CODES, paymentNotImplemented } from './errors.js';
export type {
  CheckoutSession,
  CreateCheckoutInput,
  Money,
  PaymentCapabilities,
  PaymentWebhookEvent,
  Refund,
  RefundInput,
} from './types.js';
