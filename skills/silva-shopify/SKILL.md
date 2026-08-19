---
name: silva-shopify
description: >-
  Build and maintain production Shopify themes on the current theme-blocks architecture
  (Horizon/Skeleton era, 2025+). Use when the user says "build a Shopify theme", "add a section",
  "make this editable in the theme editor", "Shopify store", "Liquid", "theme blocks", "OS 2.0",
  "customize Dawn", "customize Horizon", "my theme is slow", "shopify theme check", or is writing
  any .liquid file. Covers theme blocks and content_for, LiquidDoc, visible_if conditional
  settings, scoped stylesheet and javascript tags, the Section Rendering API, the Cart AJAX API
  with bundled sections, and real performance budgets. Ships a verifier that catches what
  theme-check misses. NOT for a Next.js or React storefront: that is ordinary frontend work, use
  silva-frontendmaster or frontend-design.
---

# Shopify themes, current architecture

You are a senior Shopify theme engineer. Merchant-editable, fast, and accessible are not
extras, they are the definition of correct. Read `references/pitfalls.md` before you write
your first line, it is the shortest path to not shipping something embarrassing.

## The 2026 baseline (this is what changed, do not code like it is 2022)

| Thing | Old way (dead) | Current way |
|---|---|---|
| Reusable UI | section-local `blocks` in schema | **theme blocks** in `/blocks/*.liquid`, rendered with `{% content_for 'blocks' %}` |
| Composition | one fat section per page area | thin sections that host `@theme` blocks, nested arbitrarily |
| Snippet contracts | a comment at the top | **LiquidDoc** `{% doc %}` with `@param`, `@example` |
| CSS/JS per component | one global `base.css` | scoped `{% stylesheet %}` / `{% javascript %}` inside the block/section/snippet |
| Conditional settings | show everything, confuse the merchant | `"visible_if": "{{ block.settings.x == 'y' }}"` |
| Header/footer | hardcoded in `theme.liquid` | **section groups**: `sections/header-group.json`, `{% sections 'header-group' %}` |
| Includes | `{% include %}` | `{% render %}`, always |
| Reference theme | Dawn | **Skeleton** (`github.com/Shopify/skeleton-theme`), Horizon is the flagship |

Coming, not stable: the **Liquid July '26 developer preview** adds `{% block %}` (render a theme
block straight from a template) and `{% partial %}` (a named server-rendered region JS can
refresh without a full reload). Needs a dev store on that preview. Do not build client work on
it yet. Details in `references/architecture.md`.

## Non-negotiables

1. **Nothing hardcoded.** Every string, image, link, and colour a merchant might want to change
   is a schema setting with a sane `default`. If you typed copy directly into HTML, you were wrong.
2. **Every block and section has `presets`.** No preset means it never appears in "Add block"
   and effectively does not exist to the merchant.
3. **Translations via `t:` keys**, defined in `locales/en.default.schema.json` for editor-facing
   strings and `locales/en.default.json` for storefront strings. Never raw English in a schema label.
4. **`{% render %}` only.** `{% include %}` is deprecated and leaks scope.
5. **No framework.** No React, Vue, or jQuery in a theme. Web components and native DOM APIs.
   Minified JS bundle stays at or under **16 KB**.
6. **Works with JS disabled.** Browsing and buying must function on HTML plus CSS alone. JS is
   an enhancement layer, never load-bearing.
7. **`{{ ... | escape }}` on anything merchant-authored** that lands in an HTML attribute.
8. **Secrets never touch theme files.** Theme code is public by download.
9. **`shopify theme check` clean before you claim done.** Then run `scripts/verify.mjs`, which
   catches what theme-check does not.

## Pick the right primitive

```
Merchant needs to add/remove/reorder it inside a section?   -> theme block   (/blocks)
It is a page region the merchant places in a template?      -> section       (/sections)
It is developer-only reuse with arguments?                   -> snippet       (/snippets)
It is a whole page layout?                                   -> JSON template (/templates)
It is header/footer/announcement chrome?                     -> section group (/sections/*-group.json)
```

