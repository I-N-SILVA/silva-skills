# Signature moves

Pick ONE signature move per page that nobody forgets, then 3 to 5 supporting moves. Each move
here was built and verified on the PLYAZ revamp (2026-11-30) unless marked "pattern".

## Engine decision (do this first, write it in the plan)

| Page needs | Engine | Why |
|---|---|---|
| Pinned stories, scrubbed timelines, horizontal galleries, parallax depth | **GSAP + ScrollTrigger** | Only one that pins and scrubs properly. All plugins free since 3.13 (SplitText, DrawSVG, ScrambleText, Flip, MorphSVG) |
| React app with layout changes, tabs, modals, lists reordering, route transitions, gestures | **Motion (framer-motion)** | `layout`, `AnimatePresence`, `whileInView`, drag. Component state is its home turf |
| Vanilla page, SVG morphs, stagger grids, playful timelines, tiny bundle | **Anime.js v4** | ~17KB, great `stagger()` grid and SVG `morphTo`, `createTimeline` |

Rules: one scroll engine per page. GSAP owns scroll, Motion owns component state, Anime owns
small SVG flourishes on vanilla pages. Never animate the same node with two engines.

## 1. Depth-plane hero (GSAP)
Three planes: giant outlined word behind, cutout or photo in the middle, type in front. Each
plane gets its own wrapper per motion layer: `-move` (scroll), `-depth` (pointer), item (entrance).
```html
<div class="ghost-move"><div class="ghost-depth"><span class="outline-type" data-hero-item>In play</span></div></div>
<div class="athlete-move"><div class="athlete-depth"><img data-hero-item></div></div>
<h1 aria-label="The journey is still in play."><span class="line-mask" aria-hidden="true"><span data-hero-line data-hero-item>The journey</span></span>...</h1>
```
```js
onMotion(({ motion, desktop, fine }) => {
  gsap.set(lines, { yPercent: 110 }); document.documentElement.classList.remove('js-motion');
  gsap.timeline().to(lines, { yPercent: 0, duration: 1.15, stagger: 0.09 }, 0.15)
    .to(accent, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power3.inOut' }, 0.65);
  if (!desktop) return;
  gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6 } })
    .to(lines[0], { y: -170 }, 0).to(lines[2], { y: -70 }, 0)
    .to('.athlete-move', { yPercent: -12, scale: 1.06 }, 0).to('.ghost-move', { xPercent: -22 }, 0);
  if (fine) { const ax = gsap.quickTo('.athlete-depth', 'x', { duration: 0.9 }); /* pointermove -> ax(nx*14) */ }
}, { immediate: true });
```

## 2. Outline-to-solid curtain (GSAP), the strongest "wow" per line of code
A framed photo expands to full bleed; an outlined headline outside the frame and a solid copy
inside it share coordinates, so the frame "fills" the letters as it grows.
```js
gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top top', end: '+=120%', pin: true, scrub: 0.6 } })
  .fromTo(frame, { clipPath: 'inset(16% 22% 16% 46%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power3.inOut' }, 0)
  .fromTo(img, { scale: 1.25 }, { scale: 1, ease: 'power3.inOut' }, 0);
```
Mobile: no pin, frame static, outline copy hidden.

## 3. Pinned horizontal filmstrip (GSAP)
Default CSS is a native `overflow-x:auto` scroller (no-JS, reduced motion). Only the motion
path adds `.is-pinned` (width:max-content; overflow:visible) and scrubs `x`.
```js
const strip = gsap.to(track, { x: () => -(track.scrollWidth - innerWidth), ease: 'none',
  scrollTrigger: { trigger: sec, start: 'top top', end: () => `+=${track.scrollWidth - innerWidth}`, pin: true, scrub: 0.6, invalidateOnRefresh: true } });
// inner parallax per card:
gsap.fromTo(img, { xPercent: 7 }, { xPercent: -7, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: strip, start: 'left right', end: 'right left', scrub: true } });
```
Size cards by height on desktop: `width: min(30vw, 42svh)` or titles fall off short screens.

## 4. Word-by-word reading scrub
`<h2 data-scrub-words>` . Words go 14% to 100% opacity as the reader scrolls. Best on one big
editorial statement per page. More than one and it stops feeling special.

## 5. Shutter reveal + image inside a moving window
`<div class="frame" data-clip data-img-parallax><img></div>` . The frame opens, then the photo
drifts inside it while scrolling. Cheapest premium feel there is.

## 6. Chapter counter in the nav
Sections carry `data-chapter="03 / The journey"`; the nav shows the current one and rolls it
vertically (out -100% with power2.in, swap text, in from +100% with expo.out). Orientation and
editorial feel in one element. Nav bottom hairline doubles as scroll progress (`scaleX` scrub).

## 7. Curtain footer
`.page-body{position:relative;z-index:2;background:var(--bg)}` + `footer{position:sticky;bottom:0;z-index:1}`
only at `(min-width:1024px) and (min-height:760px)`. A giant wordmark rises with
`scrollTrigger:{ trigger:'.page-body', start:'bottom bottom', end:'max', scrub:0.6 }`.

## 8. Grid that draws itself
Fixed verticals with `mix-blend-mode: difference` (visible everywhere). Pre-state
`html.js-motion .im-grid > i { transform: scaleY(0) }`, then `fromTo scaleY 0 -> 1, stagger 0.07`.

## 9. Role columns that widen (CSS)
`.cols:hover .col{flex-grow:.82} .cols .col:hover{flex-grow:1.5}`, grayscale photo to colour on
hover, giant outlined number behind. Copy always visible: nothing hover-only.

## 10. Hairline that lights steps (GSAP)
One SVG line scrubs with `drawSVG`; in `onUpdate` toggle `.is-lit` on step tokens by progress.

## Anime.js v4 moves (pattern)
```js
import { animate, stagger, createTimeline, svg, onScroll } from 'animejs';
animate('.dot', { scale: [0, 1], delay: stagger(40, { grid: [12, 8], from: 'center' }) }); // ripple grid
animate('#blob', { d: svg.morphTo('#blob-2'), duration: 2400, loop: true, alternate: true, ease: 'inOutSine' }); // breathing shape
animate(svg.createDrawable('.signature path'), { draw: ['0 0', '0 1'], duration: 1800 }); // handwritten signature
```
Healer sites: breathing blob behind the portrait, a hand-drawn signature, ripple of dots on the
booking CTA. Slow, sine easing, no snapping.

## Motion (framer-motion) moves (pattern)
```tsx
<motion.div layout transition={{ type: 'tween', ease: [0.19, 1, 0.22, 1], duration: 0.5 }} /> // tabs/filters
<AnimatePresence mode="wait"><motion.section key={tab} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} /></AnimatePresence>
<motion.span layoutId="tab-ink" /> // shared underline between tabs
```

## Mood presets
- **Premium / sport / tech:** expo.out, 0.8s reveals, hard cuts, outlined type, pinned scenes.
- **Calm / healer / wellness:** `data-motion-mood="calm"`, sine.inOut, 1.4x durations, no pins
  longer than one screen, breathing loops (6 to 8s), soft clip reveals, warm photo grade.
- **Playful / youth:** Anime.js stagger grids, springy only on non-text decoration.
