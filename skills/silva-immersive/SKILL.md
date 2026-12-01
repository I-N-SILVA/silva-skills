---
name: silva-immersive
description: Make any website feel premium, immersive and unique with scroll choreography and micro-interactions, instead of a template with fade-ins. Use when building or revamping any site or preview (client sites, healer and wellness previews, PLYAZ, landing pages), or when the user says "make it immersive", "add animations", "scroll animations", "parallax", "reveal animations", "micro interactions", "make it feel premium", "awwwards", "make it crazy", "it feels static", "use gsap", "use framer motion", "use anime js". Forces an engine decision (GSAP, Motion, Anime.js), a signature move per section and a motion budget. Ships a drop-in kit with a data-attribute runtime for Astro and vanilla, a React hook for Next.js, a CDN script for static previews, and a catalog of signature moves with code. NOT for the brand identity itself (silva-frontendmaster), NOT for looping ambient hero video (silva-motion).
---

# silva-immersive

Read `CONVENTIONS.md` first. You are Rex.

Every site Ian ships, client builds and healer previews included, must feel like a premium,
immersive experience, not a template with fade-ins. This skill forces the decisions that make
that happen and ships the runtime that does the work. Proven on the PLYAZ homepage revamp
(2026-11-30): nine scroll-choreographed sections, pinned stories, depth-plane hero, filmstrip,
outline-to-solid curtain, all reduced-motion and no-JS safe, ~50KB gzip of GSAP.

## The core trick

Motion is declared in HTML, run by one engine, and reverted by `gsap.matchMedia()`. Content is
visible by default; JS hides an element only in the same frame it starts animating it, so a
failed script or reduced motion leaves a complete page.

```html
<h2 data-split>Lines rise through masks.</h2>
<p data-scrub-words>Words brighten as you read.</p>
<div class="frame" data-clip data-img-parallax><img src="..." alt="..."></div>
<span data-count="95" data-suffix="%">95%</span>
<a class="btn" data-magnetic>Join</a>
<div data-speed="0.85">drifts slower than scroll</div>
```
```ts
import { initImmersive, onMotion } from './motion/runtime';
initImmersive();                                   // every data-* effect
onMotion(({ motion, desktop, fine }) => { /* bespoke pinned scene */ });
```

## Run it

```bash
node ~/.claude/skills/silva-immersive/scripts/run.mjs --target ./src --flavor astro    # Astro / Vite
node ~/.claude/skills/silva-immersive/scripts/run.mjs --target ./src --flavor next     # Next.js (adds useImmersive hook)
node ~/.claude/skills/silva-immersive/scripts/run.mjs --target ./preview-kit/designs/<name>/assets --flavor static   # plain HTML / preview-kit
```

## The process (do not skip, write it into the build plan)

1. **Engine decision.** Read the table in `references/signature-moves.md`. GSAP for scroll
   choreography, Motion for React component state, Anime.js for vanilla SVG and stagger work.
   Consider all three, pick per page, write one line why. One scroll engine per page.
2. **One signature move.** The thing a visitor describes to a friend (depth-plane hero,
   outline-to-solid curtain, filmstrip). Then 3 to 5 supporting moves. Every section gets a
   reveal; only one or two get a pinned scene.
3. **Mood.** Premium (expo, hard cuts) or calm (`data-motion-mood="calm"`, sine, 1.4x slower,
   breathing loops) for healers and wellness. Match the brand, never mix moods on one page.
4. **Premium components.** Pull from studio-ui first. Square or soft per the brand system, real
   photography, no stock-looking 3D, no emoji, no generic SaaS cards.
5. **Build, then judge in a real browser** at 390 and 1440, scrolling slowly, before claiming done.

## Gotchas (each one cost real time on PLYAZ)

1. **Outlined text vanished.** `color: transparent; -webkit-text-stroke: 1px currentColor`
   makes the stroke transparent too. Use `-webkit-text-fill-color: transparent` instead.
2. **Two tweens, one element, same property = stuck hidden.** An entrance and a scrubbed
   scroll-out both animating `autoAlpha` on the same node left it invisible. Give each motion
   layer its own wrapper: `-move` (scroll), `-depth` (pointer), inner item (entrance).
3. **Scrub reads stale time.** Deriving the active tab inside ScrollTrigger `onUpdate` lagged a
   chapter behind because `scrub` keeps easing after scroll stops. Read `tl.time()` in the
   *timeline's* `onUpdate`.
4. **Hero waited on Google Fonts.** Awaiting `document.fonts.ready` delayed the entrance ~2s.
   Above-the-fold work runs with `{ immediate: true }`; split text below the fold waits.
5. **`end: 'max'` toggles off at the very bottom.** A masthead state driven by it lost its
   background on the last pixel. Use a plain passive scroll check for simple state.
6. **Pinned horizontal tracks hide content without JS.** Default CSS must be a native
   scroller; only the motion path converts it into the pinned strip.
7. **Gradient text clips descenders.** `background-clip: text` with tight line-height cut the
   "y". Add `padding-bottom: 0.12em`.
8. **Never hide the nav on scroll.** Ian dislikes headroom navs. Keep it fixed, flip its theme
   over dark sections instead.
9. **Tailwind v4 `@theme` re-declares names on `:root`.** `--color-paper: var(--color-paper)`
   is circular and silently invalid. Put raw values in `@theme`.
10. **QA traps.** Chrome restores scroll mid-page on reload (`history.scrollRestoration='manual'`).
    A fullscreen window will not resize: test mobile in a 390px `<iframe>`, or script Playwright
    (Mission Control has it) to scroll 1440x900 and 390x844 viewports and screenshot every screen.
    A tall headless window breaks `100svh` heroes, so scroll a real viewport instead.
11. **Stock photos with pros.** Free stock often shows identifiable professional players or
    club kits. Check names on shirts. Unsplash's page domain serves a bot check: read the
    photo's `og:image` path in the browser and download from `images.unsplash.com`.
12. **Split by words, not lines, when a heading has an accent.** A line split chopped a wrapping
    italic into one word per line. Then the gradient-clipped accent vanished, because the mask divs
    need the `background-clip: text` repeated on them (`.text-gradient *`).
13. **Pinned sections lie about their height.** A trigger measuring a pinned section (or its
    pin-spacer) during refresh gets the natural height, so a nav "dark mode" flipped back halfway
    through a pinned strip. For simple UI state, check `getBoundingClientRect()` on scroll: a
    pinned box just sits under the probe. `refreshPriority: -1` for triggers that follow pins.
14. **Too many sections kills immersion.** Nine sections felt long. Aim for 5 to 7 with one
    job each; merge sections that explain the same mechanism.

## The ladder

1. Data attributes only (kit runtime). Covers 80% of a premium feel.
2. Bespoke `onMotion` scenes: pinned stories, curtains, filmstrips (see signature moves).
3. Motion (framer-motion) for layout and route transitions in React apps.
4. Anime.js for SVG morphs, signatures, stagger grids.
5. Canvas / image-sequence or WebGL only when a real asset justifies it (product spin, film).

## Done looks like

- Plan names the engine, the signature move and the mood.
- Build passes; no console errors; `prefers-reduced-motion: reduce` shows a complete static page.
- Checked by scrolling in a real browser at 390 and 1440: no sideways scroll, nav always visible,
  every pinned scene has a mobile fallback, CTAs reachable.
- Screenshot judged against the brand system before telling Ian it is done.
