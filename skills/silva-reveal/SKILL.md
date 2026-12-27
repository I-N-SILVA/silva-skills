---
name: silva-reveal
description: >-
  Turn a product, a URL or an idea that is not built yet into a beautifully animated reveal: one HTML
  file that renders to MP4 (16:9 and 9:16, poster, share copy) and also opens as a live keyboard-driven
  keynote. A gated workflow (brief, story, build, look, render) with an automated look gate that
  refuses slop before a frame renders: em dashes, banned hype phrases, unreadable pacing, unsourced
  numbers, off-frame or overlapping text, weak contrast, vertical safe zones. Brand profiles for
  iamnsilva and PLYAZ. Use when the user says "launch video", "reveal video", "product reveal",
  "present this idea", "pitch video", "make a keynote of this", "show off this product", "demo for
  LinkedIn", "investor teaser", "brag about this", or wants something presented that must not look AI
  made. Our professional take on latent-spaces/brag. NOT for recording a live app with real taps and
  zooms (that is silva-demo, whose footage can go inside a reveal), NOT for a looping website hero
  (silva-motion).
---

# silva-reveal

**Read `CONVENTIONS.md` in this folder first.** A reveal is one HTML file. Seek it to any time and you get
the same pixels, so the renderer films it frame by frame and the browser plays it as a keynote. One
source, two outputs, no drift between the video and the deck.

Kit (zero install: system Chrome, `puppeteer-core` from the project or `~`, ffmpeg):

| File | Job |
|---|---|
| `kit/new.mjs <dir> --brand iamnsilva\|plyaz\|x.css` | scaffold a self-contained project (template, BRIEF, STORY, kit copy, brand fonts) |
| `kit/check.mjs reveal.html --format all` | the look gate: report + contact sheet, exit 1 on any error |
| `kit/render.mjs reveal.html --format all --poster 1.8 [--audio bed.mp3]` | MP4 per format, poster baked into frame 0 |
| `kit/runtime.js` | the timeline: scenes, 10 moves, camera, pointer, present mode |
| `kit/slop.json` | banned phrases and marks. Every time Ian calls something slop, the lesson goes here |
| `examples/launch/` | runtime test film (type-only, NOT a model to copy: Ian called this style slop) |

## The workflow. Five gates, each writes a file. Do not skip one.

**0. Brief** (`BRIEF.md`). Mode: `product` (it exists), `url` (a site), `idea` (not built). Audience, the one
change in their life, proof on hand, brand, formats, CTA. Ask Ian only what the request and the vault
cannot answer. Product facts come from the repo, the live site, or MIND, never from your imagination.

**1. Story** (`STORY.md`). Logline, beat table with the exact on-screen words, claims ledger, share copy.
Shape: hook (tension, no product name) → the product in use, full frame → payoff → name + CTA. 15 to 30s
for a film. Read the beats aloud against a stopwatch before building anything. Ian rejected explainer
cuts on 18 Nov 2026: no stack, no diagrams, no code, no feature lists. One person, one moment, the change.

**2. Build** (`reveal.html`). Real product first, always: real footage (`<video data-from data-rate>`, see
Markup) or real screenshots, filling the frame. On 16 Dec 2026 Ian rejected a reveal made of headlines and
grey placeholder boxes as "ai slop so bad": a reveal with no real product on screen is not a demo. If no
footage exists, film it first (silva-demo `capture.mjs` for web apps, a screen recording for native apps).
For `idea` mode, rebuild the UI as real HTML, inside the frame, with `<span class="r-concept">Concept</span>`
on it. Honesty is part of the look. Layout only in the file, every colour and font from the brand.

**3. Look.** `node kit/check.mjs reveal.html --format all`, then open the contact sheet and judge it like
a designer: peak frame and in-flight frame per scene. The script catches the rules. Taste is your job:
fix anything that looks templated, cramped, empty or small, and re-run. Zero errors is the bar to pass,
not the bar to ship.

**4. Render.** `node kit/render.mjs reveal.html --format all --poster <a strong settled second> --audio bed.wav`.
Then pull frames from the MP4 at the END of every camera move and mid-move, and look at them: the gate
cannot see a camera that crops the product (it passed two such moves on 17 Dec). Loudness about -14 LUFS. Deliver: MP4s, posters, share copy
from STORY.md, and the path to `reveal.html` for presenting. Publishing or deploying it anywhere is
outbound, so it goes through Ian.

