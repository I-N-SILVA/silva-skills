export class PaymentError extends Error {
  readonly code: string;
  readonly context?: Record<string, unknown>;
  constructor(message: string, code: string, context?: Record<string, unknown>) {
    super(message);
    this.name = 'PaymentError';
    this.code = code;
    this.context = context;
  }
}

export const PAYMENT_ERROR_CODES = {
  NOT_IMPLEMENTED: 'PAYMENT_NOT_IMPLEMENTED',
  WEBHOOK_SIGNATURE_INVALID: 'PAYMENT_WEBHOOK_SIGNATURE_INVALID',
  REFUND_EXCEEDS_CHARGE: 'PAYMENT_REFUND_EXCEEDS_CHARGE',
  UNKNOWN_CHARGE: 'PAYMENT_UNKNOWN_CHARGE',
} as const;

export function paymentNotImplemented(provider: string, method: string): PaymentError {
  return new PaymentError(
    `${provider} payment adapter does not implement '${method}'`,
    PAYMENT_ERROR_CODES.NOT_IMPLEMENTED,
    { provider, method },
  );
}
