---
name: silva-demo
description: >-
  Turn a product or feature into a polished MP4 demo by authoring it as HTML and rendering
  deterministically with headless Chrome plus FFmpeg. Same input always gives the same frames. Use
  when the user says "make a demo video", "product demo", "feature walkthrough", "record this",
  "show this off", "demo for PLYAZ", "make a video of this feature", or wants a shareable video of
  something already built in HTML. Pairs with studio-ui for the components and silva-ship for what
  happens after. NOT for turning existing screenshots into a GIF: that is demo-screenshots-to-gif.
  NOT for animating a single still image into an ambient loop: that is silva-motion.
---

# silva-demo

**Read `CONVENTIONS.md` in this folder first.** You already author everything as HTML (studio-ui, the
Silva App Starter, the Express HTML export). hyperframes turns that exact HTML into MP4: same input,
same frames, same output. So a demo is not a new design job, it is a render of what you already built.

## When to reach for this vs the demo-* skills
- **silva-demo (hyperframes):** deterministic, reproducible MP4 from HTML/CSS/GSAP/Lottie/Three.js. Best for
  polished product demos, feature walkthroughs, animated data viz, social cuts. CI-friendly.
- **demo-living / demo-feature-video / demo-screenshots-to-gif:** quick captures of a running app. Reach for
  these when you want a fast GIF of the real thing, not a composed video.
Pick the renderer that matches the ask. Do not build a hyperframes composition when a 10-second GIF wins.

## Setup (once)
hyperframes is a TS/JS CLI + engine (Puppeteer-driven Chrome + FFmpeg, Apache 2.0). Install per its repo
(`heygen-com/hyperframes`), confirm FFmpeg is present. Local render or AWS Lambda for distributed.

## The story method (default, since Ian rejected explainer cuts on 18 Nov 2026)
A demo shows a person using the product in one real moment. It never shows the stack, diagrams or
code. Shape: the pain (one line) -> the product used to fix it (real footage, full frame) -> the payoff
-> one CTA. Captions tell the story ("Sofia can't eat gluten.") instead of naming features.

Kit in `kit/` (copy into the content folder, edit the CLIPS and STORIES objects):
1. `capture.mjs`: films a live web app in system Chrome through a CDP screencast at 3x phone resolution,
   with visible tap rings. It logs every tap with its timestamp and footage coordinates to
   `footage/<clip>.json`. Steps that start with `_` are setup and run before recording starts.
   `safe: true` blocks every non-GET request and serves listed endpoints from `fixtures/`. Use it for
   any app with real side effects or private data (Mission Control approvals push to Buffer).
2. `story.mjs` (v2 production layer): one HyperFrames project per story and size (v 1080x1920,
   sq 1080x1080, yt 1920x1080). The footage sits on a studio canvas: a rounded, shadowed screen over
   drifting brand-light blobs, a vignette and film grain. Phone footage gets a phone-shaped screen on
   16:9. The camera eases (expo) onto each keyframe and holds, with motion blur scaled to the travel
   and a press-in on taps. Gaps over 2.5s become a slow drift. Captions land word by word: Inter 600
   for normal words, Newsreader italic at about 1.5x for the `<em>` emphasis. The first beat is fully
   on screen at frame 0, for the thumbnail.
   Music: a loudness-normalised bed (-16 LUFS) that fades in and out. Source it from ElevenLabs Music
   through the Higgsfield CLI (about 3 credits per 22s, instrumental), or from the HeyGen catalog
   after `npx hyperframes auth login`.
3. `sfx.mjs`: synthesised tap, click, whoosh and chime. Seeded, license-free, byte-identical.
   Platform music gets added on top in-app.

Paths: `story.mjs` reads brand fonts from `../v2/fonts` and the mark from `../v2/assets/aa-mark.png`
(the iamnsilva kit, also in `silva-carousel/kit/brand-iamnsilva`). Repoint `FONTS` for another brand,
and never mix brands from the matrix in one video.

