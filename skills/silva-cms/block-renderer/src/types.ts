/**
 * Block tree shape. CMS body fields (Strapi blocks editor, Sanity portable
 * text, etc.) serialize to a tree of typed blocks. The renderer is generic
 * over the OUTPUT type (React nodes in the app, strings in tests) and an
 * arbitrary CONTEXT (locale, theme, current user, link resolver).
 *
 * Keep this aligned with `ContentBlock` in @yourorg/types/cms.
 */
export interface ContentBlock {
  /** Discriminator. Standard kinds: paragraph, heading, list, list-item, quote, code, image, link. Custom kinds: anything you register. */
  kind: string;
  /** Inline text payload (paragraph/heading/quote/code/list-item). */
  text?: string;
  /** Arbitrary per-kind props (heading level, image src/alt, link href, custom card id). */
  props?: Record<string, unknown>;
  /** Nested blocks (lists, layout containers, custom composite blocks). */
  children?: ContentBlock[];
}

/** Passed to every renderer. `renderChildren` recurses; `context` is yours. */
export interface RenderContext<TOutput, TCtx> {
  /** Render this block's children (or any block array) with the same registry. */
  renderChildren: (children?: ContentBlock[]) => TOutput[];
  /** Caller-supplied context (locale, theme, link resolver, current user, ...). */
  context: TCtx;
  /** Stable, unique key for this node in the tree (use as React `key`). */
  key: string;
}

export type BlockRenderer<TOutput, TCtx> = (
  block: ContentBlock,
  ctx: RenderContext<TOutput, TCtx>,
) => TOutput;
