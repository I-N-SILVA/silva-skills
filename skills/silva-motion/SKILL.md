---
name: silva-motion
description: >-
  Turn a static image (artwork, brand illustration, product scene, photo) into a living, web-ready
  ambient video for a website hero or closing moment. Use when the user says "animate this for the
  site", "make the hero video from this artwork", "bring this illustration to life", "living
  background", "ambient hero video", "give the landing page some motion", or wants premium motion
  on a page without stock footage. Ships a one-command script (Higgsfield Seedance image-to-video,
  seamless ping-pong loop, web compression, poster extraction) plus the frontend integration
  pattern: masked scroll reveals instead of parallax, poster-behind fade-in, pause offscreen,
  lite-mode fallback. Carries the ambient prompt recipe that keeps AI video calm instead of
  chaotic. NOT for general image-to-video or a one-off clip: that is higgsfield-generate. This one
  is specifically a looping web asset with the ffmpeg pipeline attached.
---

# Static image to living website video

Take one still image and ship a premium animated hero: the scene stays composed, but
breathes. Grass sways, light pulses, stars shimmer. No camera swoops, no morphing faces,
no AI-video chaos. Proven on the Ritual Archive build (2026-07-13): hero loop plus a
one-shot closing dissolve, both from the same source artwork, total page weight cost
about 5 MB.

## Prerequisites

- `higgsfield` CLI installed and authenticated (`higgsfield auth login`). Check with
  `higgsfield account status`.
- `ffmpeg` on PATH.

## One command

```bash
node scripts/animate.mjs --image ./client-art.png --out ./motion-out --name hero
```

That runs the whole pipeline: Seedance 2.0 image-to-video (8s, 1080p, locked camera),
seamless ping-pong loop, web compression (crf 26, faststart, audio stripped), poster JPG.
Output is a ready-to-ship `hero.mp4` (typically 2 to 4 MB) plus `hero-poster.jpg`.

Post-process an existing clip without spending credits: `--video ./raw.mp4`.
Skip the loop treatment for one-shot directional clips: `--no-loop`.

## The prompt recipe (this is the craft)

AI video defaults to drama. Ambient website video needs the opposite. The template that
works:

1. **Open with the camera lock**: "Locked-off static camera, no camera movement." Without
   this line Seedance will dolly, pan, or orbit, and your layout-stable hero becomes a
   nauseating screensaver.
2. **List only micro-motions, each one gentle**: grass sways in a soft breeze, stars
   twinkle and shimmer, glowing elements pulse slowly "as if breathing", wisps of cloud
   drift very slowly, tiny luminous particles rise. Attach a slow rhythm word to every
   verb (gently, slowly, softly, faintly).
3. **Name the mood**: "serene, cinematic stillness with living atmospheric detail."
4. **Close with**: "No text, no watermark."

The default prompt baked into the script follows this shape; replace the scene-specific
motion line with what your image actually contains.

**The dissolve variant** (for closing sections, page exits, 404s): describe one
irreversible gentle transformation instead of looping motion. "The glowing figure very
slowly dissolves into countless tiny luminous particles that drift upward... until only
the empty stone remains." Generate with `--no-loop`, play it once on scroll-into-view,
and let the final frame hold. Dissolution shouldn't repeat.

## Why ping-pong looping

An 8-second generated clip ends in a different state than it starts; a naive `loop`
attribute produces a visible jump every 8 seconds, which reads as cheap. The script
concatenates the clip with its own reverse (16s total), so the restart is invisible:
ambient motion simply breathes back the way it came. This works because ambient motion
is symmetric (grass swaying backward looks like grass swaying). It does NOT work for
directional content (walking, pouring, falling); use `--no-loop` there.

## Frontend integration (the premium pattern)

The media is already in place; scroll reveals it. No parallax. Reference implementation:
Ritual Archive `components/HeroVideo.tsx` and `components/ClosingGesture.tsx`.

1. **Masked scroll reveal**: a `radial-gradient` CSS mask on the video, its radius driven
   by scroll progress (Motion's `useScroll` + `useTransform`). Starts as a tight aperture
   around the focal point, grows to full frame. **Feather the edge**: inner stop at
   `calc(radius - 14%)`, outer at `radius`, so the video melts into the page background
   instead of ending at a hard rim.
2. **Responsive aperture center**: desktop offsets the circle away from the text column
   (e.g. `72% 60%` with left-aligned headlines); mobile drops it below the text
   (`50% 88%`) because text wraps full-width there. A fixed center WILL collide with the
   headline on one breakpoint or the other.
3. **Poster-behind fade-in**: render the poster `<img>` under the `<video>`, same mask;
   fade the video from opacity 0 to 1 on `onCanPlay` (about 1400ms). The frame is present
   from first paint and the motion arrives like light coming up, never a pop. Note the
   `poster` attribute alone is NOT enough if you fade the video element itself, because
   the poster lives inside the element and fades with it.
4. **Pause offscreen**: IntersectionObserver pauses the video when the section scrolls
   out, resumes on return. No cycles spent animating what nobody sees.
5. **Video element flags**: `muted playsInline autoPlay loop preload="auto"` for loops;
   `muted playsInline preload="metadata"` plus play-once-on-intersect for dissolves.
6. **Lite fallback is mandatory**: on `prefers-reduced-motion`, Data Saver, or 2g
   connections, mount only the poster image, never the video. (Ritual Archive uses a
   `usePreferLite()` hook combining all three signals.)
7. **Text over night footage**: if the video is dark, force the overlying text to light
   tones regardless of the site's theme toggle, and add a soft vignette layer so edges
   settle into the page.

## Weight budget

- 8s 1080p raw from Seedance: about 8 MB. Never ship raw.
- After crf 26 + faststart + audio stripped: 1.5 to 2 MB, or 3 to 4 MB ping-ponged (16s).
- Poster JPG: under 250 KB.
- Keep total added weight under about 5 MB per page, and remember the lite fallback
  means constrained visitors pay only for the poster.

## Client work checklist

- **Rights**: confirm the client owns or licensed the source image; the generated video
  inherits its provenance.
- **Keep the raw mp4** (the script saves it as `<name>-raw.mp4`): re-encodes, crops, and
  future loop treatments should start from the raw, never from an already-compressed file.
- **Faces**: Seedance can drift on realistic faces during ambient motion. Illustrations,
  silhouettes, landscapes, and products are safe; photoreal portraits need a review pass.
- **One generation is rarely one take**: budget 2 or 3 attempts per hero to tune the
  motion prompt. Each 8s 1080p run costs Higgsfield credits.

## Pairs with

- **higgsfield-generate**: the underlying skill wrapping the CLI; this skill is the
  productized website-motion path through it.
- **silva-gram / silva-spotify**: same project shape (import real assets, wire into a
  content file); silva-motion animates what those bring in.
- **silva-frontendmaster**: judge the final hero against the project's brand board
  before calling it done.