## Markup (everything else is plain HTML and CSS)

```html
<main class="stage" data-formats="landscape,vertical">
  <section class="scene" data-dur="4" data-label="use" data-enter="dip|cut" data-exit="dip|cut">
    <h2 class="r-title" data-move="rise" data-in="0.2">One line.</h2>
    <ul data-stagger="0.08" data-move="rise" data-in="0.6">...</ul>
    <span data-move="count" data-to="1200" data-prefix="£" data-source="Stripe, Nov 2026"></span>
    <div class="r-screen"><div class="cam" data-cam="0:0,0,1; 1.6:-300,-120,1.5"><img src="shots/a.png"></div>
      <i class="cursor" data-path="0.6:900,700; 1.4:1210,412,click"></i></div>
  </section>
</main>
<script src="reveal-kit/runtime.js"></script>
```

- **Real footage:** `<video src="footage/a.mp4" data-from="2.1" data-rate="0.5">` inside a `.cam`. Its time
  is derived from the timeline, so renders are frame-exact. Encode all-intra first for fast exact seeks:
  `ffmpeg -i in.mp4 -g 1 -crf 14 -an footage/a.mp4`. Camera keyframes are in footage pixels:
  to centre point (cx,cy) at scale s in a W x H view, x = W/2 - cx*s, y = H/2 - cy*s, clamped so no edge shows.
- **Formats:** landscape 1920x1080, vertical 1080x1920, square 1080x1080, portrait 1080x1350 (the LinkedIn
  and Instagram feed cut). Declare them on the stage with `data-formats`.
- Scenes play end to end (or set `data-at`). Times inside a scene are relative to its start.
- **Moves:** `fade rise drop mask slide-l slide-r scale blur type count draw`. `mask` is the headline move,
  `type` the terminal move, `count` for numbers, `draw` for SVG strokes. `data-out` exits early,
  `data-move-out` changes the exit move, `data-ease="out|in|io|linear"`.
- **Easing is a system, not a choice per element:** out `cubic-bezier(.16,1,.3,1)` 0.7s for entrances, in
  0.35s for exits, io for camera and pointer. Do not invent durations to "add energy".
- `data-source` on anything with a number. `data-decor` on texture not meant to be read.
  `data-quoted` on text that shows a banned example on purpose (a before/after).
- Present mode: open the file. Space plays/pauses, arrows jump scenes, R restarts, F fullscreen,
  click the progress bar to scrub. `?t=12` starts at 12s. `?format=vertical` previews the vertical cut.

## Craft rules (the ones the script cannot check)

1. **The product owns the frame.** Headline one line on top, the real UI below at full width. A small
   screen next to a text column is the most common slop layout. It is in `slop.json` for that reason.
2. **One idea per scene.** If a scene needs two headlines, it is two scenes.
3. **Motion has a job.** Entrances only reveal reading order. No floating, no idle wobble, no parallax for
   its own sake, no blobs, no particles, no gradient mesh. Camera moves follow the action (a pointer, a
   change), never drift.
4. **Type does the heavy lifting.** Display face big, set tight, at most two weights. Italic accent for the
   turn of the sentence, not for decoration.
5. **Copy is spoken English.** Short, concrete, the audience's words. No "unlock", "seamless",
   "revolutionise", "AI-powered". No em dashes, ever.
6. **Numbers are claims.** Real and sourced, or illustrative and marked, or gone.
7. **Every frame is postable.** If a paused frame looks broken mid-move, the move is wrong.

## Brands

`kit/brands/iamnsilva.css` (ink, cream, signal red, Newsreader, Geist, red corner ticks) and
`kit/brands/plyaz.css` (obsidian, paper, flame gradient via `.r-flame`, General Sans, Playfair italic,
square corners). A client brand is a copy of either with its tokens replaced, after reading the client's
live site (feedback rule: brand first, never a generic template). General Sans is under a
non-redistributable EULA, so `new.mjs` copies it from the installed plyaz-design skill and it is never
committed.

## Pairs with

- **silva-demo:** films a live app with real taps. Put that footage inside a reveal's `.r-screen`.
- **plyaz-design / silva-frontendmaster:** where the brand tokens come from.
- **silva-post / content-studio:** where the MP4 and share copy go next (gated).
