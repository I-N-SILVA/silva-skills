/**
 * Minimal typed error for the adapter layer. Zero dependencies.
 *
 * Replace with your project's BaseError hierarchy if you have one, the
 * only contract the kit relies on is `.code` for machine-readable
 * branching and `.context` for debugging payloads.
 */
export class AdapterError extends Error {
  readonly code: string;
  readonly context?: Record<string, unknown>;
  readonly cause?: unknown;

  constructor(
    message: string,
    code: string,
    options: { context?: Record<string, unknown>; cause?: unknown } = {},
  ) {
    super(message);
    this.name = 'AdapterError';
    this.code = code;
    this.context = options.context;
    this.cause = options.cause;
  }
}

/** Stable error codes the kit throws. Extend per integration. */
export const ADAPTER_ERROR_CODES = {
  NOT_IMPLEMENTED: 'ADAPTER_NOT_IMPLEMENTED',
  CIRCUIT_OPEN: 'ADAPTER_CIRCUIT_OPEN',
  INTERNAL: 'ADAPTER_INTERNAL',
  VERSION_UNKNOWN: 'ADAPTER_VERSION_UNKNOWN',
  CONTRACT_MISCONFIGURED: 'ADAPTER_CONTRACT_MISCONFIGURED',
  WEBHOOK_SIGNATURE_INVALID: 'ADAPTER_WEBHOOK_SIGNATURE_INVALID',
} as const;

export type AdapterErrorCode =
  (typeof ADAPTER_ERROR_CODES)[keyof typeof ADAPTER_ERROR_CODES];

export function toError(err: unknown): Error {
  if (err instanceof Error) return err;
  return new AdapterError(
    typeof err === 'string' ? err : 'Adapter call failed',
    ADAPTER_ERROR_CODES.INTERNAL,
    { context: { raw: String(err) } },
  );
}
