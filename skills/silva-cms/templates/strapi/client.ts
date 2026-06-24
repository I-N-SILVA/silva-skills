/**
 * TEMPLATE, Strapi v5 REST client. The ONLY file that knows Strapi's HTTP
 * surface. Returns mapped DOMAIN objects (via mappers.ts), never raw Strapi
 * JSON. Swap `fetch` for your shared HTTP client (retry/timeout/observability).
 */
import {
  type Article,
  type ArticleListQuery,
  type CmsContext,
  type ContentPage,
  type Paginated,
} from '@yourorg/types/cms';

import { mapStrapiArticle, mapStrapiContentPage, mapStrapiList } from './mappers';
import type { StrapiCmsAdapterConfig } from './index';

export class StrapiRestClient {
  private readonly base: string;
  private readonly token: string;
  private readonly collection: string;
  private readonly contentPageCollection: string;

  constructor(config: StrapiCmsAdapterConfig) {
    this.base = config.baseUrl.replace(/\/+$/, '');
    this.token = config.token;
    this.collection = config.collection ?? 'articles';
    this.contentPageCollection = config.contentPageCollection ?? 'content-pages';
  }

  private async req<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.base}/api${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Strapi ${res.status} ${res.statusText} on ${path}, ${text}`);
    }
    return (await res.json()) as T;
  }

  // `publicationState=preview` surfaces drafts when an editor uses a signed
  // preview link; default is published-only.
  private previewFlag(ctx: CmsContext): string {
    return ctx.preview ? '&publicationState=preview' : '';
  }

  async fetchBySlug(ctx: CmsContext, slug: string): Promise<Article | null> {
    const json = await this.req<{ data: unknown[] }>(
      `/${this.collection}?filters[slug][$eq]=${encodeURIComponent(slug)}&populate=*${this.previewFlag(ctx)}`,
    );
    const first = json.data?.[0];
    return first ? mapStrapiArticle(first) : null;
  }

  async fetchById(ctx: CmsContext, id: string): Promise<Article | null> {
    const json = await this.req<{ data: unknown }>(
      `/${this.collection}/${encodeURIComponent(id)}?populate=*${this.previewFlag(ctx)}`,
    );
    return json.data ? mapStrapiArticle(json.data) : null;
  }

  async list(ctx: CmsContext, query: ArticleListQuery): Promise<Paginated<Article>> {
    const params = new URLSearchParams({ 'pagination[page]': String(query.page ?? 1), 'pagination[pageSize]': String(query.pageSize ?? 20), populate: '*' });
    if (query.locale) params.set('locale', query.locale);
    const json = await this.req<{ data: unknown[]; meta: { pagination: { page: number; pageCount: number; total: number } } }>(
      `/${this.collection}?${params.toString()}${this.previewFlag(ctx)}`,
    );
    return mapStrapiList(json);
  }

  async fetchContentPageBySlug(ctx: CmsContext, slug: string): Promise<ContentPage | null> {
    const json = await this.req<{ data: unknown[] }>(
      `/${this.contentPageCollection}?filters[slug][$eq]=${encodeURIComponent(slug)}&populate=*${this.previewFlag(ctx)}`,
    );
    const first = json.data?.[0];
    return first ? mapStrapiContentPage(first) : null;
  }

  async publish(_ctx: CmsContext, id: string): Promise<Article> {
    const json = await this.req<{ data: unknown }>(`/${this.collection}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ data: { publishedAt: new Date().toISOString() } }),
    });
    return mapStrapiArticle(json.data);
  }
  async unpublish(_ctx: CmsContext, id: string): Promise<Article> {
    const json = await this.req<{ data: unknown }>(`/${this.collection}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ data: { publishedAt: null } }),
    });
    return mapStrapiArticle(json.data);
  }
  async updateDraft(_ctx: CmsContext, id: string, patch: Partial<Article>): Promise<Article> {
    const json = await this.req<{ data: unknown }>(`/${this.collection}/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ data: patch }),
    });
    return mapStrapiArticle(json.data);
  }
}
