import { AdapterError, ADAPTER_ERROR_CODES } from './errors.js';

/**
 * Throw from optional base-adapter methods that a given vendor doesn't
 * support yet. Lets a Base<X>Adapter declare a wide surface with concrete
 * (non-abstract) defaults, so a new vendor adapter can ship `reads` before
 * `writes`/`webhooks` without failing to compile, it just inherits the
 * throwing default until it overrides.
 *
 * @example
 *   async submitForm(...) {
 *     throw adapterNotImplemented(this.name, 'submitForm');
 *   }
 */
export function adapterNotImplemented(provider: string, method: string): AdapterError {
  return new AdapterError(
    `${provider} adapter does not implement '${method}'`,
    ADAPTER_ERROR_CODES.NOT_IMPLEMENTED,
    { context: { provider, method } },
  );
}
