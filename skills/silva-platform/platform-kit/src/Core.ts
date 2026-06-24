/**
 * Core, the SDK facade apps + domain code touch. `Core.initialize()` wires
 * everything once at boot; after that you reach core services via `Core.*`
 * and domain services via `Core.get('serviceKey')`.
 *
 * THE RULE: all business logic lives behind Core. Apps import hooks
 * (frontend) / modules (backend) and render UI, they never new-up a domain
 * service, never import a vendor SDK, never hold backend data in local state.
 *
 * Generalized from @plyaz/core. Core services here are minimal built-ins
 * (cache, logger); in a real platform `Core.db`, `Core.storage`,
 * `Core.payments`, `Core.cms`, … are wired the same way from provider
 * packages (see the service-adapter + headless-cms skills).
 */
import { PackageLogger, type LoggerOptions } from './logger.js';
import { ServiceRegistry } from './ServiceRegistry.js';

/** A trivial in-memory cache so `Core.cache` exists out of the box. Swap for Redis. */
export interface CacheService {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T, ttlMs?: number): void;
  delete(key: string): void;
  clear(): void;
}

function createMemoryCache(): CacheService {
  const store = new Map<string, { value: unknown; expires?: number }>();
  return {
    get<T>(key: string): T | undefined {
      const hit = store.get(key);
      if (!hit) return undefined;
      if (hit.expires && hit.expires < Date.now()) {
        store.delete(key);
        return undefined;
      }
      return hit.value as T;
    },
    set<T>(key: string, value: T, ttlMs?: number): void {
      store.set(key, { value, expires: ttlMs ? Date.now() + ttlMs : undefined });
    },
    delete(key: string): void {
      store.delete(key);
    },
    clear(): void {
      store.clear();
    },
  };
}

/** A domain service descriptor: a key + a factory. Listed in initialize(). */
export interface ServiceDescriptor {
  key: string;
  factory: () => unknown;
  async?: boolean;
}

export interface CoreConfig {
  /** Domain services to register at boot. */
  services?: ServiceDescriptor[];
  /** Logger config (scope, level, transport, redaction). */
  logger?: Partial<LoggerOptions>;
}

class CoreFacade {
  private _cache: CacheService = createMemoryCache();
  private _logger: PackageLogger = new PackageLogger({ scope: 'core' });
  private initialized = false;

  get cache(): CacheService {
    return this._cache;
  }
  get logger(): PackageLogger {
    return this._logger;
  }

  /** Call once at server/app startup. Idempotent. */
  initialize(config: CoreConfig = {}): void {
    if (this.initialized) return;
    this._logger = new PackageLogger({ scope: 'core', ...config.logger });
    this._cache = createMemoryCache();

    for (const desc of config.services ?? []) {
      if (desc.async) {
        ServiceRegistry.registerAsync(desc.key, desc.factory as () => Promise<unknown>);
      } else {
        ServiceRegistry.register(desc.key, desc.factory);
      }
    }

    this.initialized = true;
    this._logger.info('Core initialized', { services: (config.services ?? []).map((s) => s.key) });
  }

  /** Resolve a registered domain service by key. */
  get<T>(key: string): T {
    return ServiceRegistry.get<T>(key);
  }
  getAsync<T>(key: string): Promise<T> {
    return ServiceRegistry.getAsync<T>(key);
  }

  /** Test/teardown helper. */
  reset(): void {
    ServiceRegistry.clear();
    this._cache.clear();
    this.initialized = false;
  }
}

export const Core = new CoreFacade();
