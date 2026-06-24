/**
 * TEMPLATE, parse a Strapi webhook body into the domain CmsWebhookPayload.
 *
 * Produces a deterministic `eventId` so the receiver can idempotency-check
 * against a `cms_webhook_log` table (UNIQUE on eventId), Strapi can and
 * will retry, so the same event must be safe to process twice.
 */
import { createHash } from 'node:crypto';

import { AdapterError, ADAPTER_ERROR_CODES } from '@yourorg/adapter-kit';
import { CMS_PROVIDER_ID, type CmsProviderId, type CmsWebhookPayload } from '@yourorg/types/cms';

interface StrapiWebhookBody {
  event: string; // 'entry.publish' | 'entry.update' | 'entry.unpublish' | 'entry.delete'
  model: string; // 'article' | 'content-page' | ...
  entry: { documentId?: string; id?: number; slug?: string; locale?: string; updatedAt?: string };
}

const EVENT_MAP: Record<string, CmsWebhookPayload['action']> = {
  'entry.publish': 'published',
  'entry.update': 'updated',
  'entry.unpublish': 'unpublished',
  'entry.delete': 'deleted',
};

export function parseStrapiWebhook(provider: CmsProviderId, body: string): CmsWebhookPayload {
  if (provider !== CMS_PROVIDER_ID.STRAPI) {
    throw new AdapterError(
      `Provider mismatch: StrapiCmsAdapter received '${provider}'`,
      ADAPTER_ERROR_CODES.CONTRACT_MISCONFIGURED,
      { context: { provider } },
    );
  }

  let parsed: StrapiWebhookBody;
  try {
    parsed = JSON.parse(body) as StrapiWebhookBody;
  } catch {
    throw new AdapterError('Strapi webhook body is not valid JSON', ADAPTER_ERROR_CODES.INTERNAL);
  }

  const action = EVENT_MAP[parsed.event] ?? 'updated';
  const entityId = String(parsed.entry?.documentId ?? parsed.entry?.id ?? '');
  // Deterministic id: event + model + entity + updatedAt → safe to dedupe on.
  const eventId = createHash('sha256')
    .update(`${parsed.event}:${parsed.model}:${entityId}:${parsed.entry?.updatedAt ?? ''}`)
    .digest('hex');

  return {
    provider,
    eventId,
    action,
    model: parsed.model,
    entityId,
    slug: parsed.entry?.slug,
    locale: parsed.entry?.locale,
  };
}
