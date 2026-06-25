export class StorageError extends Error {
  readonly code: string;
  readonly context?: Record<string, unknown>;
  constructor(message: string, code: string, context?: Record<string, unknown>) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
    this.context = context;
  }
}

export const STORAGE_ERROR_CODES = {
  NOT_FOUND: 'STORAGE_NOT_FOUND',
  NOT_IMPLEMENTED: 'STORAGE_NOT_IMPLEMENTED',
  UNCONFIGURED: 'STORAGE_UNCONFIGURED',
  PUT_FAILED: 'STORAGE_PUT_FAILED',
} as const;

export function storageNotImplemented(provider: string, method: string): StorageError {
  return new StorageError(
    `${provider} storage adapter does not implement '${method}'`,
    STORAGE_ERROR_CODES.NOT_IMPLEMENTED,
    { provider, method },
  );
}
