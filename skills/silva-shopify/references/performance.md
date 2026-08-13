# Performance reference

## Budgets, with numbers

| Metric | Target |
|---|---|
| Minified JS bundle | **16 KB or less** (Shopify's own stated limit) |
| Resource hints per template | **2 max** (`preload_tag`, or `preload:` on `stylesheet_tag`/`image_tag`) |
| Lighthouse performance (Theme Store floor) | 60 average |
| Lighthouse performance (what good looks like) | 85+ |
| Lighthouse **accessibility** (Theme Store floor) | **90 average**, see `references/accessibility.md` |
| LCP | under 2.5s |
| CLS | under 0.1 |
| INP | under 200ms |

**Budget note:** 16 KB is what the browser should end up executing. It is not permission to check
in a bundle. The Theme Store rejects minified CSS and JS in submitted source, ES6 modules and
third-party libraries aside, so write readable code that happens to be small rather than small
code nobody can read.

**INP is the one that moved.** It replaced FID and, unlike FID, it measures *every* interaction in
a session rather than the first. For a theme that changes what matters: a single slow handler on a
variant swap or a filter click now costs you on every use, not once. Long tasks during idle are
cheap; long tasks in a click handler are not. Measure with real interaction, not a cold load.

Shopify's weighted Lighthouse formula, which is what actually gets graded:

```
[(product x 31) + (collection x 33) + (home x 13)] / 77
```

Collection and product pages carry the weight. Optimise those first, the homepage matters least.

## Images

Always go through `image_url` then `image_tag`. `image_tag` generates srcset with sensible widths
for free.

```liquid
{{ product.featured_image | image_url: width: 1600 | image_tag:
     loading: 'lazy',
     sizes: '(min-width: 990px) 33vw, 50vw',
     alt: product.featured_image.alt | escape,
     class: 'product-card__image' }}
```

Rules:
- **Never** `loading: 'lazy'` on the LCP image (first hero, first product image). It measurably
  delays LCP. Use `fetchpriority: 'high'` there instead.
- In a grid, skip lazy for the first row: `loading: forloop.index0 < 4 ? ... ` is not Liquid, so
  do it with an `if`.
- Always set `width` and `height` (or an aspect-ratio box) or you get CLS.
- `alt` from merchant data must be escaped.
- `| placeholder_svg_tag: 'placeholder-svg'` for empty states in the editor.

## Fonts

```liquid
{%- unless settings.type_body_font.system? -%}
  <link rel="preconnect" href="https://fonts.shopifycdn.com" crossorigin>
  {{ settings.type_body_font | font_url | preload_tag: as: 'font', crossorigin: 'anonymous' }}
{%- endunless -%}
```

Then in a `{% style %}` block, emit the faces with swap:

```liquid
{{ settings.type_body_font | font_face: font_display: 'swap' }}
{{ settings.type_body_font | font_modify: 'weight', 'bold' | font_face: font_display: 'swap' }}
```

Preload exactly one variant, the base weight. Preloading four fonts is slower than preloading none.
System fonts are the fastest option and `.system?` lets you skip all of it.

## CSS

- Global critical CSS in `assets/critical.css`, loaded with `stylesheet_tag: preload: true`.
- Everything else in `{% stylesheet %}` inside the component, so Shopify bundles and subsets it.
- Keep class names file-local. Shopify's subsetting drops CSS for files not rendered, so a class
  defined in `blocks/a.liquid` and used in `blocks/b.liquid` will break when only `b` renders.
  Theme-check has a rule for this.

## JavaScript

Web components are the correct pattern. Self-contained, lazy by nature, no framework.

```liquid
{% javascript %}
  class QuantityInput extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input');
      if (!this.input) return;
      this.addEventListener('click', this.onClick);
    }
    onClick = (event) => {
      const button = event.target.closest('button[data-step]');
      if (!button) return;
      event.preventDefault();
      const step = Number(button.dataset.step);
      this.input.value = Math.max(1, Number(this.input.value) + step);
      this.input.dispatchEvent(new Event('change', { bubbles: true }));
    };
  }
  customElements.define('quantity-input', QuantityInput);
{% endjavascript %}
```

- Wrap standalone scripts in an IIFE to avoid namespace collisions.
- `defer` or `async` on every `<script>`. A parser-blocking script is a bug.
- Import on interaction for anything heavy (a lightbox, a video player).
- Guard every `querySelector`. Bundled JS runs on pages where your markup is absent.

## Section Rendering API

Re-render server-side HTML without a page load. This is how you do cart drawers, facet filtering,
variant switching, and pagination without a framework.

```
/?sections=cart-drawer,cart-icon-bubble          -> JSON, keys are section ids, max 5
/?section_id=cart-drawer                          -> raw HTML, no JSON wrapper
/collections/all?q=shoes&sections=main-collection -> renders in that page's context
```

Facts:
- Max **5** sections per `sections` request.
- You **cannot** pass section setting values through it. It uses the settings stored in the
  template, or defaults if the section is not in a template.
- A failed section comes back as `null` with an HTTP 200. Check for null.
- `section_id` returns 404 for an unknown id.
- Build URLs from `window.Shopify.routes.root` so multi-locale stores work.

## Cart AJAX API with bundled sections

`add.js`, `change.js`, `update.js`, and `clear.js` accept a `sections` param, so one round trip
both mutates the cart and returns the re-rendered HTML. No second fetch.

```js
async function addToCart(formData, sectionIds) {
  const body = {
    ...formData,
    sections: sectionIds.join(','),
    sections_url: window.location.pathname,
  };
  const res = await fetch(`${window.Shopify.routes.root}cart/add.js`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.description || data.message);
  for (const [id, html] of Object.entries(data.sections ?? {})) {
    if (!html) continue;                                  // null means that section failed
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const incoming = parsed.querySelector(`#shopify-section-${id}`) ?? parsed.body.firstElementChild;
    document.getElementById(`shopify-section-${id}`)?.replaceWith(incoming);
  }
  return data;
}
```

`sections_url` must start with `/`. Without it, Shopify infers context from the `Referer` header,
which is usually right but not reliable from a drawer.

Endpoints: `POST cart/add.js`, `GET cart.js`, `POST cart/update.js`, `POST cart/change.js`,
`POST cart/clear.js`, `POST cart/prepare_shipping_rates.json`, `GET cart/async_shipping_rates.json`.

## Liquid render cost

- Hoist work out of loops. Sort or filter a collection before iterating, never inside.
- `{% paginate %}` everything. An unpaginated `collection.products` loop over 5000 products is a
  timeout waiting to happen.
- `{% assign %}` results you use more than once. Every filter chain re-executes.
- `shopify theme profile --url /products/x` gives you the actual Liquid flame graph.
- Theme Inspector for Chrome does the same live against a dev server.

## Measuring

- Dev store with representative data, tested on a `shopifypreview.com` URL.
- Web Performance Dashboard in admin for real user monitoring and Core Web Vitals.
- `PerformanceMetrics` and `PerformanceEvents` in GraphQL if you want the RUM data in a script.
- Shopify's Lighthouse CI GitHub action to fail the build on regressions.
