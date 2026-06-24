/**
 * Default renderers for the standard block kinds. Register these, then add
 * your custom kinds on top. They are deliberately minimal and unstyled, pass
 * `className`s via context or override per kind. Generated for silva-cms.
 */
import type { ReactNode } from 'react';

import type { BlockRenderer } from '../src/index.js';

/** Context the React renderers expect. Extend freely. */
export interface BlockContext {
  /** Resolve a CMS-relative href to an app route (i18n prefixes, etc.). */
  resolveHref?: (href: string) => string;
  /** Optional class map per kind for design-system styling. */
  classFor?: (kind: string) => string | undefined;
}

const cls = (ctx: BlockContext, kind: string): string | undefined => ctx.classFor?.(kind);

export const defaultBlocks: Record<string, BlockRenderer<ReactNode, BlockContext>> = {
  paragraph: (block, { key, context }) => (
    <p key={key} className={cls(context, 'paragraph')}>
      {block.text}
    </p>
  ),

  heading: (block, { key, context }) => {
    const level = Number(block.props?.level ?? 2);
    const Tag = (`h${Math.min(Math.max(level, 1), 6)}`) as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    return (
      <Tag key={key} className={cls(context, 'heading')}>
        {block.text}
      </Tag>
    );
  },

  quote: (block, { key, context }) => (
    <blockquote key={key} className={cls(context, 'quote')}>
      {block.text}
    </blockquote>
  ),

  code: (block, { key, context }) => (
    <pre key={key} className={cls(context, 'code')}>
      <code>{block.text}</code>
    </pre>
  ),

  list: (block, { key, context, renderChildren }) => {
    const ordered = block.props?.ordered === true;
    const Tag = ordered ? 'ol' : 'ul';
    return (
      <Tag key={key} className={cls(context, 'list')}>
        {renderChildren()}
      </Tag>
    );
  },

  'list-item': (block, { key, context, renderChildren }) => (
    <li key={key} className={cls(context, 'list-item')}>
      {block.text}
      {renderChildren()}
    </li>
  ),

  image: (block, { key, context }) => {
    const src = String(block.props?.src ?? '');
    const alt = String(block.props?.alt ?? '');
    return <img key={key} src={src} alt={alt} className={cls(context, 'image')} />;
  },

  link: (block, { key, context, renderChildren }) => {
    const raw = String(block.props?.href ?? '#');
    const href = context.resolveHref?.(raw) ?? raw;
    return (
      <a key={key} href={href} className={cls(context, 'link')}>
        {block.text ?? renderChildren()}
      </a>
    );
  },
};
