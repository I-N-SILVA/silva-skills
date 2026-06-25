/**
 * TEMPLATE, SupabaseStorageAdapter. Implements BaseStorageAdapter on Supabase
 * Storage. Lazy-import @supabase/supabase-js so the SDK only loads when this
 * vendor is selected. Replace @yourorg/* paths. Reference, not compiled here.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { BaseStorageAdapter } from '@yourorg/storage-kit';
import type { PutOptions, SignedUrl, StorageCapabilities, StorageObject, StoredFile } from '@yourorg/storage-kit';

export interface SupabaseStorageConfig {
  client: SupabaseClient;
  bucket: string;
}

export class SupabaseStorageAdapter extends BaseStorageAdapter {
  readonly name = 'supabase';
  readonly capabilities: StorageCapabilities = { signedUrls: true, publicBuckets: true, multipart: false };

  constructor(private readonly config: SupabaseStorageConfig) {
    super();
  }

  private get bucket() {
    return this.config.client.storage.from(this.config.bucket);
  }

  async put(key: string, bytes: Uint8Array, options: PutOptions = {}): Promise<StoredFile> {
    const { error } = await this.bucket.upload(key, bytes, {
      contentType: options.contentType,
      upsert: true,
    });
    if (error) throw error;
    const isPublic = options.isPublic ?? false;
    const publicUrl = isPublic ? this.bucket.getPublicUrl(key).data.publicUrl : undefined;
    return { key, size: bytes.byteLength, contentType: options.contentType, isPublic, publicUrl, metadata: options.metadata };
  }

  async get(key: string): Promise<StorageObject | null> {
    const { data, error } = await this.bucket.download(key);
    if (error || !data) return null;
    return { key, bytes: new Uint8Array(await data.arrayBuffer()) };
  }

  async delete(key: string): Promise<void> {
    await this.bucket.remove([key]);
  }

  async exists(key: string): Promise<boolean> {
    return (await this.get(key)) !== null;
  }

  override async getSignedUrl(key: string, ttlMs = 15 * 60 * 1000): Promise<SignedUrl> {
    const { data, error } = await this.bucket.createSignedUrl(key, Math.floor(ttlMs / 1000));
    if (error || !data) throw error ?? new Error('sign failed');
    return { url: data.signedUrl, expiresAt: new Date(Date.now() + ttlMs).toISOString() };
  }
}
