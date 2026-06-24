/**
 * TEMPLATE, pure Strapi → domain mappers. NO network, NO side effects →
 * trivially unit-testable. This is the boundary that keeps "vendor JSON is
 * messy" from leaking into the rest of the app.
 *
 * For a real project, split per entity + per version:
 *   mappers/article/v1.ts, mappers/article/stubs.ts, mappers/article/index.ts
 * and dispatch with adapter-kit's resolveVersion + selectMapper. Single file
 * shown here for brevity.
 */
import type { Article, ContentPage, Paginated } from '@yourorg/types/cms';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}

/** Safe empty article for partial/failed responses (the "stub" pattern). */
export function articleStub(): Article {
  return { id: '', slug: '', title: '', contentType: 'blog', blocks: [], publishedAt: null, locale: 'en' };
}

export function mapStrapiArticle(raw: unknown): Article {
  if (!isRecord(raw)) return articleStub();
  // Strapi v5 flattens attributes onto the entity (no more `.attributes`).
  const a = raw;
  return {
    id: String(a.documentId ?? a.id ?? ''),
    slug: typeof a.slug === 'string' ? a.slug : '',
    title: typeof a.title === 'string' ? a.title : '',
    contentType: a.contentType === 'page' ? 'page' : 'blog',
    blocks: Array.isArray(a.blocks) ? (a.blocks as Article['blocks']) : [],
    publishedAt: typeof a.publishedAt === 'string' ? a.publishedAt : null,
    locale: typeof a.locale === 'string' ? a.locale : 'en',
  };
}

export function mapStrapiContentPage(raw: unknown): ContentPage {
  const base = mapStrapiArticle(raw);
  return { id: base.id, slug: base.slug, title: base.title, blocks: base.blocks, locale: base.locale };
}

export function mapStrapiList(json: {
  data: unknown[];
  meta: { pagination: { page: number; pageCount: number; total: number } };
}): Paginated<Article> {
  return {
    items: (json.data ?? []).map(mapStrapiArticle),
    page: json.meta?.pagination?.page ?? 1,
    pageCount: json.meta?.pagination?.pageCount ?? 1,
    total: json.meta?.pagination?.total ?? 0,
  };
}