Workflow: probe the app (screenshots of each step) -> find the emotional flow already in the product
-> capture -> contact-sheet the footage -> write the story and camera -> `hyperframes check` -> snapshot at
every beat and fix what you see -> render with `-q delivery`.

## Build a demo
1. **Pull the look from studio-ui.** Reuse the real components and tokens. The demo should look like the
   product because it is the product. No bespoke one-off styling unless the demo needs a camera-only flourish.
2. **Compose as HTML.** One HTML file with hyperframes data attributes for timing and tracks. Use the
   frame.md design system (camera composition, not web layout). Add overlays/captions/transitions from the
   component catalog.
3. **Preview in-browser.** Iterate live before rendering. Cheap loop, use it.
4. **Render to MP4.** CLI renders frames through headless Chrome, encodes with FFmpeg. Deterministic, so the
   same composition re-renders identically (good for CI and for re-cutting later).
5. **House style.** Brand-correct per the matrix (PLYAZ / Ian Silva / IAMNSILVA / BhuJoy stay separate, never
   mixed). PT-BR captions when the audience is Brazilian. No em dashes in any on-screen copy.

## Done
The MP4 path, its dimensions/length, and where it is destined (LinkedIn, the PLYAZ room, a landing page).
Outbound posting goes through the approval gate, never auto-posted. Hand to silva-ship if the demo ships
as part of a release.

## Gotchas

00. **Animate transforms only.** letter-spacing and other layout properties snap to whole pixels
   and stutter under seek-by-frame capture (`gsap_non_transform_motion`).
0. **Privacy before pixels.** Never screen-capture the live desktop: it showed private WhatsApp and
   LINE messages. Film in a separate headless browser. Swap real third parties (leads, emails, client
   names) for fixtures, and check every recording for account emails before using it.

1. **Deterministic means no wall clock and no randomness.** `Date.now()`, `Math.random()` and
   anything driven by real elapsed time make the render differ every pass, which throws away the
   entire reason to use a frame renderer. Seed everything, drive animation off the frame number.
2. **Web fonts must be loaded before frame zero.** Headless Chrome will happily render frame 1 in
   a fallback face and frame 30 in the real one. Await `document.fonts.ready`, or embed the font
   as a data URI.
3. **A composition that looks right in the preview can still tear on render.** Preview runs at
   your monitor's refresh rate; the renderer steps frames. Anything relying on transition timing
   rather than explicit keyframes drifts.
4. **Recording at the wrong pixel ratio is the most common re-render.** Decide the output
   dimensions before you compose, not after. 1920x1080 for landscape, 1080x1920 for vertical
   cuts, and they are different compositions, not the same one cropped.
5. **FFmpeg missing is the usual first failure**, and the error is opaque. `ffmpeg -version`
   before you blame the composition.
6. **Long renders are cheap to restart and expensive to babysit.** Render a 3-second slice first
   to check the look, then commit to the full pass.

## The ladder

1. `demo-screenshots-to-gif` when a GIF of the real thing will do. Fastest path, no composition.
2. `demo-feature-video` / `demo-living` for a quick capture of a running app.
3. hyperframes (this skill) when the demo needs composition, captions, transitions, or must be
   re-renderable in CI.
4. `silva-motion` when the asset is an ambient loop for a website hero rather than a walkthrough.
   Different job, different tool.
5. A real edit in a real NLE when the piece is a launch film. Do not fight a frame renderer for
   something that wants a timeline.

## Done looks like

- The MP4 path, its dimensions and length, stated.
- Where it is destined (LinkedIn, the PLYAZ room, a landing page).
- Re-rendering the same composition produces an identical file. If it does not, something
  non-deterministic is still in there.
- Brand-correct per the matrix, no worlds mixed, no em dashes on screen.
- Posting is outbound and goes through the approval gate. Never auto-posted.
