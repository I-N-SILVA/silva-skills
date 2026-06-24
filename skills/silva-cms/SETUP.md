# Headless CMS, operational setup checklist

Stand up a CMS (Strapi by default) alongside any app and wire it in HTTP-only. Follow in
order. Every step maps to a template in `templates/`.

## 0. Decide the integration shape (do this first)

- **Vendor app stays separate.** Do NOT add Strapi to your app's dependency tree. Run it as
  its own project/deploy (Strapi Cloud or self-host). If you're in a monorepo, **exclude it
  from the workspace** (e.g. `!apps/strapi-cms` in `pnpm-workspace.yaml`) so its heavy deps
  (React 18, better-sqlite3) don't pollute or dedupe against yours.
- Integration is **REST (you → Strapi) + webhooks (Strapi → you)** only.

## 1. Domain contract + types

- Copy `templates/BaseCmsAdapter.ts`. Trim methods to what you actually need.
- Define `Article`, `ContentPage`, `Banner`, `CmsContext`, `CmsCapabilities`,
  `CmsWebhookPayload`, `Paginated<T>`, `PreviewToken`, `CMS_PROVIDER_ID` in your **types
  package** (`@yourorg/types/cms`). Nothing inline elsewhere.

## 2. Adapters

- Copy `templates/strapi/` (`index.ts` + `client.ts` + `mappers.ts` + `webhook.ts`).
- Copy `templates/MockCmsAdapter.ts`. Export it from a `./testing` subpath of your CMS package.
- Adapter package depends on `@yourorg/adapter-kit` (the `service-adapter` skill).

## 3. Boot wiring

- Copy `templates/initCms.ts`. It picks the vendor from `CMS_PROVIDER`, lazy-imports the
  SDK, wraps in breaker + instrumentation, registers the `Cms` facade.
- Call `await initCms({ hooks })` once at server startup; pass your observability hooks.

## 4. Stand up Strapi

```bash
# in the isolated strapi project
cp .env.example .env       # set APP_KEYS, API_TOKEN_SALT, ADMIN_JWT_SECRET,
                           # TRANSFER_TOKEN_SALT, JWT_SECRET, PREVIEW_SECRET, WEBHOOK_BEARER
                           # (openssl rand -base64 16 each)
pnpm install && pnpm develop   # admin at http://localhost:1337/admin
```
- First boot prompts to create the admin user.
- Model content types in `src/api/<type>/content-types/<type>/schema.json`. The body uses
  Strapi's blocks editor (a JSON tree); your app renders it via a `ContentBlockRenderer`.

## 5. Mint the API token (post-boot, per env)

`STRAPI_API_TOKEN` only exists after Strapi runs. Admin → **Settings → API Tokens → Create**:
- Name: `yourapp-api`; type: **Read-only** (or custom find/findOne); duration per policy.
- Copy once → set `STRAPI_API_TOKEN` on your API host → redeploy.

## 6. Env var matrix (who gets what)

| Surface | Env vars |
|---|---|
| **Strapi itself** | `APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `PUBLIC_URL`, `DATABASE_*`, `PREVIEW_SECRET`, `WEBHOOK_BEARER`, `PREVIEW_FRONTEND_URL` + (for the upload provider) `PLYAZ_API_BASE_URL`, `STRAPI_TO_PLYAZ_API_TOKEN` |
| **Your API** (backend) | `CMS_PROVIDER=strapi`, `STRAPI_BASE_URL`, `STRAPI_API_TOKEN`, `STRAPI_WEBHOOK_SECRET`, `CMS_PREVIEW_TOKEN_SECRET`, `STRAPI_TO_PLYAZ_API_TOKEN` |
| **Your frontend** | **none**, it calls your API (`/v1/cms/...`), never Strapi directly |

Secrets you own both sides of (`PREVIEW_SECRET`↔`CMS_PREVIEW_TOKEN_SECRET`,
`WEBHOOK_BEARER`↔`STRAPI_WEBHOOK_SECRET`) are set to the same value upfront; only
`STRAPI_API_TOKEN` needs the post-boot mint.

## 7. Webhooks (Strapi → you)

Strapi admin → **Settings → Webhooks → Create**:
- URL: `https://<your-api>/api/v1/webhooks/cms/strapi`
- Header: `Authorization: Bearer <STRAPI_WEBHOOK_SECRET>`
- Events: `entry.publish`, `entry.update`, `entry.unpublish`, `entry.delete`
- Your side: copy `templates/webhook-handler.ts`. **Create a `cms_webhook_log` table with a
  UNIQUE index on `eventId`** for idempotency (Strapi retries). Emit an SSE event so open
  previews re-render.

## 8. Media → your storage

- Copy `templates/strapi-upload-provider.ts` into the Strapi project as its **own node
  module** (own `package.json`, `main: dist/index.js`), wire via a `file:` dep, set
  `provider: 'plyaz'` in `config/plugins.ts`, build with `tsc` before `strapi build`.
- Implement `POST /api/v1/files/upload` + `DELETE /api/v1/files/:id` on your API that route
  through your storage layer. Now editor uploads land in YOUR bucket, not Strapi's CDN.

## 9. Preview

- Editor clicks "Open preview" → Strapi resolves a URL via `config/admin.ts` →
  `${PREVIEW_FRONTEND_URL}/<locale>/blog/<id>?preview=1`.
- Your frontend route mints/validates the HMAC preview token (Strapi has no native preview
  endpoint, `resolvePreviewToken` signs one with the webhook secret + 15-min TTL).

## 10. Verify the litmus test

1. `CMS_PROVIDER=mock` → all tests pass with Strapi offline. ✅
2. Switching `CMS_PROVIDER=strapi|sanity` is the only change to swap vendor. ✅
3. No app/frontend file imports a CMS SDK. ✅

## Adding a second vendor later (Sanity/Contentful)

1. New folder `adapters/sanity/` implementing `BaseCmsAdapter`.
2. Add a `case 'sanity'` branch in `initCms.ts` (lazy-import its SDK).
3. Reuse the shared utils (webhook signature, query params, mappers structure).
4. Done, call sites don't change.
