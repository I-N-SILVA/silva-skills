---
name: silva-demo
description: Turns a product or feature into a polished MP4 demo by authoring it as HTML and rendering deterministically with hyperframes (headless Chrome + FFmpeg). Use when the user says "make a demo video", "product demo", "feature walkthrough", "record this", "show this off", "demo for PLYAZ / the agency / Perfect Run", or wants a shareable video of something already built in HTML. Adapted from heygen/hyperframes, reskinned with the silva-skills house rules. Pairs with studio-ui (the components), the demo-* skills, and silva-ship.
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
