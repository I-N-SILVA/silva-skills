/**
 * TEMPLATE, BaseCmsAdapter. The domain-shaped CMS contract every vendor
 * adapter implements. Apps NEVER touch an adapter directly, they go
 * through the `Cms` facade (see initCms.ts). Swapping vendor = one env var.
 *
 * Adjust the entity types to your project. Keep methods DOMAIN-shaped
 * (fetchArticleBySlug, submitForm) not vendor-shaped (strapiFindOne).
 *
 * Required methods are `abstract`. Optional surfaces (forms, banners,
 * option-lists) have throwing defaults via `adapterNotImplemented`, so a
 * new vendor can ship reads before everything else.
 *
 * Replace `@yourorg/*` import paths with your packages.
 */
import { adapterNotImplemented } from '@yourorg/adapter-kit';
import type {
  Article,
  ArticleListQuery,
  Banner,
  CmsCapabilities,
  CmsContext,
  CmsProviderId,
  CmsWebhookPayload,
  ContentBlock,
  ContentPage,
  CreateFormSubmissionDTO,
  FormReference,
  FormSubmissionResult,
  OptionList,
  Paginated,
  PreviewToken,
} from '@yourorg/types/cms';

export abstract class BaseCmsAdapter {
  abstract readonly name: CmsProviderId;
  /** What the vendor natively supports, callers branch on this. */
  abstract readonly capabilities: CmsCapabilities;

  // ── Reads (required) ──────────────────────────────────────────────────
  abstract fetchArticleBySlug(ctx: CmsContext, slug: string): Promise<Article | null>;
  abstract fetchArticleById(ctx: CmsContext, id: string): Promise<Article | null>;
  abstract listArticles(ctx: CmsContext, query: ArticleListQuery): Promise<Paginated<Article>>;
  abstract listBlocks(ctx: CmsContext, articleId: string): Promise<ContentBlock[]>;

  abstract fetchContentPageBySlug(ctx: CmsContext, slug: string): Promise<ContentPage | null>;

  // ── Writes / editor surface (required) ────────────────────────────────
  abstract publishArticle(ctx: CmsContext, articleId: string): Promise<Article>;
  abstract unpublishArticle(ctx: CmsContext, articleId: string): Promise<Article>;
  abstract updateArticleDraft(ctx: CmsContext, articleId: string, patch: Partial<Article>): Promise<Article>;

  // ── Preview (required) ────────────────────────────────────────────────
  abstract resolvePreviewToken(ctx: CmsContext, slug: string): Promise<PreviewToken>;

  // ── Webhooks (required) ───────────────────────────────────────────────
  /** Throws on failure (never returns false). Service treats throw as 401. */
  abstract assertWebhookSignature(headers: Record<string, string>, body: string, secret: string): void;
  abstract parseWebhookPayload(provider: CmsProviderId, body: string): CmsWebhookPayload;

  // ── Optional surfaces (throwing defaults; override per vendor) ─────────
  async fetchFormReferenceBySlug(_ctx: CmsContext, _slug: string): Promise<FormReference | null> {
    throw adapterNotImplemented(this.name, 'fetchFormReferenceBySlug');
  }
  async submitForm(_ctx: CmsContext, _input: CreateFormSubmissionDTO): Promise<FormSubmissionResult> {
    throw adapterNotImplemented(this.name, 'submitForm');
  }
  async getBannerBySlug(_ctx: CmsContext, _slug: string): Promise<Banner | null> {
    throw adapterNotImplemented(this.name, 'getBannerBySlug');
  }
  async getOptionList(_ctx: CmsContext, _slug: string): Promise<OptionList | null> {
    throw adapterNotImplemented(this.name, 'getOptionList');
  }

  // ── Lifecycle (optional) ──────────────────────────────────────────────
  /** Boot: verify config, ping vendor, warm caches. */
  async initialize(): Promise<void> {
    return;
  }
  /** Shutdown: close SDK connections, flush. */
  async dispose(): Promise<void> {
    return;
  }
}
