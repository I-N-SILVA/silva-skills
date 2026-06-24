/**
 * @yourorg/block-renderer, framework-agnostic renderer for CMS block trees.
 * Register standard + custom block kinds, walk the tree to any output type.
 * The React binding lives in ./react (a thin layer over this engine).
 */
export { BlockRegistry, createBlockRegistry, UnknownBlockError } from './registry.js';
export type { BlockRegistryOptions } from './registry.js';
export type { BlockRenderer, ContentBlock, RenderContext } from './types.js';
