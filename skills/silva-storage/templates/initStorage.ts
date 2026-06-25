/**
 * TEMPLATE, storage boot wiring. Resolve the adapter from STORAGE_PROVIDER,
 * wrap it (circuit breaker + instrumentation from @yourorg/adapter-kit),
 * register behind Core.storage. Lazy-import each vendor SDK.
 */
import { createInstrumentedAdapter, createServiceFacade, type LifecycleHooks } from '@yourorg/adapter-kit';
import { InMemoryStorageAdapter, type BaseStorageAdapter } from '@yourorg/storage-kit';

export const { facade: Storage, setResolver: setStorageAdapter } =
  createServiceFacade<BaseStorageAdapter>('storage');

export async function initStorage(hooks: LifecycleHooks = {}): Promise<void> {
  const provider = process.env.STORAGE_PROVIDER ?? 'memory';
  const raw = await resolve(provider);
  await raw.initialize();
  setStorageAdapter(() => createInstrumentedAdapter(raw, hooks));
}

async function resolve(provider: string): Promise<BaseStorageAdapter> {
  switch (provider) {
    case 'supabase': {
      const { SupabaseStorageAdapter } = await import('./adapters/SupabaseStorageAdapter.js');
      const { createClient } = await import('@supabase/supabase-js');
      return new SupabaseStorageAdapter({
        client: createClient(req('SUPABASE_URL'), req('SUPABASE_SERVICE_KEY')),
        bucket: req('SUPABASE_BUCKET'),
      });
    }
    // case 'r2': { const { R2StorageAdapter } = await import('./adapters/R2StorageAdapter.js'); return new R2StorageAdapter({ ... }); }
    case 'memory':
    default:
      return new InMemoryStorageAdapter();
  }
}

function req(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`initStorage: missing env ${key}`);
  return v;
}
