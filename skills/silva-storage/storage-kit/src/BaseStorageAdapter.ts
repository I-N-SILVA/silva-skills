/**
 * BaseStorageAdapter. The contract every storage vendor implements, in terms
 * of your domain (put / get / delete / exists), not the vendor SDK. Apps reach
 * it through Core.storage, never directly. Optional surfaces (signed URLs,
 * listing) have throwing defaults so a vendor can ship the basics first.
 */
import { storageNotImplemented } from './errors.js';
import type { PutOptions, SignedUrl, StorageCapabilities, StorageObject, StoredFile } from './types.js';

export abstract class BaseStorageAdapter {
  abstract readonly name: string;
  abstract readonly capabilities: StorageCapabilities;

  abstract put(key: string, bytes: Uint8Array, options?: PutOptions): Promise<StoredFile>;
  abstract get(key: string): Promise<StorageObject | null>;
  abstract delete(key: string): Promise<void>;
  abstract exists(key: string): Promise<boolean>;

  /** Optional: a time-limited read URL for a private object. */
  async getSignedUrl(_key: string, _ttlMs?: number): Promise<SignedUrl> {
    throw storageNotImplemented(this.name, 'getSignedUrl');
  }

  /** Optional: list keys under a prefix. */
  async list(_prefix: string): Promise<string[]> {
    throw storageNotImplemented(this.name, 'list');
  }

  async initialize(): Promise<void> {
    return;
  }
  async dispose(): Promise<void> {
    return;
  }
}
