/**
 * BaseDomainService, the spine of the SDK. ALL business logic lives in
 * subclasses of this; apps never reimplement CRUD. Provides built-in
 * create/get/list/patch/delete against an injected repository, plus
 * lifecycle hooks subclasses override for domain rules (validation,
 * permission gates, event emission, cache busting).
 *
 * Generalized from @plyaz/core's BaseBackendDomainService (trimmed to the
 * reusable core). Per the Base Class Change Policy, treat this as an
 * architectural foundation, extend via hooks, don't fork.
 */
import { NotFoundError, PLATFORM_ERROR_CODES } from './errors.js';

export interface Identifiable {
  id: string;
}

/** Minimal repository contract. Back it with Postgres/Drizzle/Prisma/in-memory. */
export interface Repository<T extends Identifiable> {
  findById(id: string): Promise<T | null>;
  findAll(): Promise<T[]>;
  insert(entity: T): Promise<T>;
  update(id: string, patch: Partial<T>): Promise<T | null>;
  remove(id: string): Promise<boolean>;
}

export abstract class BaseDomainService<T extends Identifiable> {
  protected abstract readonly repository: Repository<T>;
  /** Event names auto-emitted as `${eventPrefix}:created` etc. Wire to your bus. */
  protected abstract readonly eventPrefix: string;

  // ── Lifecycle hooks (override per domain; defaults are no-ops) ─────────
  protected async beforeCreate(input: T): Promise<T> {
    return input;
  }
  protected async afterCreate(entity: T): Promise<void> {
    void entity;
  }
  protected async beforePatch(id: string, patch: Partial<T>): Promise<Partial<T>> {
    void id;
    return patch;
  }
  protected async afterPatch(entity: T): Promise<void> {
    void entity;
  }
  protected async beforeDelete(id: string): Promise<void> {
    void id;
  }
  protected async afterDelete(id: string): Promise<void> {
    void id;
  }
  /** Override to publish to your event bus / SSE. Default no-op. */
  protected emit(event: string, payload: unknown): void {
    void event;
    void payload;
  }

  // ── Built-in CRUD ──────────────────────────────────────────────────────
  async create(input: T): Promise<T> {
    const prepared = await this.beforeCreate(input);
    const entity = await this.repository.insert(prepared);
    await this.afterCreate(entity);
    this.emit(`${this.eventPrefix}:created`, entity);
    return entity;
  }

  async getById(id: string): Promise<T> {
    const entity = await this.repository.findById(id);
    if (!entity) {
      throw new NotFoundError(`${this.eventPrefix} '${id}' not found`, PLATFORM_ERROR_CODES.NOT_FOUND, {
        context: { id, domain: this.eventPrefix },
      });
    }
    return entity;
  }

  async list(): Promise<T[]> {
    return this.repository.findAll();
  }

  async patch(id: string, patch: Partial<T>): Promise<T> {
    await this.getById(id); // existence guard (throws NotFound)
    const prepared = await this.beforePatch(id, patch);
    const updated = await this.repository.update(id, prepared);
    if (!updated) {
      throw new NotFoundError(`${this.eventPrefix} '${id}' vanished mid-patch`, PLATFORM_ERROR_CODES.NOT_FOUND);
    }
    await this.afterPatch(updated);
    this.emit(`${this.eventPrefix}:updated`, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.beforeDelete(id);
    const removed = await this.repository.remove(id);
    if (!removed) {
      throw new NotFoundError(`${this.eventPrefix} '${id}' not found`, PLATFORM_ERROR_CODES.NOT_FOUND);
    }
    await this.afterDelete(id);
    this.emit(`${this.eventPrefix}:deleted`, { id });
  }
}

/** Ready-to-use in-memory repository, for tests, prototyping, and the mock layer. */
export class InMemoryRepository<T extends Identifiable> implements Repository<T> {
  private readonly store = new Map<string, T>();

  async findById(id: string): Promise<T | null> {
    return this.store.get(id) ?? null;
  }
  async findAll(): Promise<T[]> {
    return Array.from(this.store.values());
  }
  async insert(entity: T): Promise<T> {
    this.store.set(entity.id, entity);
    return entity;
  }
  async update(id: string, patch: Partial<T>): Promise<T | null> {
    const existing = this.store.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, id };
    this.store.set(id, updated);
    return updated;
  }
  async remove(id: string): Promise<boolean> {
    return this.store.delete(id);
  }
}
