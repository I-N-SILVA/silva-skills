/**
 * @adapter-kit, vendor-agnostic building blocks for swappable
 * service integrations. Extracted + generalized from the Plyaz monorepo's
 * @plyaz/cms package. Zero runtime dependencies (Node crypto only).
 *
 * The pattern: Base<X>Adapter (contract) → per-vendor adapters → wrapped
 * in a circuit breaker + instrumentation proxy → registered behind a
 * facade resolved from an env var. Apps call the facade, never the vendor.
 */

export { AdapterError, ADAPTER_ERROR_CODES, toError } from './errors.js';
export type { AdapterErrorCode } from './errors.js';

export { adapterNotImplemented } from './notImplemented.js';

export { createInstrumentedAdapter } from './instrumentedAdapter.js';
export type {
  AdapterIntrospection,
  ErrorEvent,
  LifecycleHooks,
  RequestEvent,
  ResponseEvent,
} from './instrumentedAdapter.js';

export { createCircuitBreaker } from './circuitBreaker.js';
export type {
  CircuitBreaker,
  CircuitBreakerOptions,
  CircuitEvent,
  CircuitState,
} from './circuitBreaker.js';

export { resolveVersion, selectMapper } from './version.js';
export type { VersionSelectInput } from './version.js';

export {
  pickHeader,
  verifyBearerSecret,
  verifyHmacSignature,
} from './webhookSignature.js';
export type { BearerVerifyInput, HmacVerifyInput } from './webhookSignature.js';

export { createServiceFacade } from './facade.js';
export type { ServiceFacadeHandle } from './facade.js';

export { checkAdapterContract } from './contractTest.js';
export type { AdapterContractSpec, AdapterContractResult } from './contractTest.js';
