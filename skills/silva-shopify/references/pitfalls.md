# Pitfalls

The list of things that fail theme review, break a merchant's store, or make a senior reviewer
close the PR. Ordered by how often they happen.

1. **No `presets`.** The block or section exists on disk and cannot be added in the editor. If a
   merchant says "your section is not showing up", this is it, every time.

2. **Missing `{{ block.shopify_attributes }}`** on a block root, or `{{ section.shopify_attributes }}`
   where relevant. The theme editor cannot select or scroll to the element. Feels broken.

3. **Hardcoded copy.** Real text typed into HTML instead of a schema setting. Also: hardcoded
   English in `label`, instead of a `t:` key.

4. **A section declaring both local `blocks` and `@theme` blocks.** Not allowed. Pick one.

5. **Trying to pass a variable into a theme block.** Impossible. Theme blocks read
   `block.settings` and globals only. If you need arguments, it is a snippet.

6. **`{% include %}`.** Deprecated, leaks outer scope, and theme-check flags it. `{% render %}`.

7. **`range` default off-step, or missing min/max/step.** Theme fails to load with a schema error.
   `(max - min) / step` must not exceed 101.

7b. **`"tag": null` or `"enable_on"` in a *section* schema.** Both are `ValidSchema` errors.
    `tag: null` is a theme-block feature; a section's `tag` must be `article`, `aside`, `div`,
    `footer`, `header` or `section`, or be omitted. `enable_on` is not an accepted property at
    all. Use `disabled_on`, or ship the section without presets.

7c. **A filter inside a `{% render %}` argument.** `input_id: 'qty-' | append: item.index`
    is `UnsupportedFilterArguments`. Assign it first, pass the variable. It also breaks
    theme-check's caller analysis, which then reports the snippet as orphaned.

8. **`richtext` default without a block tag.** `"default": "Hello"` is invalid, needs `"<p>Hello</p>"`.

9. **`loading: 'lazy'` on the LCP image.** Directly costs you the Lighthouse score you were
   trying to protect. Hero and first-row grid images load eagerly with `fetchpriority: 'high'`.

10. **`product.price | divided_by: 100`.** Breaks currency formatting, breaks 3-decimal currencies,
    breaks every non-GBP store. Use `| money`.

11. **Unpaginated collection loops.** `{% for product in collection.products %}` without
    `{% paginate %}` caps at 50 silently, or times out on large catalogs.

12. **Filter work inside a loop.** Sorting, `map`, `where` re-run every iteration. Hoist it.

13. **Unescaped merchant data in attributes.** `alt="{{ image.alt }}"` with a quote in the alt text
    breaks the tag. `| escape`, always.

14. **CSS class shared across two component files.** Shopify's stylesheet subsetting drops CSS for
    files that did not render, so the class silently loses its styles. Keep classes file-local.

15. **Unguarded `querySelector` in `{% javascript %}`.** That JS is bundled globally and runs on
    pages where your markup is absent. Null check or early return.

16. **JS-required purchasing.** If disabling JavaScript prevents adding to cart, it is not a
    Shopify theme, it is a broken SPA. The form must post to `/cart/add` on its own.

17. **A clickable `<div>`.** Not focusable, not keyboard operable, fails WCAG and fails review.

18. **`outline: none` with no replacement focus style.** Keyboard users are now lost.

19. **Secrets in theme files.** Theme source is downloadable by anyone with the store. No API keys,
    no app secrets, no private endpoints.

20. **Editing `settings_data.json` or `*-group.json` by hand after launch.** Merchant-writable
    files. Shopify rewrites them from the editor and your changes vanish, or worse, you overwrite
    the merchant's configuration on the next push.

21. **Pushing to the live theme.** `shopify theme push` without `--unpublished` or `--theme` can
    overwrite a running storefront. Always push unpublished, preview, then publish in admin.

22. **Hand-built filter param names.** Use `value.param_name` from `collection.filters`. Guessing
    the `filter.p.m.custom.x` format is how filtering silently stops working.

23. **Assuming `option.values` are strings.** They are objects with `.available` and `.selected`.
    Treating them as strings is why old variant pickers cannot disable sold-out combinations.

24. **Forgetting `{{ content_for_header }}` or `{{ content_for_layout }}`** in `theme.liquid`.
    Breaks apps, analytics, and the entire page body respectively.

25. **No `"blocks": [{ "type": "@app" }]`** on main content sections. Apps cannot integrate, and
    the merchant blames the theme.

## Debugging

- `{{ object | json }}` inside a `<pre>` is the fastest way to see what you actually have.
- `{% liquid %}` for multi-line logic instead of stacked tags, it is readable and cheaper.
- Nil vs blank vs empty: `blank` covers empty string and nil, use `!= blank` as the default guard.
- Theme editor not updating? You probably changed a schema. Schema changes need a page reload.
- `shopify theme dev` serves at `127.0.0.1:9292` and syncs on save. Section rendering and the
  editor both work against it.
- A section returning `null` from the Section Rendering API means it errored server-side, with a
  200 status. Check for null before parsing.
