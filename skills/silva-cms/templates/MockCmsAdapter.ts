/**
 * TEMPLATE, MockCmsAdapter. Ships WITH the CMS package (export it from a
 * `./testing` subpath). Every test points CMS_PROVIDER=mock so CI never
 * depends on a live Strapi. Returns deterministic fixtures.
 */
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

import { BaseCmsAdapter } from './BaseCmsAdapter';

const FIXTURE: Article = {
  id: 'mock-1',
  slug: 'hello-world',
  title: 'Hello World',
  contentType: 'blog',
  blocks: [{ kind: 'paragraph', text: 'Mocked content.' }],
  publishedAt: '2024-01-01T00:00:00.000Z',
  locale: 'en',
};

export class MockCmsAdapter extends BaseCmsAdapter {
  readonly name: CmsProviderId = CMS_PROVIDER_ID.MOCK;
  readonly capabilities: CmsCapabilities = {
    livePreview: true,
    visualEditor: false,
    nativeFocalPoint: true,
    nativeI18n: true,
    schemaInGit: false,
  };

  async fetchArticleBySlug(_ctx: CmsContext, slug: string): Promise<Article | null> {
    return slug === FIXTURE.slug ? FIXTURE : null;
  }
  async fetchArticleById(_ctx: CmsContext, id: string): Promise<Article | null> {
    return id === FIXTURE.id ? FIXTURE : null;
  }
  async listArticles(_ctx: CmsContext, _query: ArticleListQuery): Promise<Paginated<Article>> {
    return { items: [FIXTURE], page: 1, pageCount: 1, total: 1 };
  }
  async listBlocks(): Promise<ContentBlock[]> {
    return FIXTURE.blocks;
  }
  async fetchContentPageBySlug(_ctx: CmsContext, slug: string): Promise<ContentPage | null> {
    return { id: 'mock-page', slug, title: 'Mock Page', blocks: FIXTURE.blocks, locale: 'en' };
  }
  async publishArticle(): Promise<Article> {
    return { ...FIXTURE, publishedAt: new Date().toISOString() };
  }
  async unpublishArticle(): Promise<Article> {
    return { ...FIXTURE, publishedAt: null };
  }
  async updateArticleDraft(_ctx: CmsContext, _id: string, patch: Partial<Article>): Promise<Article> {
    return { ...FIXTURE, ...patch };
  }
  async resolvePreviewToken(_ctx: CmsContext, slug: string): Promise<PreviewToken> {
    return { token: 'mock-token', slug, expiresAt: '2099-01-01T00:00:00.000Z' };
  }
  // Mock accepts any signature (tests don't verify auth).
  assertWebhookSignature(): void {
    return;
  }
  parseWebhookPayload(provider: CmsProviderId, _body: string): CmsWebhookPayload {
    return { provider, eventId: 'mock-event', action: 'updated', model: 'article', entityId: FIXTURE.id, slug: FIXTURE.slug };
  }
}
