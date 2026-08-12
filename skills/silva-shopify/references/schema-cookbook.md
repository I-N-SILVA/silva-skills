# Schema cookbook

## Setting types

**Basic input** (all support `visible_if`):
`checkbox`, `number`, `radio`, `range`, `select`, `text`, `textarea`

**Specialized input** (all support `visible_if`):
`article`, `blog`, `collection`, `collection_list`, `color`, `color_background`, `color_scheme`,
`color_scheme_group`, `font_picker`, `html`, `image_picker`, `inline_richtext`, `link_list`,
`liquid`, `metaobject`, `metaobject_list`, `page`, `product`, `product_list`, `richtext`,
`text_alignment`, `url`, `video`, `video_url`

**Sidebar** (hold no value, purely presentational in the editor):
`header`, `paragraph`

### Notes that bite people

- `range` **requires** `min`, `max`, `step`, and `default`. The default must land exactly on a
  step or the theme fails to load. `(max - min) / step` must be at most 101 steps.
- `richtext` defaults must be wrapped in a valid tag (`<p>`, `<ul>`, ...). A bare string default
  is a schema error.
- `inline_richtext` allows bold/italic/link but no block tags. Correct for headings.
- `text_alignment` outputs `left` / `center` / `right`. Use it instead of hand-rolling a select.
- `image_picker` returns nil until the merchant picks one. Always guard, and always ship a
  fallback (an SVG placeholder or `| placeholder_svg_tag`).
- `color_scheme` and `color_scheme_group` are how modern themes do light/dark/accent sections.
  Define the group in `settings_schema.json`, reference the scheme per section.
- `liquid` settings let merchants inject Liquid. Powerful, and a support burden. Offer sparingly.
- `product_list` / `collection_list` take a `limit`.

## Conditional settings: visible_if

Stop showing merchants settings that do not apply.

```json
{
  "type": "select", "id": "layout", "label": "t:labels.layout", "default": "grid",
  "options": [
    { "value": "grid",   "label": "t:options.layout.grid" },
    { "value": "slider", "label": "t:options.layout.slider" }
  ]
},
{
  "type": "range", "id": "columns", "label": "t:labels.columns",
  "min": 2, "max": 6, "step": 1, "default": 4,
  "visible_if": "{{ section.settings.layout == 'grid' }}"
}
```

Scopes available inside the expression: `section.settings.*`, `block.settings.*`, and
`settings.*` (global). Operators: `==`, `!=`, `>`, `<`, `>=`, `<=`, `and`, `or`, `empty`, `blank`.

Limitation that matters: conditions cannot read **resolved** data. You can test whether a
`product` setting has a value, you cannot test that product's title or tags.

```json
"visible_if": "{{ section.settings.featured_product != blank }}"
```

## Presets

A block or section without `presets` cannot be added by a merchant. This is the single most
common reason "my section does not show up".

```json
"presets": [
  {
    "name": "t:presets.hero_centered",
    "category": "t:categories.banners",
    "settings": { "height": "large", "overlay_opacity": 40 },
    "blocks": [
      { "type": "heading", "settings": { "text": "New season" } },
      { "type": "text" },
      { "type": "button", "settings": { "label": "Shop now" } }
    ]
  }
]
```

`category` groups the entry in the "Add section" picker. Multiple presets from one file is how
you ship variants (a "Column" and a "Row" preset from a single `group.liquid`).

For nested block presets, blocks can nest inside blocks in the preset tree, mirroring runtime.

## Availability gates

```json
"disabled_on": { "groups": ["header", "footer"], "templates": ["password"] },
"limit": 1,
"max_blocks": 16
```

`"limit": 1` for things like a main product section that must not be duplicated.

`enable_on` appears in older documentation and is **rejected by Theme Check**
(`ValidSchema: Property enable_on is not allowed`). Use `disabled_on`. To keep a section out of
page bodies entirely, ship it without `presets`: a preset-less section can only be placed by a
section group or a JSON template, which is exactly the constraint you wanted.

## LiquidDoc

Document snippets and blocks so the editor autocompletes them and theme-check validates callers.

```liquid
{% doc %}
  Renders a product card.

  @param {object} product - The product to render
  @param {string} [image_ratio] - 'square' | 'portrait' | 'natural'. Defaults to 'square'.
  @param {boolean} [show_vendor] - Render the vendor line
  @param {number} [index] - Position in the grid, used to skip lazy-loading the first row

  @example
  {% render 'product-card', product: product, index: forloop.index0 %}
{% enddoc %}
```

- Types recognised: `string`, `number`, `boolean`, `object`. That is all four.
- `[name]` in brackets means optional. Unbracketed means required, and theme-check warns when a
  caller omits it.
- `@description` is optional as a tag, prose before the first `@` is treated as the description.
- Multiple `@example` blocks are allowed.
- Usage checking switches off if the render target is a variable (`{% render snippet_name %}`).

## Locales

Editor-facing strings live in `locales/en.default.schema.json` and are referenced as `t:` keys:

```json
{ "labels": { "alignment": "Alignment" } }
```
referenced as `"label": "t:labels.alignment"`.

Storefront strings live in `locales/en.default.json`, used with the `t` filter:

```liquid
{{ 'products.product.add_to_cart' | t }}
{{ 'cart.item_count' | t: count: cart.item_count }}
```

Pluralisation uses `one` / `other` keys. Never concatenate translated fragments, pass
interpolation variables instead.

## settings_schema.json shape

An array. First entry is always `theme_info`:

```json
[
  {
    "name": "theme_info",
    "theme_name": "Silva Base",
    "theme_version": "1.0.0",
    "theme_author": "Silva",
    "theme_documentation_url": "https://...",
    "theme_support_url": "https://..."
  },
  { "name": "t:general.colors", "settings": [ ... ] }
]
```

`settings_data.json` holds the values, is merchant-writable, and Shopify rewrites it. Treat it as
data, not source. Use it to ship a designed default state, then never hand-edit it after launch.
