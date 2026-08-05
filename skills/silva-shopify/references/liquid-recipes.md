# Liquid recipes

Patterns that are easy to get subtly wrong. Copy these.

## Variant picker that works with JS off

The non-negotiable part: it is a real `<form>` posting to `/cart/add`, and every option combination
is reachable by URL (`?variant=123`). JS upgrades it, JS is not required.

```liquid
{%- liquid
  assign current_variant = product.selected_or_first_available_variant
-%}

{%- form 'product', product, id: form_id, novalidate: 'novalidate' -%}
  <input type="hidden" name="id" value="{{ current_variant.id }}">

  {%- unless product.has_only_default_variant -%}
    <variant-picker data-url="{{ product.url }}" data-section="{{ section.id }}">
      {%- for option in product.options_with_values -%}
        <fieldset class="variant-option">
          <legend class="variant-option__label">
            {{ option.name }}: <span data-selected-value>{{ option.selected_value }}</span>
          </legend>
          {%- for value in option.values -%}
            {%- liquid
              assign input_id = section.id | append: '-' | append: option.position | append: '-' | append: forloop.index
              assign is_available = value.available
            -%}
            <input
              type="radio"
              id="{{ input_id }}"
              name="{{ option.name | escape }}"
              value="{{ value | escape }}"
              form="{{ form_id }}"
              {% if value.selected %}checked{% endif %}
              {% unless is_available %}disabled{% endunless %}
            >
            <label for="{{ input_id }}" class="variant-option__value">{{ value }}</label>
          {%- endfor -%}
        </fieldset>
      {%- endfor -%}

      <noscript>
        <button type="submit" class="button button--secondary" formnovalidate>
          {{ 'products.product.update_options' | t }}
        </button>
      </noscript>
    </variant-picker>
  {%- endunless -%}

  <button
    type="submit"
    name="add"
    class="button button--primary"
    {% if current_variant.available == false %}disabled{% endif %}
  >
    {%- if current_variant.available -%}
      {{ 'products.product.add_to_cart' | t }}
    {%- else -%}
      {{ 'products.product.sold_out' | t }}
    {%- endif -%}
  </button>

  {{ form | payment_button }}
{%- endform -%}
```

`option.values` in the current Liquid API gives you value **objects** with `.available` and
`.selected`, not bare strings. Older themes treat them as strings, which is why their pickers
cannot grey out unavailable combinations.

The JS side re-renders through the Section Rendering API rather than swapping text nodes, so price,
availability, SKU, and media all stay consistent:

```js
const url = `${this.dataset.url}?variant=${variantId}&section_id=${this.dataset.section}`;
const html = await (await fetch(url)).text();
// then replace the pieces you care about from the parsed document
```

## Cart line item form (works with JS off)

```liquid
<form action="{{ routes.cart_url }}" method="post" novalidate>
  {%- for item in cart.items -%}
    <input type="hidden" name="updates[]" value="{{ item.quantity }}" data-index="{{ forloop.index }}">
    ...
    <a href="{{ item.url_to_remove }}">{{ 'cart.general.remove' | t }}</a>
  {%- endfor -%}
  <button type="submit" name="update">{{ 'cart.general.update' | t }}</button>
  <button type="submit" name="checkout">{{ 'cart.general.checkout' | t }}</button>
</form>
```

`item.url_to_remove` and `item.url_to_change` are free, correct, and JS-less. Use them.
Line item properties: `item.properties`, keys starting with `_` are hidden from the customer.
Selling plans: `item.selling_plan_allocation`. Bundles: `item.line_level_discount_allocations`.

## Faceted filtering

```liquid
{%- paginate collection.products by section.settings.per_page -%}
  <form id="facets" data-section="{{ section.id }}">
    {%- if collection.current_type or collection.current_vendor -%}
      <input type="hidden" name="q" value="{{ collection.current_type | default: collection.current_vendor }}">
    {%- endif -%}
    {%- if collection.sort_by != blank -%}
      <input type="hidden" name="sort_by" value="{{ collection.sort_by }}">
    {%- endif -%}

    {%- for filter in collection.filters -%}
      <fieldset>
        <legend>{{ filter.label | escape }}</legend>
        {%- case filter.type -%}
          {%- when 'boolean', 'list' -%}
            {%- for value in filter.values -%}
              <input
                type="checkbox"
                name="{{ value.param_name }}"
                value="{{ value.value }}"
                id="filter-{{ filter.label | handle }}-{{ forloop.index }}"
                {% if value.active %}checked{% endif %}
                {% if value.count == 0 and value.active == false %}disabled{% endif %}
              >
              <label for="filter-{{ filter.label | handle }}-{{ forloop.index }}">
                {{ value.label }} ({{ value.count }})
              </label>
            {%- endfor -%}
          {%- when 'price_range' -%}
            <input type="number" name="{{ filter.min_value.param_name }}"
                   value="{{ filter.min_value.value }}" min="0"
                   max="{{ filter.range_max | divided_by: 100 | ceil }}">
            <input type="number" name="{{ filter.max_value.param_name }}"
                   value="{{ filter.max_value.value }}" min="0"
                   max="{{ filter.range_max | divided_by: 100 | ceil }}">
        {%- endcase -%}
      </fieldset>
    {%- endfor -%}

    <noscript><button type="submit">{{ 'products.facets.apply' | t }}</button></noscript>
  </form>

  {%- for product in collection.products -%}
    {% render 'product-card', product: product, index: forloop.index0 %}
  {%- endfor -%}

  {%- render 'pagination', paginate: paginate -%}
{%- endpaginate -%}
```

