---
name: silva-storage
description: Add swappable file storage (Supabase Storage, Cloudflare R2, S3) behind Core.storage so the app uploads/serves files without coupling to a vendor, and swapping providers is a one-env-var change. Use when the user says "add file storage", "upload files", "store images/documents", "set up S3/R2/Supabase storage", "signed URLs", "serve user uploads", or "where do uploaded files go". Ships a runnable, tested kit (BaseStorageAdapter + InMemory adapter for tests/local with put/get/delete/exists/list/signed-urls) plus Supabase + R2 vendor templates and initStorage wiring. Built on the silva-adapter pattern; this is the Core.storage the silva-cms upload provider expects.
---

# silva-storage, swappable file storage behind Core.storage

Files go through `Core.storage`, never a vendor SDK in app code. Memory adapter for tests and
local dev, Supabase/R2/S3 in production, switched by `STORAGE_PROVIDER`. This is the storage
layer the silva-cms custom upload provider POSTs into.

## What you get

```
storage-kit/                       runnable + tested (5/5)
  src/BaseStorageAdapter.ts        put / get / delete / exists, optional getSignedUrl + list
  src/InMemoryStorageAdapter.ts    full working adapter (Map-backed), the test/local driver
  src/types.ts, src/errors.ts      StoredFile, SignedUrl, StorageCapabilities, StorageError
  test/storage.test.ts             round-trip, public vs signed, prefix list, NOT_IMPLEMENTED
templates/
  SupabaseStorageAdapter.ts        BaseStorageAdapter on Supabase Storage
  initStorage.ts                   resolve STORAGE_PROVIDER, wrap, register Core.storage
```

## How to drive it

1. Copy `storage-kit/src` into a `@yourorg/storage` package (or publish it). Verify:
   `cd storage-kit && npx tsx --test test/*.test.ts` (5/5).
2. Add the vendor adapter you need from `templates/` (Supabase shown; R2/S3 follow the same
   shape with `@aws-sdk/client-s3`). Lazy-import the SDK so unused vendors stay out of the bundle.
3. Wire `initStorage.ts`: resolve from `STORAGE_PROVIDER`, wrap in `@yourorg/adapter-kit`'s
   instrumentation + circuit breaker, register `Core.storage`.
4. Expose `POST /api/v1/files/upload` + `DELETE /api/v1/files/:id` that call `Core.storage`.
   The silva-cms upload provider targets exactly these routes.

## Conventions

- Public objects (CMS media) get a stable `publicUrl`; private objects (invoices, KYC) read
  via `getSignedUrl` with a TTL.
- Capabilities (`signedUrls`, `publicBuckets`, `multipart`) let callers branch per vendor.
- `STORAGE_PROVIDER=memory` in tests, so CI never needs a bucket.

Pairs with **silva-adapter** (the resilience/facade kit) and **silva-cms** (the upload provider).
