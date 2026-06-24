/**
 * TEMPLATE, inbound webhook handler (Strapi → your API). Framework-agnostic
 * core; wrap in an Express/Next route handler or a NestJS controller.
 *
 * Flow:
 *   1. verify signature (THROWS → 401)
 *   2. parse payload → domain CmsWebhookPayload
 *   3. idempotency check against cms_webhook_log (UNIQUE eventId), Strapi retries
 *   4. record + emit a domain event (SSE: cms:article:updated) so previews re-render
 *
 * Route: POST /api/v1/webhooks/cms/:provider
 */
import { Cms } from './initCms';
import type { CmsProviderId } from '@yourorg/types/cms';

export interface WebhookDeps {
  /** Returns true if this eventId was already processed. */
  alreadyProcessed: (eventId: string) => Promise<boolean>;
  /** Persist the eventId (UNIQUE) + payload. */
  recordEvent: (payload: { eventId: string; provider: string; model: string; action: string }) => Promise<void>;
  /** Emit a realtime event so open previews/lists refresh. */
  emit: (channel: string, event: string, data: unknown) => void;
}

export interface WebhookRequest {
  provider: CmsProviderId;
  headers: Record<string, string>;
  rawBody: string; // the EXACT bytes received, needed for HMAC
  secret: string; // STRAPI_WEBHOOK_SECRET
}

export interface WebhookResult {
  status: number;
  body: { ok: boolean; deduped?: boolean; reason?: string };
}

export async function handleCmsWebhook(req: WebhookRequest, deps: WebhookDeps): Promise<WebhookResult> {
  // 1. Verify, throws on bad signature; caller maps the throw to 401.
  Cms.assertWebhookSignature(req.headers, req.rawBody, req.secret);

  // 2. Parse to domain shape.
  const payload = Cms.parseWebhookPayload(req.provider, req.rawBody);

  // 3. Idempotency, Strapi retries; never double-process.
  if (await deps.alreadyProcessed(payload.eventId)) {
    return { status: 200, body: { ok: true, deduped: true } };
  }
  await deps.recordEvent({
    eventId: payload.eventId,
    provider: payload.provider,
    model: payload.model,
    action: payload.action,
  });

  // 4. Fan out, preview surfaces subscribe to this channel and re-render.
  deps.emit('cms-preview', `cms:${payload.model}:${payload.action}`, {
    slug: payload.slug,
    entityId: payload.entityId,
    locale: payload.locale,
  });

  return { status: 200, body: { ok: true } };
}

/* ── Example NestJS controller wrapper ─────────────────────────────────────
@Controller('webhooks/cms')
export class CmsWebhookController {
  constructor(private readonly deps: CmsWebhookDeps) {}

  @Post(':provider')
  async receive(@Param('provider') provider: CmsProviderId, @Req() req: RawBodyRequest<Request>) {
    try {
      const result = await handleCmsWebhook(
        { provider, headers: req.headers as Record<string,string>,
          rawBody: req.rawBody!.toString(), secret: process.env.STRAPI_WEBHOOK_SECRET! },
        this.deps,
      );
      return result.body;
    } catch (err) {
      throw new UnauthorizedException(err instanceof Error ? err.message : 'bad signature');
    }
  }
}
──────────────────────────────────────────────────────────────────────────── */
