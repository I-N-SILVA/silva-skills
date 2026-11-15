# Brand-adapter renderer (v2)

The v1 `render.mjs` one level up uses a generic beige template. Ian rejected it on 15 Nov 2026 as
off-brand AI slop. This folder renders from a brand adapter instead: `brand.css` holds the tokens
read from the live site's computed styles (iamnsilva.me). Swap that file to re-skin.

Rules that came out of the review:
- Read the live site's computed styles first (h1/h2/labels/buttons). Never invent a palette.
- The screenshot is the hero. Show a full viewport that bleeds off one edge. Phones go full height. Never slice content mid-element.
- One idea per slide, under 40 words, body 30px+ at 1080 wide.
- No italic accent word in a headline.
- Blur any third-party media (album art, track names, manga covers) before it goes public.
- Review a contact sheet of every deck before you call it done.

Setup: put the brand fonts (woff2) in `fonts/` and `aa-mark.png` + `hero-portrait.webp` in `assets/`, next to these files.
`node render.mjs decks/<deck>.json` builds the carousel. `node extras.mjs` builds the banner and Services cards.
Slide kinds: cover (img, or nodes for a diagram cover), statement, screen, phones, stat, list, diagram, code, cta.
