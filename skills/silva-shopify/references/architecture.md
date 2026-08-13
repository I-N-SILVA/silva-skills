# Theme architecture reference

## Folder contract

```
.
├── assets/          CSS, JS, SVG, images. Served from Shopify CDN. `.liquid` suffix allowed for
│                    Liquid interpolation inside an asset (avoid, it defeats caching).
├── blocks/          THEME BLOCKS. Reusable, nestable, merchant-addable UI. New in the current era.
├── config/          settings_schema.json (the definition), settings_data.json (the values)
├── layout/          theme.liquid (required), password.liquid, plus any custom layouts
├── locales/         en.default.json (storefront), en.default.schema.json (theme editor)
├── sections/        page regions + section GROUP json files (header-group.json, footer-group.json)
├── snippets/        developer-only reuse, invisible to merchants, accepts arguments
└── templates/       JSON page definitions
    ├── customers/   legacy account pages
    └── metaobject/  templates for custom metaobject entries
```

`layout/theme.liquid` must output `{{ content_for_header }}` in `<head>` and
`{{ content_for_layout }}` in `<body>`. Omitting either breaks the storefront and apps.

## Theme blocks

A theme block is a `.liquid` file in `/blocks`. It is the atom of the current architecture.

```liquid
{% doc %}
  Renders a heading with optional eyebrow text.

  @example
  {% content_for 'block', type: 'heading', id: 'heading' %}
{% enddoc %}

<div class="heading" style="--text-align: {{ block.settings.alignment }}" {{ block.shopify_attributes }}>
  {%- if block.settings.eyebrow != blank -%}
    <p class="heading__eyebrow">{{ block.settings.eyebrow }}</p>
  {%- endif -%}
  <{{ block.settings.tag }} class="heading__text">{{ block.settings.text }}</{{ block.settings.tag }}>
</div>

{% stylesheet %}
  .heading { text-align: var(--text-align); }
{% endstylesheet %}

{% schema %}
{
  "name": "t:general.heading",
  "tag": null,
  "settings": [
    { "type": "inline_richtext", "id": "text", "label": "t:labels.text", "default": "Heading" },
    { "type": "text", "id": "eyebrow", "label": "t:labels.eyebrow" },
    {
      "type": "select", "id": "tag", "label": "t:labels.heading_tag", "default": "h2",
      "options": [
        { "value": "h1", "label": "H1" }, { "value": "h2", "label": "H2" },
        { "value": "h3", "label": "H3" }, { "value": "p",  "label": "P"  }
      ]
    },
    { "type": "text_alignment", "id": "alignment", "label": "t:labels.alignment", "default": "left" }
  ],
  "presets": [{ "name": "t:general.heading", "category": "t:general.text" }]
}
{% endschema %}
```

### Rules

- `{{ block.shopify_attributes }}` is **mandatory** on the block's root element. Without it the
  theme editor cannot highlight or scroll to the block when the merchant selects it.
- `block.settings` and global objects only. **A theme block cannot be passed variables** and
  cannot see variables assigned outside itself. Need arguments? Use a snippet.
- `"blocks": [{ "type": "@theme" }]` makes a block a container. Render children with
  `{% content_for 'blocks' %}`.
- `"blocks": [{ "type": "@app" }]` lets app blocks in. Include it on your main content sections
  or apps cannot integrate.
- Restrict children by name when you need to: `"blocks": [{ "type": "slide" }]`.
- `"tag": null` renders no wrapper element. Otherwise Shopify wraps in a `<div>`.
  **Blocks only.** On a *section*, `tag` must be one of `article`, `aside`, `div`,
  `footer`, `header`, `section`. `null` is a `ValidSchema` error. Omit the key to get a `<div>`.

### How granular should a block be?

Shopify's guidance is **less granular than you think**: "avoid providing blocks that are too
granular. Granularity adds complexity to the theme code and to the merchant editing experience."
Their example is an article byline. Author, date and comment count are one block, not three.

The exception is the product page, where the Theme Store **requires** price, vendor and
description to be individually addressable blocks. So:

- **Product page: granular.** It is a requirement, and merchants really do reorder those.
- **Everything else: grouped.** A merchant who wants a heading, a paragraph and a button in a row
  wants one Group block, not to assemble three and get the gap wrong.

The test: if two elements are always used together and nobody would reorder them relative to each
other, they are one block.

### content_for

Two forms, and they behave differently.

```liquid
{% content_for 'blocks' %}
```
Renders every merchant-configured child block, in the order stored in the JSON template.
**Cannot take custom parameters.** This is the dynamic form.

```liquid
{% content_for 'block', type: 'heading', id: 'section-heading' %}
```
Renders one **static** block of a fixed type at a fixed spot. The merchant can edit its
settings but cannot move or remove it. `id` must be unique within the section. Static blocks
**can** receive arbitrary extra parameters:

```liquid
{% content_for 'block', type: 'slide', id: 'slide-1', color: '#111' %}
```
The block reads them as **bare variables**, not off `block`:

```liquid
<h2 style="color: {{ color | default: 'green' }};">
```

`{{ block.color }}` is nil, and nil in a Liquid attribute fails silently, so this is worth
getting right the first time. Use static blocks for structural things the merchant should style
but not delete (a product title, a price).

Prefer not to pass anything at all. A parameter only reaches a *static* block, so a block that
depends on one breaks the moment a merchant adds it dynamically. If the block needs its section
id for the Section Rendering API, read it from the DOM instead, which holds in both cases:

```js
this.closest('.shopify-section')?.id.replace('shopify-section-', '')
```

## closest: how a nested block finds its data

A theme block cannot be handed a variable and cannot know where it will be nested, so binding it
to "the product" is the central problem. `closest` is the answer, and it is set in the **preset**,
not in Liquid:

```json
"presets": [{
  "name": "t:blocks.product_card",
  "settings": { "product": "{{ closest.product }}" }
}]
```

The block then reads `block.settings.product` and works inside a product template, a featured
product section, or a card, with no code change. Resolution order: the block's own resource
setting, then a parent block's, then the section's, then the template's.

Available: `closest.product`, `closest.collection`, `closest.article`, `closest.blog`,
`closest.page`, `closest.metaobject[<type>]`.

This is the difference between a product block that only works on `templates/product.json` and one
that works anywhere. Reaching for the global `product` object instead is the most common reason a
block cannot be reused.

## Sections

A section is a page region. It hosts blocks and appears in "Add section".

```liquid
<div class="feature-row full-width">
  <div class="feature-row__inner">
    {% content_for 'blocks' %}
  </div>
</div>

{% schema %}
{
  "name": "t:general.feature_row",
  "tag": "section",
  "class": "feature-row-section",
  "blocks": [{ "type": "@theme" }, { "type": "@app" }],
  "max_blocks": 12,
  "enable_on": { "templates": ["index", "page"] },
  "settings": [],
  "presets": [{ "name": "t:general.feature_row", "blocks": [{ "type": "heading" }] }]
}
{% endschema %}
```

- `disabled_on` accepts `{ "templates": [...] }` and `{ "groups": ["header","footer"] }`.
  A `main-*` section should carry `"disabled_on": { "groups": ["header", "footer"] }`.
  **`enable_on` is rejected by Theme Check** (`ValidSchema: Property enable_on is not allowed`)
  despite appearing in older docs. Express the restriction as `disabled_on`, or leave the
  section preset-less so only a section group can place it.
- `presets` may pre-seed `blocks`, which is how a section shows up already looking designed.
- Section IDs at runtime: `section.id`. You need it for the Section Rendering API and for
  scoping per-section CSS custom properties.

## Section groups

JSON files in `/sections`, rendered by `{% sections 'header-group' %}`. They let merchants add,
reorder, and remove sections inside the header and footer areas of every page.

```json
{
  "type": "header",
  "name": "t:general.header",
  "sections": {
    "announcement": { "type": "announcement-bar", "settings": {} },
    "header":       { "type": "header", "settings": {} }
  },
  "order": ["announcement", "header"]
}
```

`"type"` at the top level must be `header` or `footer`. These files are merchant-writable, so
Shopify may rewrite them. Keep the generated-file warning comment at the top.

## Templates

JSON, one per page type. `index`, `product`, `collection`, `list-collections`, `page`, `blog`,
`article`, `search`, `cart`, `404`, `password`. Only `gift_card` stays `.liquid`.

```json
{
  "sections": {
    "main":    { "type": "main-product", "settings": {} },
    "related": { "type": "related-products", "settings": {} }
  },
  "order": ["main", "related"]
}
```

Alternate templates: `templates/product.bundle.json` gives merchants a "bundle" product
template they select per product. Same for `collection.*`, `page.*`.

Blocks live in the template JSON under each section:

```json
"main": {
  "type": "main-product",
  "blocks": {
    "title":  { "type": "product-title", "settings": {} },
    "price":  { "type": "product-price", "settings": {} },
    "buy":    { "type": "buy-buttons",   "settings": {} }
  },
  "block_order": ["title", "price", "buy"],
  "settings": {}
}
```

`metaobject/` templates render custom content entries at their own URLs, which is how you build
editorial or spec pages without a page-per-item.

## Scoped stylesheet and javascript tags

Inside any block, section, or snippet:

```liquid
{% stylesheet %}
  .card { display: grid; }
{% endstylesheet %}

{% javascript %}
  class Card extends HTMLElement { connectedCallback() { /* ... */ } }
  customElements.define('x-card', Card);
{% endjavascript %}
```

Shopify collects these into a single bundled stylesheet and script across the theme, deduped and
only for files actually rendered. This is the correct default. Reach for `assets/*.css` only for
truly global critical CSS.

Caveat: `{% javascript %}` is bundled globally, so it runs on every page that renders the file.
Guard on element presence, do not assume DOM. And keep CSS classes file-specific so Shopify's
stylesheet subsetting works, theme-check flags cross-file class dependencies.

## Liquid July '26 developer preview (not production yet)

Two new tags, on a dev store with the "Liquid July '26" preview enabled, or the skeleton theme
`rc-v2.0.0` branch:

- `{% block %}` renders a reusable theme block directly from a template, naming it, passing
  inputs, and providing body content, much like `{% render %}`. Page structure moves into the
  Liquid template where you can read it.
- `{% partial %}` defines a named region of server-rendered HTML that JavaScript can refresh
  without a full page reload. This is the native answer to "I need interactivity" without a
  client framework.

Existing themes keep working. Sections, theme settings, and JSON templates are unaffected.
Theme Check 3.28.0+ adds rules for syntax errors, excessive complexity, oversized files, invalid
schema structure, and mismatches between block arguments, schemas, and `{% doc %}` declarations.

Verdict: excellent direction, wrong time for client work. Build stable, watch this.