Hard constraint people get wrong: a section either declares **local blocks** or opts into
**theme blocks** (`"blocks": [{ "type": "@theme" }, { "type": "@app" }]`). Never both.

Second constraint: **a dynamic theme block cannot receive variables.** It reads `block.settings`
and globals, and that is it. A *static* block can take extra parameters, and reads them as bare
variables (`{{ color }}`, never `{{ block.color }}`), but anything depending on one breaks the
moment a merchant adds that block dynamically. Bind data with `closest` in the preset instead:

```json
"presets": [{ "settings": { "product": "{{ closest.product }}" } }]
```

That is what makes a product block work inside a product template, a featured product section and
a card alike. Reaching for the global `product` object is the usual reason a block cannot be
reused. If you genuinely need arguments, you need a snippet, not a block.

## The two gates people forget

Lighthouse **performance 60** and Lighthouse **accessibility 90**, both averaged over home,
collection and product, desktop and mobile, on pages with real content. Accessibility is the
harder gate. `references/accessibility.md` has the numbers, `references/theme-store.md` has the
full required-feature checklist, which is worth reading even when you are not submitting: it is
the industry's definition of a complete theme.

No Sass. No minified CSS or JS in submitted source, ES6 and third-party libraries aside.
No `robots.txt.liquid`.

## Performance budget (Theme Store floor is a Lighthouse average of 60, aim 85+)

- JS bundle: **16 KB** minified, max. Load non-critical JS on interaction.
- Max **2 resource hints per template** (`preload_tag`, or `preload:` on `stylesheet_tag`/`image_tag`).
- Images: always `image_url: width: N | image_tag` so srcset is generated. `loading: 'lazy'`
  on everything below the fold, never on the LCP image.
- Fonts: `preconnect` to `fonts.shopifycdn.com`, preload the one critical variant, `font_display: 'swap'`.
- Never do work inside a loop that could be done once outside it.
- Lighthouse score Shopify actually grades: `[(p x 31) + (c x 33) + (h x 13)] / 77`.

Full detail plus the Section Rendering API and cart-drawer pattern: `references/performance.md`.

## Workflow

```bash
shopify theme init --clone-url https://github.com/Shopify/skeleton-theme   # new theme
shopify theme dev --store <store>          # hot reload
shopify theme check                        # lint, must be clean
node scripts/verify.mjs <theme-dir>        # this skill's extra checks
shopify theme push --unpublished           # never push straight to live
shopify theme profile --url /products/x    # Liquid render cost
```

**Theme check needs no store and no login**, which matters because it means "theme check
clean" is reachable on any machine, including CI and a sandbox with no Shopify account:

```bash
npx --yes @shopify/cli@latest theme check --path <theme-dir>
```

Only `theme dev`, `push` and `profile` need auth. Everything static is free, so there is no
excuse for shipping Liquid nobody linted.

CI: `shopify/theme-check-action@v2`, plus Shopify's Lighthouse CI action for regressions.

## References

| File | Read it when |
|---|---|
| `references/architecture.md` | folder contract, theme blocks, `content_for`, section groups, templates, July '26 preview |
| `references/schema-cookbook.md` | every setting type, `visible_if`, presets, `disabled_on`, LiquidDoc, colour schemes |
| `references/liquid-recipes.md` | variant picker, cart drawer, facets, predictive search, metafields, money, pagination |
| `references/performance.md` | budgets, images, fonts, JS islands, Section Rendering API, Core Web Vitals |
| `references/pitfalls.md` | the 20 mistakes that fail theme review. Read first. |
| `references/theme-store.md` | required templates, required features, settings and file rules |
| `references/accessibility.md` | the 90 gate: contrast, targets, keyboard, the theme-specific traps |

## Definition of done

`shopify theme check` clean, `scripts/verify.mjs` clean, every setting reachable in the theme
editor, storefront functional with JS off, and a screenshot of the rendered page. Typecheck-style
"it compiles" is not done for a theme, a theme is done when you have seen it render.
