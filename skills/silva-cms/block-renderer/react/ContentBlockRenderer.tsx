/**
 * ContentBlockRenderer, the React entry point. Renders a CMS block tree with
 * the default kinds plus any custom blocks you pass. This is the component
 * apps drop in to render Article/ContentPage bodies.
 *
 * Custom blocks (campaign-card, athlete-card, embedded-form, ...) are just
 * more renderers, registered at the call site. They can pull live data via
 * your core hooks, so a CMS-authored block can render a real, interactive
 * widget. That is the whole payoff of the registry pattern.
 *
 *   <ContentBlockRenderer
 *     blocks={article.blocks}
 *     custom={{
 *       'campaign-card': (b, { key }) => <CampaignCard key={key} id={String(b.props?.id)} />,
 *       'embedded-form': (b, { key }) => <CmsForm key={key} slug={String(b.props?.slug)} />,
 *     }}
 *     context={{ resolveHref: (h) => `/${locale}${h}`, classFor: (k) => styles[k] }}
 *   />
 *
 * Generated for silva-cms (block-renderer kit).
 */
import { useMemo, type ReactElement, type ReactNode } from 'react';

import { BlockRegistry, type BlockRenderer, type ContentBlock } from '../src/index.js';
import { defaultBlocks, type BlockContext } from './defaultBlocks.js';

export interface ContentBlockRendererProps<TCtx extends BlockContext = BlockContext> {
  blocks: ContentBlock[] | undefined;
  /** Custom kind renderers merged over (and able to override) the defaults. */
  custom?: Record<string, BlockRenderer<ReactNode, TCtx>>;
  /** Context handed to every renderer (link resolver, class map, locale, ...). */
  context?: TCtx;
  /** Throw on unknown kinds instead of rendering a placeholder. Default false. */
  strict?: boolean;
}

export function ContentBlockRenderer<TCtx extends BlockContext = BlockContext>({
  blocks,
  custom,
  context,
  strict = false,
}: ContentBlockRendererProps<TCtx>): ReactElement {
  const registry = useMemo(() => {
    const reg = new BlockRegistry<ReactNode, TCtx>({
      strict,
      placeholder: (kind, key) => (
        <div key={key} data-unknown-block={kind} style={{ display: 'none' }} />
      ),
    });
    // Defaults are typed against BlockContext; TCtx extends it, so they are safe.
    reg.registerMany(defaultBlocks as unknown as Record<string, BlockRenderer<ReactNode, TCtx>>);
    if (custom) reg.registerMany(custom);
    return reg;
  }, [custom, context, strict]);

  const ctx = (context ?? ({} as TCtx)) as TCtx;
  return <>{registry.render(blocks, ctx)}</>;
}
