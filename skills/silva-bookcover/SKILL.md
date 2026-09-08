---
name: silva-bookcover
description: >-
  Produce beautiful, editorial, print-ready book covers by splitting the job in two: an image
  model makes the art, and ALL typography is set in code. Use when the user says "the cover
  looks self-published", "make the covers look professional", "my covers look AI-made", "fix
  my book covers", "editorial book cover", "KDP cover", "the title is unreadable on the
  thumbnail", "make the shelf look like one publisher", or is publishing anything to Amazon
  KDP. Ships a headless-Chrome renderer with per-genre editorial templates, six OFL variable
  fonts (Cinzel is the free Trajan), accent colour sampled out of the art so type and image
  agree, and a legibility gate that judges the cover at the 160px Amazon thumbnail where the
  sale is actually decided. Zero credits per render, byte-identical output for identical input,
  and every word stays editable after the fact. NOT for generating the art itself: that is
  higgsfield-generate. NOT for social images from a web design system: that is silva-poster.
---

# silva-bookcover

## The rule that makes covers look professional

Art is generative. Typography is engineering. Never let an image model set the type.

An image model that renders your title looks fine once and then traps you: you cannot fix a
typo, cannot swap a subtitle, cannot hold one face across a series, and KDP rejects covers
with misspellings. Generate the picture, then set every word in code.

## The four failures that make a cover look self-published

Diagnosed across a real 12 book catalogue, in order of damage:

1. **The Amazon subtitle printed on the cover.** It is SEO copy, 15 to 20 words. On a cover it
   sets tiny and wraps to three lines of grey mush, unreadable at thumbnail size. Keep a
   separate `cover_subtitle` of 11 words or fewer. This one fix beats every other change.
2. **Everything centered, same margins, same letterspaced author.** Books in a niche end up
   indistinguishable from each other and from every competitor.
3. **System fonts.** Didot and Georgia read to any designer as "the macOS default".
4. **A blanket scrim over the whole image**, which flattens the art's contrast everywhere
   instead of only where the type sits.

## Workflow

1. **Write the cover copy first.** Short subtitle, a genre or series kicker, and one word to
   set in the accent colour. In `book.yaml`:
   ```yaml
   cover_subtitle: How Egypt's nine gods became the modern Council of Nine
   cover_kicker: Esoteric History
   cover_emphasis: nine          # one word, gets the accent
   cover_template: inscriptional # override when niche != the shelf
   cover_title: The Antigravity Handbook   # optional, shorter than the Amazon title
   ```
2. **Decide art-led or typographic.** Both are legitimate. Technical and business titles are
   often stronger with no image at all: a confident type-only cover reads like O'Reilly or
   A Book Apart. Spirituality, memoir and self-help usually want art.
3. **Generate art only if the book needs it.** Reserve the type zone explicitly in the prompt:
   "leave the entire upper 45 percent as calm, near-empty space so title text can sit there".
   Use higgsfield-generate. Ask for a portrait 2:3.
4. **Typeset.** `node kit/cover-editorial.js <slug>` reads `covers/art/front.png` if present.
5. **Gate it.** `node kit/cover-check.js` judges every cover at 160px and fails the build on
   unreadable type, wrong dimensions, a stale cover, or art promoted with no typography.

## What the kit gives you

- **Per-genre templates.** `inscriptional` (Cinzel caps, gold, classical), `warm` (Fraunces on
  cream, light polarity), `technical` (Archivo, tight, left-aligned), `literary` (Cormorant,
  bottom zone). Each declares which zone the type occupies, so the scrim darkens only there.
- **Point size drives the line count, not the reverse.** A title that fits on one line at 74px
  is worse than the same title on two lines at 150px, because only the second one survives the
  thumbnail. The kit enumerates balanced splits and picks the largest type that fits.
- **Accent sampled from the art.** The gold in your image becomes the gold in your type, so
  the two agree instead of colliding. On light covers the accent is deepened automatically or
  it disappears into the cream.
- **A render manifest.** The only reliable way to know a cover was typeset rather than being
  bare art copied into place: no pixel heuristic can prove the absence of a title. The
  manifest also detects a cover that went stale when `book.yaml` changed.

## Gotchas that cost real time

- **Never inline art as a base64 data URI.** A 12MB image becomes a 17MB HTML that Chrome
  renders and then never exits from. Reference `file://` paths for both art and fonts.
- **Delete the screenshot before spawning Chrome.** If you poll for the output file, a
  screenshot left by the previous run satisfies the poll instantly and you silently ship the
  OLD cover. This one is nasty because everything looks like it worked.
- **Chrome writes the file then lingers.** Wait on the file settling, not on the exit code.
  Waiting for exit costs about 45 seconds per cover. Polling costs 2.
- **Do not flag a flat band at the top as a letterbox.** An even dark margin above the first
  line of type is flat too, and text arriving is itself a hard one row step. If the renderer
  paints art with `center/cover` on a fixed canvas, a letterbox is structurally impossible, so
  only run that check on covers the engine did not make.
- **Contrast checks must be polarity aware.** Take the dominant background as the median and
  treat whichever extreme lies further from it as the ink. Assuming light type on dark ground
  reports 1:1 on every cream cover.
- **Image models cannot count around a ring.** Nine points evenly spaced on a circle comes
  back as eight, ten or twelve no matter how loudly the prompt insists, because the model
  snaps to even mirror symmetry. Nine discrete figures in a row is fine. If a count has to be
  exact, draw that element in code instead of generating it.

## Fonts

Six OFL variable faces, free for commercial use, and a cover is a raster so they are
rasterised rather than embedded. Vendor them with their OFL licence files.

`Cinzel` (classical Roman capitals, the free Trajan), `CormorantGaramond`, `Fraunces`
(soft and wonk axes), `InstrumentSerif`, `Newsreader`, `Archivo`.

Fetch: `https://raw.githubusercontent.com/google/fonts/main/ofl/<family>/<File>.ttf`

## Where the ceiling still is

This engine makes a 12 book catalogue look like one publisher at zero cost per cover, and it
is the right answer for anything that has to run unattended. It does not invent a concept.
For a genuine flagship, a human designer is still a higher ceiling. Use the engine for the
long tail and pay for the two or three books that carry the list.
