---
name: silva-carousel
description: "Turn a product, build or lesson into a LinkedIn document carousel (1080x1350 PDF plus per-slide PNGs) using real screenshots of the live product and Chrome already on the machine. Use when the user says \"make a carousel\", \"LinkedIn carousel\", \"document post\", \"turn this build into slides\", \"screenshot my app for a post\", \"carousel for this project\", \"lead magnet carousel\", \"comment keyword post\", or \"build in public slides\". Ships a screenshot helper (desktop + phone, scroll-reveal safe) and a deck-JSON renderer with cover, shot, list, stat, flow diagram, code and keyword-CTA slides. NOT for single social images from a brand design system: that is silva-poster. NOT for writing or scheduling the caption: that is content-calendar and silva-post. NOT for short vertical video: that is hyperframes."
---

# Carousels from the real product

The answer first: **screenshot the real thing, write the copy as JSON, render.** No design tool,
no generated mockups, no credits. Same deck JSON gives the same PDF every time.

Proven on Ian's LinkedIn build-in-public system (Nov 2026): Heart Priestess, SNAQR, QLICO,
MUSKI and Satori decks in `~/Documents/MIND/05-Content/LinkedIn-BIP/decks/`.

## The loop

1. **Facts first.** Read the repo (git log, README, docs) and write down only what is true.
   Every number on a slide must trace to a commit, a doc or the live site. Unknown = leave it out
   or mark `[Ian: ...]` in the caption, never on a slide.
2. **Shoot.** List the screens in a `shots.json` and run the helper:
   ```bash
   node ~/silva-skills/skills/silva-carousel/kit/shoot.mjs shots.json --out shots
   ```
   Desktop is 1440x900 @2x, phone 390x844 @3x. It scrolls the whole page first, because
   scroll-reveal sections come out blank on a plain full-page capture.
3. **Crop and compress** with ImageMagick into `img/` (1800px wide desktop, 780px phone, JPG ~86).
   Full-page captures are 15k+ px tall and bloat the PDF.
4. **Look at every shot** before it goes on a slide (see "Clean the shots").
5. **Write the deck JSON** (schema below), then render:
   ```bash
   node ~/silva-skills/skills/silva-carousel/kit/render.mjs decks/<id>.json --out out
   ```
6. **Review every slide PNG.** Make a montage (`magick out/<id>/0*.png -resize 300x +append sheet.png`)
   and look for text colliding with images, cut-off headlines, footers covered.

**Field Notes look (Ian's pick, 17 Dec 2026, the default for his own posts).** Photo-led: his own
travel shots full bleed with a film grade and grain, Instrument Serif headlines, Instrument Sans body.
`kit/field-notes/render.mjs` exports `renderDeck(deck, { id, outDir, pdf, photo })` over the same
`slides` schema (statement slides, `label` for numbered items, `kind: "cta"` with `keyword` + `offer`,
`single: true` for a one-image card). Photos come from `FIELD_NOTES_POOL` (a folder of no-people
JPEGs named `<place>-IMG_nnnn.jpg`), least recently used first. The dark iamnsilva.me kit and
beige+maroon were both rejected: do not use them for Ian's feed.

## Deck JSON

```json
{
  "label": "BUILD LOG · PRODUCT",
  "accent": "#7A2233",
  "author": "Ian N. Silva",
  "tag": "MVPs + websites · fixed price",
  "theme": { "paper": "#F2EFE7", "ink": "#111110" },
  "slides": [
    { "kind": "cover", "kicker": "Build log · week 2", "title": "Headline with <em>accent words</em>", "sub": "One line.", "img": "../img/hero.jpg", "frame": "browser" },
    { "kind": "text",  "title": "...", "body": ["para", "para"] },
    { "kind": "shot",  "title": "...", "body": "...", "img": "../img/a.jpg", "img2": "../img/b.jpg", "frame": "browser|phone|bare" },
    { "kind": "list",  "title": "...", "items": ["...", "..."], "foot": "optional mono note" },
    { "kind": "stat",  "big": "72 → 87", "title": "...", "body": "..." },
    { "kind": "flow",  "title": "...", "dir": "down|fan", "nodes": [{ "label": "FastAPI", "sub": "one backend" }] },
    { "kind": "code",  "title": "...", "lang": "js", "code": "const x = 1", "body": "..." },
    { "kind": "cta",   "title": "...", "body": "...", "keyword": "MVP", "offer": "Comment MVP and I'll send it.", "note": "..." }
  ]
}
```
`<em>` renders in the serif italic accent. `fan` flow = first node on top, the rest as children.
Image paths resolve relative to the JSON file. The renderer refuses em dashes and missing images.

## Rules that make it work

- **5 to 10 slides.** One idea per slide. Under ~40 words per slide.
- **Cover = the result or the tension**, under ~10 words, plus the real screenshot.
- **Teach, don't brag.** Every middle slide should leave the reader with something they can use
  on their own project. "What broke" slides outperform "what I built" slides for trust.
- **Last slide = one action.** A comment keyword that maps to a real lead magnet you can DM.
  Never promise a freebie that does not exist yet.
- **Phone shots: one phone or two, never three.** Single phone renders larger automatically.

## Clean the shots (the step people skip)

- **Third-party copyrighted content does not go on a slide.** Album art, lyrics, manga or comic
  pages and covers, film stills, other brands' logos. Blur them (`magick in.jpg \( +clone -crop WxH+X+Y +repage -blur 0x20 \) -geometry +X+Y -composite out.jpg`)
  or use a diagram slide instead.
- **Nothing that promotes piracy.** If an app touches third-party content sources (readers,
  downloaders, scrapers), the carousel teaches the engineering pattern only: no screenshots of
  content, no source names, no link to the app.
- **Scan the live site for claims you cannot back up** (fake user counts, old copyright years,
  placeholder domains, wrong currency). If the post sends traffic there, fix those first.
- **Floating dev widgets** (theme switchers, debug toggles) get cropped out.
- Real client sites need the client's OK before they are posted.

## Traps

- Playwright's own browser is often not installed. The kit launches with `channel: "chrome"`,
  so the system Chrome is enough. Playwright is resolved from the cwd or `~/mission-control`.
- Google Fonts load over the network at render time. Offline renders fall back to system fonts.
- Native apps (Tauri, Electron) usually crash in a plain browser without their runtime. Use an
  existing screenshot or a screen capture of the running app, do not fight the dev server.
- LinkedIn shows documents a little smaller than native images, so keep body text at 30px+.

## Pairs with
silva-poster (single images), content-calendar (where the deck sits in the week), silva-post
(posting), hyperframes (turn the same story into a vertical video).
