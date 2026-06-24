/**
 * createServiceFacade, the single object apps + domain code touch. It
 * never holds a vendor reference directly; a resolver (registered at boot)
 * hands back the active adapter. This is what makes "swap vendor = change
 * one env var" real: only the resolver knows which concrete adapter is live.
 *
 * Mirrors the Plyaz `Core.cms` / `setCmsAdapterResolver` split.
 *
 * Usage:
 *   // 1. In a shared module, declare the facade for a port interface.
 *   export const { facade: Cms, setResolver: setCmsAdapter } =
 *     createServiceFacade<CmsPort>('cms');
 *
 *   // 2. At boot (initCms), resolve + wrap + register.
 *   const raw = await resolveAdapterFromEnv();           // vendor pick
 *   const guarded = wrapWithBreaker(raw, breaker);       // resilience
 *   const instrumented = createInstrumentedAdapter(guarded, hooks);
 *   setCmsAdapter(() => instrumented);
 *
 *   // 3. Anywhere, call through the facade. No vendor import in sight.
 *   const article = await Cms.fetchArticleBySlug(ctx, slug);
 */
import { AdapterError, ADAPTER_ERROR_CODES } from './errors.js';

export interface ServiceFacadeHandle<TPort extends object> {
  /** The proxy callers use. Throws "no adapter configured" until a resolver is set. */
  facade: TPort;
  /** Register the resolver (call once at boot). */
  setResolver: (resolver: () => TPort) => void;
  /** True once a resolver is registered. */
  isConfigured: () => boolean;
}

export function createServiceFacade<TPort extends object>(
  serviceName: string,
): ServiceFacadeHandle<TPort> {
  let resolver: (() => TPort) | undefined;

  const facade = new Proxy({} as TPort, {
    get(_target, key): unknown {
      if (!resolver) {
        throw new AdapterError(
          `Core.${serviceName}: no adapter configured. Did you call init${cap(serviceName)}() at boot?`,
          ADAPTER_ERROR_CODES.CONTRACT_MISCONFIGURED,
          { context: { service: serviceName, accessed: String(key) } },
        );
      }
      const active = resolver();
      const value = Reflect.get(active, key, active) as unknown;
      if (typeof value === 'function') {
        return (value as (...a: unknown[]) => unknown).bind(active);
      }
      return value;
    },
  });

  return {
    facade,
    setResolver: (r): void => {
      resolver = r;
    },
    isConfigured: (): boolean => resolver !== undefined,
  };
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
