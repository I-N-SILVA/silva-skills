/**
 * @yourorg/storage-kit. Swappable file-storage behind Core.storage. Base
 * adapter + an in-memory adapter (tests, local dev), with R2 / Supabase as
 * vendor templates. Self-contained (no external deps) so the core is runnable
 * and tested in isolation; in a real monorepo the facade + instrumentation
 * come from @yourorg/adapter-kit.
 */
export { BaseStorageAdapter } from './BaseStorageAdapter.js';
export { InMemoryStorageAdapter } from './InMemoryStorageAdapter.js';
export { StorageError, STORAGE_ERROR_CODES } from './errors.js';
export type {
  PutOptions,
  SignedUrl,
  StorageCapabilities,
  StorageObject,
  StoredFile,
} from './types.js';
