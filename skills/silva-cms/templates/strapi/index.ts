/**
 * TEMPLATE, StrapiCmsAdapter. Orchestrator only; logic split across
 * siblings so each is unit-testable in isolation:
 *   client.ts, Strapi v5 REST wrapper
 *   mappers.ts, pure Strapi JSON ↔ domain Article transforms
 *   webhook.ts, event payload parse + idempotent eventId
 *
 * Replace `@yourorg/*` with your packages.
 */
import { createHmac } from 'node:crypto';

import { pickHeader, verifyBearerSecret, verifyHmacSignature } from '@yourorg/adapter-kit';
import {
  CMS_PROVIDER_ID,
  type Article,
  type ArticleListQuery,
  type CmsCapabilities,
  type CmsContext,
  type CmsProviderId,
  type CmsWebhookPayload,
  type ContentBlock,
  type ContentPage,
  type Paginated,
  type PreviewToken,
} from '@yourorg/types/cms';

import { BaseCmsAdapter } from '../BaseCmsAdapter';
import { StrapiRestClient } from './client';
import { parseStrapiWebhook } from './webhook';

export interface StrapiCmsAdapterConfig {
  baseUrl: string;
  token: string;
  webhookSecret: string;
  collection?: string; // default 'articles'
  contentPageCollection?: string; // default 'content-pages'
}

const PREVIEW_TTL_MS = 15 * 60 * 1000;

export class StrapiCmsAdapter extends BaseCmsAdapter {
  readonly name: CmsProviderId = CMS_PROVIDER_ID.STRAPI;
  readonly capabilities: CmsCapabilities = {
    livePreview: false,
    visualEditor: false,
    nativeFocalPoint: false,
    nativeI18n: true,
    schemaInGit: true,
  };

  private readonly client: StrapiRestClient;

  constructor(private readonly config: StrapiCmsAdapterConfig) {
    super();
    this.client = new StrapiRestClient(config);
  }

  fetchArticleBySlug(ctx: CmsContext, slug: string): Promise<Article | null> {
    return this.client.fetchBySlug(ctx, slug);
  }
  fetchArticleById(ctx: CmsContext, id: string): Promise<Article | null> {
    return this.client.fetchById(ctx, id);
  }
  listArticles(ctx: CmsContext, query: ArticleListQuery): Promise<Paginated<Article>> {
    return this.client.list(ctx, query);
  }
  async listBlocks(ctx: CmsContext, articleId: string): Promise<ContentBlock[]> {
    const article = await this.client.fetchById(ctx, articleId);
    return article?.blocks ?? [];
  }
  fetchContentPageBySlug(ctx: CmsContext, slug: string): Promise<ContentPage | null> {
    return this.client.fetchContentPageBySlug(ctx, slug);
  }

  publishArticle(ctx: CmsContext, id: string): Promise<Article> {
    return this.client.publish(ctx, id);
  }
  unpublishArticle(ctx: CmsContext, id: string): Promise<Article> {
    return this.client.unpublish(ctx, id);
  }
  updateArticleDraft(ctx: CmsContext, id: string, patch: Partial<Article>): Promise<Article> {
    return this.client.updateDraft(ctx, id, patch);
  }

  // Strapi has no first-class preview-token endpoint, sign one ourselves
  // with the webhook secret + a short TTL. Receivers verify sig + TTL.
  resolvePreviewToken(ctx: CmsContext, slug: string): Promise<PreviewToken> {
    const expiresAt = new Date(Date.now() + PREVIEW_TTL_MS).toISOString();
    const payload = `${slug}.${expiresAt}.${ctx.userId ?? 'anonymous'}`;
    const sig = createHmac('sha256', this.config.webhookSecret).update(payload).digest('hex');
    return Promise.resolve({
      token: `${Buffer.from(payload).toString('base64url')}.${sig}`,
      slug,
      expiresAt,
      issuedTo: ctx.userId,
    });
  }

  // HMAC takes precedence (edge that injects a signature); otherwise fall
  // back to Strapi's default Bearer-secret webhook scheme.
  assertWebhookSignature(headers: Record<string, string>, body: string, secret: string): void {
    const hmac = pickHeader(headers, 'strapi-signature');
    if (hmac) {
      verifyHmacSignature({ supplied: hmac, body, secret, provider: this.name, prefix: 'sha256=' });
      return;
    }
    verifyBearerSecret({ supplied: pickHeader(headers, 'authorization'), secret, provider: this.name });
  }

  parseWebhookPayload(provider: CmsProviderId, body: string): CmsWebhookPayload {
    return parseStrapiWebhook(provider, body);
  }
}
