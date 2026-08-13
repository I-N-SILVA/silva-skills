# Theme Store requirements

The checkable list. Source: `shopify.dev/docs/storefronts/themes/store/requirements`.

Useful even when you are not submitting: it is the industry's definition of a complete theme, and
the things on it are the things merchants ask for three weeks after launch.

## The two scores

| Gate | Floor |
|---|---|
| Lighthouse **performance**, averaged over home, collection, product, desktop and mobile | **60** |
| Lighthouse **accessibility**, same pages and devices | **90** |

Accessibility is the harder gate and the one people forget. 90 is not a pass mark you reach by
accident. Details and the checkable rules: `references/accessibility.md`.

Scores are measured on pages with **real content**. Empty sections do not count, so a theme that
only scores well because the demo store is empty has not scored well.

## Required templates

```
layout/theme.liquid
templates/404.json          templates/index.json
templates/article.json      templates/list-collections.json
templates/blog.json         templates/page.json
templates/cart.json         templates/page.contact.json
templates/collection.json   templates/password.json
templates/product.json      templates/search.json
templates/gift_card.liquid
config/settings_data.json   config/settings_schema.json
```

`page.contact.json` is the one people miss. `gift_card` is the only Liquid template left.

## Required features

Tick these off before claiming done. Grouped by where they live.

**Product page**
- [ ] Title, variant price, unit price, compare-at price, description, options
- [ ] Variant **images**: changing a variant changes the gallery
- [ ] Rich media: video and 3D models, not just images
- [ ] Accelerated checkout buttons (`{{ form | payment_button }}`)
- [ ] Shop Pay Installments banner
- [ ] Pickup availability
- [ ] Related product recommendations **and** complementary products
- [ ] `{ "type": "@app" }` in the main section's blocks
- [ ] Main section exposes price, vendor, description as **individual blocks**

**Collection and search**
- [ ] Title, description, image, product grid
- [ ] Faceted filtering and sorting, on both collection and search
- [ ] Pagination or lazy loading
- [ ] Unit pricing
- [ ] Predictive search

**Cart**
- [ ] Line item title, unit price, image, final price, quantity, options
- [ ] Discounts shown
- [ ] Selling plans shown
- [ ] Unit pricing

**Chrome and store-wide**
- [ ] Header and footer rendered from **section groups**
- [ ] Account component in the header
- [ ] **Multi-level menus** (Shopify menus nest three deep; two is not enough)
- [ ] Country and language selectors for multi-market stores
- [ ] Newsletter signup
- [ ] Follow on Shop button
- [ ] Social sharing metadata via the `page_image` object
- [ ] Image focal point support
- [ ] **Custom Liquid section**, available on every template that takes sections
- [ ] Custom Liquid block wherever app blocks are accepted

## Settings

- At least **4 colours**.
- Every background colour setting needs a matching foreground setting. A `color_scheme_group`
  satisfies this by construction, which is a good reason to use one.
- `font_picker` with defaults, never a text field.
- Every setting has a label, and the label is a `t:` key.
- Header and footer `link_list` settings default to `main-menu` and `footer`.
- `theme_info` present in `settings_schema.json`.

## File rules that fail review

- **No Sass.** `.css` or `.css.liquid` only.
- **No minified CSS or JS**, except ES6 modules and third-party libraries. Ship readable source.
  This sits against the 16 KB budget in `references/performance.md`: the budget is what the
  browser should end up executing, not a licence to check in a bundle nobody can read.
- **No `robots.txt.liquid`.**
- Protocol-relative URLs for assets.

## Browsers

Desktop: Safari (latest 2), Chrome (latest 3), Firefox (latest 3), Edge (latest 2).
Mobile: iOS Safari (latest 2), Chrome Mobile (latest 3), Samsung Internet (latest 2).
Plus the Instagram, Facebook and Pinterest webviews, which is where `100vh` and `<dialog>` go
wrong first.

## Demo store

One per preset. Bogus Gateway or Shopify Payments test mode, every other checkout option off.
Real copy, no Lorem Ipsum. No apps, except a free review or translation app that is fully
translated.

## What this list is not

It is the floor, not the goal. Shopify's own accessibility requirements are estimated to cover
only 16 to 22% of WCAG success criteria, and Shopify does not audit apps at all, so a compliant
theme plus three apps is not a compliant store. Say that out loud to a client rather than letting
"Theme Store approved" do work it cannot do.
