/**
 * ServiceRegistry, the resolution backbone. Domain services + core
 * services register by key; everything else resolves them by key instead
 * of importing concrete classes. This is what keeps apps thin and lets the
 * facade hand back the right instance without compile-time coupling.
 *
 * Generalized from @plyaz/core's ServiceRegistry. Supports sync factories
 * (eager) and async factories (lazy init, e.g. open a DB pool on first use).
 */
import { CorePackageError, PLATFORM_ERROR_CODES } from './errors.js';

type SyncFactory<T> = () => T;
type AsyncFactory<T> = () => Promise<T>;

interface Entry<T = unknown> {
  factory: SyncFactory<T> | AsyncFactory<T>;
  async: boolean;
  singleton: boolean;
  instance?: T;
}

class Registry {
  private readonly entries = new Map<string, Entry>();

  register<T>(key: string, factory: SyncFactory<T>, options: { singleton?: boolean } = {}): void {
    this.entries.set(key, { factory, async: false, singleton: options.singleton ?? true });
  }

  registerAsync<T>(
    key: string,
    factory: AsyncFactory<T>,
    options: { singleton?: boolean } = {},
  ): void {
    this.entries.set(key, { factory, async: true, singleton: options.singleton ?? true });
  }

  /** Register an already-built instance (e.g. a wrapped adapter). */
  registerValue<T>(key: string, value: T): void {
    this.entries.set(key, { factory: () => value, async: false, singleton: true, instance: value });
  }

  has(key: string): boolean {
    return this.entries.has(key);
  }

  get<T>(key: string): T {
    const entry = this.require(key);
    if (entry.async) {
      throw new CorePackageError(
        `Service '${key}' is async, use getAsync('${key}')`,
        PLATFORM_ERROR_CODES.INTERNAL,
        { context: { key } },
      );
    }
    return this.resolveSync<T>(key, entry);
  }

  async getAsync<T>(key: string): Promise<T> {
    const entry = this.require(key);
    if (!entry.async) return this.resolveSync<T>(key, entry);
    if (entry.singleton && entry.instance !== undefined) return entry.instance as T;
    const instance = await (entry.factory as AsyncFactory<T>)();
    if (entry.singleton) entry.instance = instance;
    return instance;
  }

  /** Test/teardown helper. */
  clear(): void {
    this.entries.clear();
  }

  keys(): string[] {
    return Array.from(this.entries.keys());
  }

  private require(key: string): Entry {
    const entry = this.entries.get(key);
    if (!entry) {
      throw new CorePackageError(
        `Service '${key}' is not registered. Did you list it in Core.initialize({ services })?`,
        PLATFORM_ERROR_CODES.SERVICE_NOT_REGISTERED,
        { context: { key, registered: this.keys() } },
      );
    }
    return entry;
  }

  private resolveSync<T>(_key: string, entry: Entry): T {
    if (entry.singleton && entry.instance !== undefined) return entry.instance as T;
    const instance = (entry.factory as SyncFactory<T>)();
    if (entry.singleton) entry.instance = instance;
    return instance;
  }
}

/** Process-wide singleton. */
export const ServiceRegistry = new Registry();
