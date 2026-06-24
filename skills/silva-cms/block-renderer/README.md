# @yourorg/block-renderer

A framework-agnostic renderer for CMS block trees (Strapi blocks editor, Sanity portable
text, anything that serializes to typed blocks). Register standard and custom block kinds,
walk the tree to any output type. Ships a React binding on top. The core has zero runtime
dependencies.

## Why

The body field of a CMS article is a JSON tree of typed blocks. You need to turn it into UI
without hardcoding a giant `switch`, and you want editor-authored blocks like `campaign-card`
or `embedded-form` to render real, interactive widgets fed by your app's hooks. A registry
solves both: standard kinds are defaults, custom kinds are registered at the call site, and an
unknown kind hits a visible-but-safe fallback instead of blanking the page.

## Core (framework-agnostic)

```ts
import { createBlockRegistry } from '@yourorg/block-renderer';

const reg = createBlockRegistry<string>()           // OUTPUT type is yours (string here)
  .register('paragraph', (b) => `<p>${b.text}</p>`)
  .register('campaign-card', (b) => `[campaign:${b.props?.id}]`);

reg.render(article.blocks, ctx);                      // -> string[]
```

Generic over `OUTPUT` (React nodes in the app, strings in tests, Markdown, whatever) and
`CONTEXT` (locale, theme, link resolver, current user). `render` recurses through `children`,
hands each renderer a stable `key` and a `renderChildren()` callback.

Unknown kinds: `placeholder` (default, renders something hidden/visible), `fallback` (a full
renderer), or `strict: true` (throws `UnknownBlockError`, good for CI).

## React binding

```tsx
import { ContentBlockRenderer } from '@yourorg/block-renderer/react';

<ContentBlockRenderer
  blocks={article.blocks}
  custom={{
    'campaign-card': (b, { key }) => <CampaignCard key={key} id={String(b.props?.id)} />,
    'embedded-form': (b, { key }) => <CmsForm key={key} slug={String(b.props?.slug)} />,
  }}
  context={{ resolveHref: (h) => `/${locale}${h}`, classFor: (k) => styles[k] }}
/>
```

`defaultBlocks` covers paragraph, heading, quote, code, list, list-item, image, link. Your
custom map merges over (and can override) them. Custom blocks call your core hooks, so a
CMS-authored block becomes a live component.

## Verify

```bash
npx tsx --test test/registry.test.ts   # 7 tests, all green (pure engine, no React needed)
```

The core (`src/`) typechecks and tests with zero deps. The React files (`react/`) compile
inside an app that has `react` installed (excluded from the core tsconfig on purpose).

## House-rule note

Per the silva conventions, a reusable UI component also belongs in the studio-ui registry.
`ContentBlockRenderer` is a candidate: add it there too when wiring this into a real app.
