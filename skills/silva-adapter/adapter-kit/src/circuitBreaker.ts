/**
 * CircuitBreaker, closed → open → half-open → closed state machine for an
 * adapter's transport layer. Generalized from the Plyaz CMS breaker.
 *
 * Wraps a vendor request fn so successive failures past a threshold trip
 * the breaker OPEN, short-circuiting subsequent calls for `cooldownMs`.
 * After cooldown the breaker enters HALF-OPEN, the NEXT call is allowed
 * through as a probe: success closes the breaker, failure re-opens for
 * another cooldown window.
 *
 * Why a breaker (vs raw retry): retry alone reduces tail latency but keeps
 * hammering a dead upstream, every caller eats the timeout before failing.
 * The breaker fails fast once open (typed CIRCUIT_OPEN error), surfacing
 * partial outage to ops and letting callers degrade gracefully (return
 * cached/stub). Pair it WITH retry in the HTTP client, not instead of it.
 */
import { AdapterError, ADAPTER_ERROR_CODES } from './errors.js';

export type CircuitState = 'closed' | 'open' | 'half-open';

export interface CircuitEvent {
  provider: string;
  state: CircuitState;
  reason?: string;
}

export interface CircuitBreakerOptions {
  /** Provider name surfaced into CircuitEvent.provider. */
  provider: string;
  /** Consecutive failures that flip closed → open. Default: 5. */
  failureThreshold?: number;
  /** Time in OPEN before a HALF-OPEN probe is allowed. Default: 30000ms. */
  cooldownMs?: number;
  /** State-change observer (Datadog / Sentry / Faro). */
  onCircuitChange?: (event: CircuitEvent) => void;
}

export interface CircuitBreaker {
  readonly state: CircuitState;
  /** Wraps a single transport call. Throws CIRCUIT_OPEN when OPEN (and cooldown not elapsed). */
  execute<T>(fn: () => Promise<T>): Promise<T>;
  /** Manual reset, primarily for tests / admin tooling. */
  reset(): void;
}

const DEFAULT_FAILURE_THRESHOLD = 5;
const DEFAULT_COOLDOWN_MS = 30_000;

export function createCircuitBreaker(options: CircuitBreakerOptions): CircuitBreaker {
  const {
    provider,
    failureThreshold = DEFAULT_FAILURE_THRESHOLD,
    cooldownMs = DEFAULT_COOLDOWN_MS,
    onCircuitChange,
  } = options;

  let state: CircuitState = 'closed';
  let consecutiveFailures = 0;
  let openedAt = 0;

  function transition(next: CircuitState, reason?: string): void {
    if (state === next) return;
    state = next;
    onCircuitChange?.({ provider, state: next, reason });
  }

  return {
    get state(): CircuitState {
      return state;
    },

    async execute<T>(fn: () => Promise<T>): Promise<T> {
      if (state === 'open') {
        const elapsed = Date.now() - openedAt;
        if (elapsed < cooldownMs) {
          throw new AdapterError(
            `${provider}: circuit open (cooldown ${cooldownMs - elapsed}ms remaining)`,
            ADAPTER_ERROR_CODES.CIRCUIT_OPEN,
            { context: { provider, cooldownRemainingMs: cooldownMs - elapsed } },
          );
        }
        transition('half-open', 'cooldown elapsed, probing');
      }

      try {
        const result = await fn();
        consecutiveFailures = 0;
        if (state !== 'closed') transition('closed', 'probe succeeded');
        return result;
      } catch (err) {
        consecutiveFailures += 1;
        if (state === 'half-open') {
          openedAt = Date.now();
          transition('open', 'probe failed');
        } else if (consecutiveFailures >= failureThreshold) {
          openedAt = Date.now();
          transition('open', `failure threshold (${failureThreshold}) reached`);
        }
        throw err;
      }
    },

    reset(): void {
      consecutiveFailures = 0;
      openedAt = 0;
      transition('closed', 'manual reset');
    },
  };
}
