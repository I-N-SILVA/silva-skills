/**
 * BlockRegistry, the heart of the renderer. A kind -> renderer map plus a
 * tree walker. Generic over OUTPUT (React nodes / strings / anything) and
 * CONTEXT, so the SAME engine renders to JSX in the app and to strings in
 * tests, and so "structured content" is decoupled from any one CMS.
 *
 * The point: standard kinds (paragraph/heading/list/...) ship as defaults;
 * custom kinds (campaign-card, athlete-card, embedded-form) get registered
 * at the call site. An unknown kind hits the fallback (a visible placeholder
 * by default, or a throw in strict mode) so a bad block never blanks a page.
 *
 * Zero dependencies. The React binding (../react) is a thin layer on top.
 */
import type { BlockRenderer, ContentBlock, RenderContext } from './types.js';

export interface BlockRegistryOptions<TOutput, TCtx> {
  /** Renderer for unregistered kinds. Default: a placeholder via `placeholder`. */
  fallback?: BlockRenderer<TOutput, TCtx>;
  /** Build a placeholder output for an unknown kind (used when no `fallback` given and not strict). */
  placeholder?: (kind: string, key: string) => TOutput;
  /** Throw on unknown kinds instead of rendering a placeholder. Good for tests/CI. */
  strict?: boolean;
}

export class UnknownBlockError extends Error {
  readonly code = 'BLOCK_KIND_UNKNOWN';
  constructor(kind: string, known: string[]) {
    super(`No renderer registered for block kind '${kind}'. Registered: ${known.join(', ') || '(none)'}`);
    this.name = 'UnknownBlockError';
  }
}

export class BlockRegistry<TOutput, TCtx = unknown> {
  private readonly renderers = new Map<string, BlockRenderer<TOutput, TCtx>>();
  private readonly options: BlockRegistryOptions<TOutput, TCtx>;

  constructor(options: BlockRegistryOptions<TOutput, TCtx> = {}) {
    this.options = options;
  }

  /** Register (or override) a renderer for a kind. Chainable. */
  register(kind: string, renderer: BlockRenderer<TOutput, TCtx>): this {
    this.renderers.set(kind, renderer);
    return this;
  }

  /** Register many at once: `{ paragraph: r1, heading: r2 }`. Chainable. */
  registerMany(map: Record<string, BlockRenderer<TOutput, TCtx>>): this {
    for (const [kind, renderer] of Object.entries(map)) this.renderers.set(kind, renderer);
    return this;
  }

  has(kind: string): boolean {
    return this.renderers.has(kind);
  }

  resolve(kind: string): BlockRenderer<TOutput, TCtx> | undefined {
    return this.renderers.get(kind);
  }

  kinds(): string[] {
    return Array.from(this.renderers.keys());
  }

  /** Render a block array to OUTPUT[]. Recurses through children. */
  render(blocks: ContentBlock[] | undefined, context: TCtx): TOutput[] {
    return this.renderAt(blocks, context, 'root');
  }

  private renderAt(blocks: ContentBlock[] | undefined, context: TCtx, parentKey: string): TOutput[] {
    if (!blocks || blocks.length === 0) return [];
    const out: TOutput[] = [];
    let i = 0;
    for (const block of blocks) {
      out.push(this.renderOne(block, context, `${parentKey}.${i}`));
      i++;
    }
    return out;
  }

  private renderOne(block: ContentBlock, context: TCtx, key: string): TOutput {
    const ctx: RenderContext<TOutput, TCtx> = {
      context,
      key,
      renderChildren: (children) => this.renderAt(children ?? block.children, context, key),
    };
    const renderer = this.renderers.get(block.kind);
    if (renderer) return renderer(block, ctx);

    if (this.options.strict) throw new UnknownBlockError(block.kind, this.kinds());
    if (this.options.fallback) return this.options.fallback(block, ctx);
    if (this.options.placeholder) return this.options.placeholder(block.kind, key);
    throw new UnknownBlockError(block.kind, this.kinds());
  }
}

/** Convenience factory. */
export function createBlockRegistry<TOutput, TCtx = unknown>(
  options?: BlockRegistryOptions<TOutput, TCtx>,
): BlockRegistry<TOutput, TCtx> {
  return new BlockRegistry<TOutput, TCtx>(options);
}
