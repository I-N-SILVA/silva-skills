---
name: silva-poster
description: >-
  Render social images from a brand's REAL design system using the Chrome already on the machine,
  instead of generating them. Zero npm deps, zero image credits, byte-identical output for
  identical input. Use when the user says "the images are off-brand", "make posts that look like
  our design system", "stop burning image credits", "the generated images ignore our brand",
  "brand-consistent social images", "render the post image", or is wiring a content queue that
  needs visuals. Ships a headless renderer plus a brand adapter registry, proven in Mission
  Control on the PLYAZ design system. NOT for generating net-new imagery, photos or art that no
  design system describes: that is higgsfield-generate. Rule of thumb, if the brand already
  defines how it should look, render it here for free rather than paying credits to guess.
---

# Design-system poster rendering

The answer first: **if a brand has a real design system, do not describe it to an image model.
Render it.**

A generative image lane gives you a different picture every run, drifts off the palette, cannot
set type, cannot place a logo, and costs credits per attempt. A design system already contains the
grid, the type scale, the palette and the logo lockups. Rendering it is deterministic, free, and
correct on the first try.

This is the generalized form of the PLYAZ lane built in Mission Control (Aug 2026), where the
config claimed the brand was navy and gold while the actual system was obsidian, paper and a flame
gradient. Months of assets were off-brand because nobody wired the system in.

## When this beats generative

| | Render the design system | Generate |
| --- | --- | --- |
| Typographic post (quote, stat, announcement) | yes | no, models cannot set type |
| Exact palette and logo required | yes | no |
| Same input must give same output | yes | no |
| Photographic scene, no text | no | yes |
| Cost | 0 | per image, per retry |

Best combination: render the layout, let the model supply only the photo layer inside it.

## The recipe

1. **Find the system.** A design system worth rendering has: a tokens stylesheet, a template or
   component layer, and real logo assets. If it is only a PDF of swatches, stop, you have a
   palette, not a system.
2. **Install it as a skill** so it has a stable path (`~/.claude/skills/<brand>-design`).
3. **Build the renderer** (`kit/design-poster.mjs`). It hosts the template engine in a minimal
   document, points `<base>` at the skill directory so every relative asset resolves, and takes
   one Chrome screenshot at native canvas size.
4. **Build the adapter registry** (`kit/brand-poster.mjs`). One entry per brand that owns a
   system. Brands without one return `null` and fall through to the generative lane. Never branch
   on brand id inline, that is the parallel-logic smell.
5. **Reduce the copy to slots.** Templates have a handful of fields with hard length budgets. Use
   a model for the reduction, not the rendering. Validate every slot before it reaches the canvas.
6. **Attach at draft time**, not approve time. A draft that arrives with its image is one tap.

## The three traps (all hit in the real build)

**1. Chrome does not exit after `--screenshot`.** Waiting on process exit costs a full timeout per
image. Measured: 60s a poster. Watch the output file until its size stops changing, then SIGKILL.
That took a render from 60s to 3.5s with byte-identical output.

```js
const child = spawn(chrome, args, { stdio: "ignore" });
try { bytes = await waitForScreenshot(out, { timeoutMs }); }
finally { child.kill("SIGKILL"); }
```

**2. Remote `@import` in the tokens stylesheet stalls virtual time.** Design systems import fonts
from Fontshare or Google. Under `--virtual-time-budget` Chrome will not advance while those are
outstanding. Inline the CSS with remote imports stripped and declare `@font-face` against the
bundled font files. Now the render needs no network, which is what makes it safe in a cron.

**3. Cleanup races the kill.** Chrome keeps flushing its profile directory after SIGKILL, so an
immediate `rmSync` throws `ENOTEMPTY` and fails a render that already succeeded. Cleanup is best
effort, never fatal.

Also: use a throwaway `--user-data-dir`. The user's Chrome is almost certainly already running.

## Content constraints that actually matter

Templates break on length, not on meaning. Give the reducing model character budgets and enforce
them in code. Two specifics worth copying:

- **The accent word must exist verbatim in the quote.** Templates highlight it with a word-boundary
  regex. A word that is not there fails silently and ships a poster with no accent. Verify, and
  fall back to the longest word in the string.
- **Strip emoji in code.** Models add them to social copy regardless of instructions, and most
  serious design systems forbid them.

## Verify before claiming done

Render one poster per template at every supported format and **look at them**. The failure that
matters is a grey "PHOTO" placeholder where an image should be, and only a human eye catches it.
Mark each template `needsPhoto` from what you actually saw, then make the picker honour it. That
flag is what makes the lane safe to run unattended.

Per CONVENTIONS.md: UI work is not done without a screenshot judged against the brand board.

## The kit

- `kit/design-poster.mjs`: headless renderer. Templates, formats, picker, Chrome handling.
- `kit/brand-poster.mjs`: adapter registry. Copy reduction, validation, asset recording.

Both are the working Mission Control files. Swap `SKILL_DIR`, the template table and the slot
prompt for the target brand's system.
