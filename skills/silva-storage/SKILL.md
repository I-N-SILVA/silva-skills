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

## Gotchas

1. **A "private" bucket with a public URL pattern is not private.** Supabase and S3 will happily
   serve an object if the bucket policy allows it, whatever your code thinks. Verify by fetching
   the raw URL in a logged-out browser, not by reading the config.
2. **Signed URL TTL is a leak window.** A 7-day URL pasted into a Slack message is a 7-day public
   file. Minutes for anything sensitive, and never log the signed URL itself.
3. **Trust the sniffed content type, not the extension.** A `.png` that is actually HTML becomes
   stored XSS the moment it is served from your domain. Constrain the allowed types on upload and
   serve user content from a separate origin where you can.
4. **The tenant prefix must be derived server-side.** If the client sends `path`, someone will
   send `../other-tenant/`. Build the key from the session, never from the request body.
5. **Filename collisions silently overwrite.** Two users uploading `invoice.pdf` is not a rare
   case. Key on a generated id, keep the original name as metadata.
6. **Images carry EXIF, including GPS.** Client photos from `silva-gram` and phone uploads embed
   location. Strip it before serving, or you are publishing where someone lives.
7. **Deleting the row does not delete the object.** Orphaned blobs keep costing money and keep
   being reachable by URL. Delete through `Core.storage`, in the same transaction path.

## The ladder

1. `InMemoryStorageAdapter` for tests and local. `STORAGE_PROVIDER=memory` means CI never needs
   a bucket.
2. Supabase Storage for anything already on Supabase. Simplest path, signed URLs built in.
3. Cloudflare R2 when egress cost starts mattering (no egress fees), same S3 API shape.
4. S3 plus CloudFront when you need real CDN control, multipart above 5GB, or lifecycle rules.
5. Direct-to-storage presigned uploads when files get large enough that proxying through your
   API is the bottleneck. Adds CORS config and a confirm step, so do not reach for it early.

## Done looks like

- `cd storage-kit && npx tsx --test test/*.test.ts` green (5/5).
- No vendor SDK imported anywhere in app code. Grep for it to be sure.
- A private object fetched by raw URL while logged out returns 403, verified in a browser.
- Tenant prefixes derived from the session, never the request.
