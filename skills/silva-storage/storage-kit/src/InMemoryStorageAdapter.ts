/**
 * InMemoryStorageAdapter. A fully working adapter backed by a Map. Doubles as
 * the test/mock adapter and a local-dev driver, so CI never needs a real
 * bucket. Public objects get a synthetic stable URL; private objects get a
 * synthetic signed URL with a TTL.
 */
import { StorageError, STORAGE_ERROR_CODES } from './errors.js';
import { BaseStorageAdapter } from './BaseStorageAdapter.js';
import type { PutOptions, SignedUrl, StorageCapabilities, StorageObject, StoredFile } from './types.js';

interface Entry {
  bytes: Uint8Array;
  file: StoredFile;
}

export class InMemoryStorageAdapter extends BaseStorageAdapter {
  readonly name = 'memory';
  readonly capabilities: StorageCapabilities = { signedUrls: true, publicBuckets: true, multipart: false };

  private readonly store = new Map<string, Entry>();
  private readonly baseUrl: string;

  constructor(options: { baseUrl?: string } = {}) {
    super();
    this.baseUrl = (options.baseUrl ?? 'memory://bucket').replace(/\/+$/, '');
  }

  async put(key: string, bytes: Uint8Array, options: PutOptions = {}): Promise<StoredFile> {
    const isPublic = options.isPublic ?? false;
    const file: StoredFile = {
      key,
      size: bytes.byteLength,
      contentType: options.contentType,
      isPublic,
      publicUrl: isPublic ? `${this.baseUrl}/${encodeURIComponent(key)}` : undefined,
      metadata: options.metadata,
    };
    this.store.set(key, { bytes, file });
    return file;
  }

  async get(key: string): Promise<StorageObject | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    return { key, bytes: entry.bytes, contentType: entry.file.contentType };
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async exists(key: string): Promise<boolean> {
    return this.store.has(key);
  }

  override async getSignedUrl(key: string, ttlMs = 15 * 60 * 1000): Promise<SignedUrl> {
    if (!this.store.has(key)) {
      throw new StorageError(`Cannot sign missing object '${key}'`, STORAGE_ERROR_CODES.NOT_FOUND, { key });
    }
    const expiresAt = new Date(Date.now() + ttlMs).toISOString();
    return { url: `${this.baseUrl}/${encodeURIComponent(key)}?sig=test&expires=${encodeURIComponent(expiresAt)}`, expiresAt };
  }

  override async list(prefix: string): Promise<string[]> {
    return Array.from(this.store.keys()).filter((k) => k.startsWith(prefix));
  }
}
