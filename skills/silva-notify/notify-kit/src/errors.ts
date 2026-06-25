export class NotifyError extends Error {
  readonly code: string;
  readonly context?: Record<string, unknown>;
  constructor(message: string, code: string, context?: Record<string, unknown>) {
    super(message);
    this.name = 'NotifyError';
    this.code = code;
    this.context = context;
  }
}

export const NOTIFY_ERROR_CODES = {
  NOT_IMPLEMENTED: 'NOTIFY_NOT_IMPLEMENTED',
  INVALID_RECIPIENT: 'NOTIFY_INVALID_RECIPIENT',
  SEND_FAILED: 'NOTIFY_SEND_FAILED',
} as const;

export function notifyNotImplemented(provider: string, method: string): NotifyError {
  return new NotifyError(
    `${provider} notification adapter does not implement '${method}'`,
    NOTIFY_ERROR_CODES.NOT_IMPLEMENTED,
    { provider, method },
  );
}