The form GETs to the current URL, which is why it works without JS. The JS layer intercepts
submit, pushes state with `history.pushState`, and swaps the section via the Section Rendering API.
Never hand-build filter param names, always use `value.param_name`.

## Predictive search

```liquid
<form action="{{ routes.search_url }}" method="get" role="search">
  <input type="search" name="q" value="{{ search.terms | escape }}"
         placeholder="{{ 'general.search.placeholder' | t }}">
  <input type="hidden" name="options[prefix]" value="last">
  <button type="submit">{{ 'general.search.submit' | t }}</button>
</form>
```

The JS endpoint:
`/search/suggest?q=TERM&resources[type]=product,collection,article,query&resources[limit]=6&section_id=predictive-search`

Returns your rendered section HTML. Debounce at 300ms, abort the previous request, and give the
results container `aria-live="polite"` plus proper `role="combobox"` wiring on the input.

## Money, never raw

```liquid
{{ product.price | money }}                     {%- comment -%} 12.00 GBP -> £12.00 {%- endcomment -%}
{{ product.price | money_with_currency }}        {%- comment -%} £12.00 GBP {%- endcomment -%}
{{ product.price | money_without_trailing_zeros }}
```

Prices are integers in cents. `product.price | divided_by: 100` is a bug, it ignores the
merchant's currency format and 3-decimal currencies. Compare-at:

```liquid
{%- if product.compare_at_price > product.price -%}
  <s>{{ product.compare_at_price | money }}</s>
  <span class="badge">
    {{ product.compare_at_price | minus: product.price | times: 100.0
       | divided_by: product.compare_at_price | round }}% off
  </span>
{%- endif -%}
```

Unit price for regulated goods:

```liquid
{%- if current_variant.unit_price_measurement -%}
  {{ current_variant.unit_price | money }}/{{ current_variant.unit_price_measurement.reference_value }}{{ current_variant.unit_price_measurement.reference_unit }}
{%- endif -%}
```

## Metafields and metaobjects

```liquid
{%- assign care = product.metafields.custom.care_instructions -%}
{%- if care != blank -%}
  {%- case care.type -%}
    {%- when 'rich_text_field' -%}   {{ care | metafield_tag }}
    {%- when 'single_line_text_field' -%} <p>{{ care.value | escape }}</p>
    {%- when 'list.single_line_text_field' -%}
      <ul>{%- for v in care.value -%}<li>{{ v | escape }}</li>{%- endfor -%}</ul>
  {%- endcase -%}
{%- endif -%}
```

`metafield_tag` renders the correct markup per type and is the safe default. For a metaobject
reference, `.value` gives you the entry and you read its fields:

```liquid
{%- assign brand = product.metafields.custom.brand.value -%}
{{ brand.name.value }}
{{ brand.logo.value | image_url: width: 200 | image_tag }}
```

Expose a metafield to a section with the `metaobject` setting type, or let merchants bind through
"dynamic sources" in the editor, which works automatically on any text, image, or url setting.

## Pagination snippet

```liquid
{% doc %}
  @param {object} paginate - The paginate object from a {% paginate %} block
{% enddoc %}
{%- if paginate.pages > 1 -%}
  <nav class="pagination" role="navigation" aria-label="{{ 'general.pagination.label' | t }}">
    {%- if paginate.previous -%}
      <a href="{{ paginate.previous.url }}" rel="prev">{{ 'general.pagination.previous' | t }}</a>
    {%- endif -%}
    {%- for part in paginate.parts -%}
      {%- if part.is_link -%}
        <a href="{{ part.url }}">{{ part.title }}</a>
      {%- else -%}
        <span aria-current="page">{{ part.title }}</span>
      {%- endif -%}
    {%- endfor -%}
    {%- if paginate.next -%}
      <a href="{{ paginate.next.url }}" rel="next">{{ 'general.pagination.next' | t }}</a>
    {%- endif -%}
  </nav>
{%- endif -%}
```

## Accessibility essentials

- Skip link as the first focusable element, targeting `#MainContent`.
- One `<h1>` per page. Let merchants pick heading levels via a `tag` setting, do not hardcode.
- Every interactive control is a `<button>` or `<a>`. A clickable `<div>` fails review.
- Focus visible. Never `outline: none` without a replacement.
- Drawers and modals: native `<dialog>` with `showModal()` gives you focus trap and Escape free.
- `aria-live="polite"` on cart count and search results, so screen readers hear updates.
- Colour contrast 4.5:1 for text. If merchants pick the colours, warn them in the setting label.
- `prefers-reduced-motion` guard on every transition and autoplaying slider.
