/** What a vendor natively supports, so callers branch instead of assuming. */
export interface StorageCapabilities {
  signedUrls: boolean;
  publicBuckets: boolean;
  multipart: boolean;
}

export interface PutOptions {
  /** MIME type stored alongside the object. */
  contentType?: string;
  /** Public objects get a stable URL; private ones need a signed URL to read. */
  isPublic?: boolean;
  /** Arbitrary metadata persisted with the object. */
  metadata?: Record<string, string>;
}

export interface StoredFile {
  key: string;
  size: number;
  contentType?: string;
  isPublic: boolean;
  /** Present when the object is public (stable URL). */
  publicUrl?: string;
  metadata?: Record<string, string>;
}

export interface SignedUrl {
  url: string;
  expiresAt: string;
}

export interface StorageObject {
  key: string;
  bytes: Uint8Array;
  contentType?: string;
}
