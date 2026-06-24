/**
 * createInstrumentedAdapter, uniform lifecycle wrapper around any adapter
 * instance. Generalized from the Plyaz `createCmsAdapter`.
 *
 * Wraps every method call with onRequest / onResponse / onError hooks and
 * exposes `$has(method)` + `$actions()` introspection. ONE subscription
 * point for observability (Datadog spans, Sentry breadcrumbs, latency
 * histograms) instead of hand-instrumenting every method on every adapter.
 *
 * Hook semantics:
 *   onRequest   before any method runs (sync; throwing aborts the call)
 *   onResponse  after successful completion (carries durationMs)
 *   onError     on throw (still re-throws, never swallows)
 *
 * Works for sync and async methods. Preserves `this` by applying against
 * the original adapter. Non-function props (`name`, `capabilities`, …)
 * pass through the proxy's get trap unchanged.
 */
import { toError } from './errors.js';

export interface RequestEvent {
  action: string;
  params: unknown;
  correlationId?: string;
}

export interface ResponseEvent extends RequestEvent {
  durationMs: number;
}

export interface ErrorEvent extends RequestEvent {
  error: Error;
}

export interface LifecycleHooks {
  /** Before any method runs. Synchronous; throwing aborts the call. */
  onRequest?: (event: RequestEvent) => void;
  /** After a successful method completes. Includes durationMs. */
  onResponse?: (event: ResponseEvent) => void;
  /** On method throw. The wrapper still re-throws so callers see the original error. */
  onError?: (event: ErrorEvent) => void;
  /** Provider for a stable per-call correlation id (request-lifecycle stamp). */
  getCorrelationId?: () => string | undefined;
}

export interface AdapterIntrospection {
  /** True if the adapter exposes a method by that name. */
  $has: (action: string) => boolean;
  /** All method names the wrapped adapter exposes. */
  $actions: () => string[];
}

type AdapterLike = object;

export function createInstrumentedAdapter<TAdapter extends AdapterLike>(
  adapter: TAdapter,
  hooks: LifecycleHooks = {},
): TAdapter & AdapterIntrospection {
  // Collect method names from the prototype chain (skip Object.prototype).
  const methodNames = new Set<string>();
  let proto: object | null = Object.getPrototypeOf(adapter);
  while (proto && proto !== Object.prototype) {
    for (const key of Object.getOwnPropertyNames(proto)) {
      if (key === 'constructor') continue;
      const descriptor = Object.getOwnPropertyDescriptor(proto, key);
      if (typeof descriptor?.value === 'function') methodNames.add(key);
    }
    proto = Object.getPrototypeOf(proto);
  }

  const handler: ProxyHandler<TAdapter> = {
    get(target, key, receiver): unknown {
      if (key === '$has') return (action: string): boolean => methodNames.has(action);
      if (key === '$actions') return (): string[] => Array.from(methodNames);

      const original = Reflect.get(target, key, receiver) as unknown;
      if (typeof key !== 'string' || typeof original !== 'function' || !methodNames.has(key)) {
        return original;
      }

      const method = original as (...args: unknown[]) => unknown;
      const action = key;

      return (...args: unknown[]): unknown => {
        const correlationId = hooks.getCorrelationId?.();
        const params = args[0];
        const start = Date.now();
        hooks.onRequest?.({ action, params, correlationId });

        let result: unknown;
        try {
          result = method.apply(target, args);
        } catch (err) {
          hooks.onError?.({ action, params, error: toError(err), correlationId });
          throw err;
        }

        if (!isPromiseLike(result)) {
          hooks.onResponse?.({ action, params, durationMs: Date.now() - start, correlationId });
          return result;
        }

        return Promise.resolve(result).then(
          (value) => {
            hooks.onResponse?.({ action, params, durationMs: Date.now() - start, correlationId });
            return value;
          },
          (err: unknown) => {
            hooks.onError?.({ action, params, error: toError(err), correlationId });
            throw err;
          },
        );
      };
    },
  };

  return new Proxy(adapter, handler) as TAdapter & AdapterIntrospection;
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    'then' in value &&
    typeof (value as { then: unknown }).then === 'function'
  );
}
