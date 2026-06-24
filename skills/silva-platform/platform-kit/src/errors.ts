/**
 * BaseError hierarchy. Every thrown error in the platform extends this so
 * callers get a machine-readable `code`, a safe-to-display `userMessage`,
 * a `correlationId` for tracing, and a `context` bag for debugging, and
 * one serializer for logs/HTTP responses.
 *
 * Generalized from @plyaz/errors. Subclass per package
 * (CorePackageError, ApiPackageError, ValidationError, …).
 */
export interface BaseErrorOptions {
  /** Safe message to show an end user (no internals). Falls back to a generic string. */
  userMessage?: string;
  /** Request-lifecycle correlation id for tracing across services. */
  correlationId?: string;
  /** Arbitrary debugging payload, never shown to users. */
  context?: Record<string, unknown>;
  /** Original error this wraps. */
  cause?: unknown;
}

export interface SerializedError {
  name: string;
  message: string;
  code: string;
  userMessage: string;
  correlationId?: string;
  context?: Record<string, unknown>;
  stack?: string;
}

const GENERIC_USER_MESSAGE = 'Something went wrong. Please try again.';

export abstract class BaseError extends Error {
  readonly code: string;
  readonly userMessage: string;
  readonly correlationId?: string;
  readonly context?: Record<string, unknown>;
  override readonly cause?: unknown;

  constructor(message: string, code: string, options: BaseErrorOptions = {}) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.userMessage = options.userMessage ?? GENERIC_USER_MESSAGE;
    this.correlationId = options.correlationId;
    this.context = options.context;
    this.cause = options.cause;
    // Restore prototype chain (transpilation-safe instanceof).
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /** One shape for logs + HTTP responses. Strip `stack` in production responses. */
  serialize(includeStack = false): SerializedError {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      userMessage: this.userMessage,
      correlationId: this.correlationId,
      context: this.context,
      stack: includeStack ? this.stack : undefined,
    };
  }
}

export class ValidationError extends BaseError {}
export class CorePackageError extends BaseError {}
export class ConfigError extends BaseError {}
export class NotFoundError extends BaseError {}

export const PLATFORM_ERROR_CODES = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  SERVICE_NOT_REGISTERED: 'SERVICE_NOT_REGISTERED',
  CONFIG_MISSING: 'CONFIG_MISSING',
  INTERNAL: 'INTERNAL',
} as const;

export type PlatformErrorCode =
  (typeof PLATFORM_ERROR_CODES)[keyof typeof PLATFORM_ERROR_CODES];
