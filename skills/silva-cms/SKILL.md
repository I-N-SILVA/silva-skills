---
name: silva-cms
description: Add a headless CMS (Strapi by default; Sanity/Contentful/Storyblok pluggable) to any web app so editors manage content while the app consumes it over HTTP, without coupling the app to the vendor. Use when the user says "add a CMS", "set up Strapi", "let editors manage content/blog/landing pages", "integrate a headless CMS", "I need a CMS for this page", "wire up content management", or "make the marketing pages editable". Ships copy-paste templates for a domain-shaped BaseCmsAdapter, a full Strapi adapter (client + mappers + webhook), a mock adapter, boot wiring, an inbound webhook handler with idempotency, and a custom Strapi upload provider that routes media to YOUR storage. Builds on the silva-adapter skill (the swappable-vendor kit). Includes a step-by-step operational SETUP.md (env matrix, token minting, webhooks, preview, media).
---

# Headless CMS integration

Give any app a CMS the right way: editors author in Strapi (or Sanity/Contentful), the app
consumes content over **REST + webhooks**, and the app never imports a CMS SDK. Swapping CMS
vendors is a one-env-var change. This is the productized form of how `@plyaz/cms` +
`apps/strapi-cms` work.

This skill **builds on `silva-adapter`**, the CMS is one concrete application of that
swappable-vendor pattern. Read/copy the `adapter-kit` from that skill first; the CMS
templates here import from it.

## When to use this

- "Someone wants a CMS on their app / page."
- Marketing/blog/landing/legal pages that non-engineers should edit.
- You want content editable without redeploys, but don't want vendor lock-in.

## What you get (in `templates/`)

| File | Role |
|---|---|
| `BaseCmsAdapter.ts` | The domain-shaped contract every vendor implements |
| `strapi/index.ts` | Strapi adapter orchestrator (+ HMAC preview tokens, webhook auth) |
| `strapi/client.ts` | Strapi v5 REST wrapper (pagination, locale, draft preview) |
| `strapi/mappers.ts` | Pure Strapi-JSON → domain transforms (+ safe stubs) |
| `strapi/webhook.ts` | Webhook parse with deterministic idempotent `eventId` |
| `MockCmsAdapter.ts` | Ships in the package; tests run with no live Strapi |
| `initCms.ts` | Boot wiring: resolve from `CMS_PROVIDER`, breaker + instrument, `Cms` facade |
| `webhook-handler.ts` | Inbound Strapi→you handler: verify → parse → dedupe → emit SSE |
| `strapi-upload-provider.ts` | Custom Strapi provider, routes media to YOUR storage |
| `../SETUP.md` | Operational checklist: env matrix, token minting, webhooks, preview |
| `../block-renderer/` | Runnable + tested kit (7/7) to render the CMS block-JSON tree: a generic registry + tree walker, default block renderers, and a React `ContentBlockRenderer` with a custom-block registry |

## How to drive this skill

1. **Read `SETUP.md` end-to-end**, it's the ordered operational runbook.
2. **Pull in the `silva-adapter` skill's `adapter-kit`** (the CMS templates import
   `@yourorg/adapter-kit`). Copy its `src/` into the project or publish it.
3. **Define CMS types** (`Article`, `ContentPage`, `CmsContext`, `CmsCapabilities`,
   `CmsWebhookPayload`, `Paginated<T>`, `PreviewToken`, `CMS_PROVIDER_ID`) in the project's
   types package. Adjust the templates' `@yourorg/types/cms` imports.
4. **Copy the templates** into a `cms` package + the Strapi project, renaming `@yourorg/*`.
5. **Stand up Strapi** as an isolated project (SETUP §0, §4), workspace-excluded, HTTP-only.
6. **Wire both directions**: REST reads (token) + webhooks (bearer + `cms_webhook_log`
   idempotency + SSE emit).
7. **Ship the upload provider** so media lands in the platform's own storage.
8. **Verify the litmus test** (SETUP §10): mock-offline tests pass, vendor swap = one env var,
   zero CMS SDK imports in app code.

## Key decisions baked into the templates

- **Editors author in a separate, workspace-excluded Strapi project.** HTTP-only coupling.
- **Webhook signature verification THROWS, never returns false** (audit + no silent leak).
- **Idempotent webhook handling** via a deterministic `eventId` + `cms_webhook_log` UNIQUE.
- **Self-signed HMAC preview tokens** (Strapi has no native preview-token endpoint).
- **Media delegates to your storage** through a custom upload provider, not Strapi's CDN.
- **Mock adapter in the package** → CI never needs a live CMS.
- **Per-call versioned mappers** (use adapter-kit's `resolveVersion`/`selectMapper`) so a
  schema change ships as an additive `v2` with no call-site churn.

## Swapping or adding a vendor

Add `adapters/sanity/` implementing `BaseCmsAdapter`, add a `case 'sanity'` lazy-import
branch in `initCms.ts`, reuse the shared utils. Call sites never change.
