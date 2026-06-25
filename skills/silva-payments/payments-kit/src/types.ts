/** Money in MINOR units (cents/pence) plus an ISO currency. Never use floats. */
export interface Money {
  amount: number;
  currency: string;
}

export interface PaymentCapabilities {
  refunds: boolean;
  subscriptions: boolean;
  customerPortal: boolean;
}

export interface CreateCheckoutInput {
  amount: Money;
  /** Caller-supplied idempotency key. The SAME key must never double-charge. */
  idempotencyKey: string;
  description?: string;
  customerId?: string;
  metadata?: Record<string, string>;
}

export interface CheckoutSession {
  id: string;
  url: string;
  amount: Money;
  status: 'open' | 'complete';
}

export interface RefundInput {
  chargeId: string;
  /** Omit to refund the full charge. */
  amount?: Money;
  idempotencyKey: string;
}

export interface Refund {
  id: string;
  chargeId: string;
  amount: Money;
  status: 'succeeded' | 'pending';
}

export interface PaymentWebhookEvent {
  id: string;
  type: string;
  data: Record<string, unknown>;
}
