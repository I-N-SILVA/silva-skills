# Accessibility

Lighthouse accessibility must average **90** across home, collection and product, on desktop and
mobile, to reach the Theme Store. It is a harder gate than the performance floor of 60, and it is
the one that quietly fails a submission.

Treat the number as the floor rather than the target. Shopify's requirements are estimated to
cover only 16 to 22% of WCAG success criteria, so a theme can pass this list and still be
difficult to use.

## The numbers

| Thing | Requirement |
|---|---|
| Body text contrast | **4.5:1** |
| Large text (18.66px bold, or 24px) and non-text (icons, borders, focus rings) | **3:1** |
| Touch target | **24 x 24 CSS px** minimum, 44px is the comfortable number |
| Headings | `h1` to `h6` must be visually distinct from each other |

Contrast applies **per state**, which is where themes fail. A button that passes at rest and drops
to 3:1 on hover has failed. So has a disabled control at `opacity: 0.45` if the label still needs
reading, and a placeholder in a muted grey.

## The mechanical rules

- Every image has an `alt`. Merchant-authored alt text needs `| escape`, and the fallback for a
  decorative image is `alt=""`, never a filename.
- Every input has a unique `id` and a `<label for>` that matches it. `aria-label` is the fallback,
  not the default.
- Every page is fully keyboard operable, **including dropdown navigation**. This is the specific
  one Shopify calls out, and hover-only menus fail it.
- Visible focus state everywhere. Never `outline: none` without a replacement.
- Valid HTML. Nested interactive elements and stray `</div>` both cost points.
- One `h1` per page, and no skipped levels. Merchants reorder sections, so make the heading level
  a setting rather than hardcoding `h2` and hoping.

## The theme-specific traps

**Colour schemes multiply the problem.** Every scheme is a new set of contrast pairs, and a scheme
the merchant invents is one nobody tested. Ship schemes that pass, and expose foreground colours
alongside every background so a merchant *can* fix a pair they break.

**A hidden input is still a submitted input.** `display: none` does not remove a field from a form.
If you hide a control from sighted users, decide whether the accessibility tree should still see
it, and use `hidden` or `visually-hidden` deliberately.

**Live regions for anything asynchronous.** Adding to cart, applying a filter, and swapping a
variant all change the page with no navigation. Without an `aria-live` region a screen reader
user gets silence. One polite region in `theme.liquid`, written to on every async success, covers
almost all of it.

**`<dialog>` gives you focus trapping free**, which is a good reason to prefer it over a div with
`role="dialog"`. It does not give you a sensible return focus target if the trigger got replaced
by a section re-render, so check that path.

**Icon-only buttons need a name.** A `visually-hidden` span inside the button, or `aria-label` on
it. An `aria-hidden` SVG with nothing else is a button that announces as "button".

**Skip link first.** First focusable element in the body, visible on focus.

## Checking it

```bash
# Per page, in CI or locally. Accessibility is the category to gate on.
npx lighthouse http://127.0.0.1:9292/products/x --only-categories=accessibility

# Shopify's own action, for regressions on every PR
# https://github.com/Shopify/lighthouse-ci-action
```

Lighthouse catches roughly a third of what matters. The rest is: tab through the whole page
without a mouse, then turn the screen off and use it. If you cannot buy something that way,
the score is not the truth.
