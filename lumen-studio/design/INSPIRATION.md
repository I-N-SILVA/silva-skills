# Inspiration & Component Sourcing

Curated references and where to pull components from, annotated with **what to
steal** (and what to leave). Drop screenshots into [`inspo/`](./inspo/) — the
folder README explains the naming so this doc can reference them.

> Capture is automated: `inspo/sources.json` lists the references, and
> `skills/silva-frontendmaster/scripts/capture-inspo.mjs` screenshots them all
> (dark mode, 1440×900) into the category folders with a `NOTES.md` manifest.
> Already-captured assets and what this sandbox couldn't reach: see
> [`inspo/NOTES.md`](./inspo/NOTES.md). Run the script locally for the full set.

Everything below is **copy-in, MIT-ish, self-contained** — which matters because
the desktop app is Electron with a strict no-external-fetch rule (inline all CSS/
JS/assets; no CDNs, no runtime component servers).

---

## Part A — Product references (the *feel* to reach for)

### Editor surface — pro-tool language
| Product | Steal this | Leave this |
|---|---|---|
| **Linear** | The whole restraint model: shallow surface ladder, hairline borders, 13px density, ⌘K, instant transitions, negative-tracked headings. Read their "How we redesigned the Linear UI" posts. | Issue-tracker-specific layouts. |
| **Raycast** | Command-palette-as-primary-surface, keycap glyphs, 3-step surface ladder, Inter ss03, tiny-text positive tracking. Our closest aesthetic sibling. | Its list-only navigation model. |
| **Warp** | Dense terminal blocks, mono/sans pairing, calm dark palette that survives long sessions. | Terminal-specific chrome. |
| **Figma** | Canvas-first: chrome recedes, contextual inspectors on the selected object, floating panels. Our editor's core layout thesis. | Toolbar density (too much for us). |
| **Screen Studio** | The polish bar for the *content* (backgrounds, shadow, auto-zoom feel). The thing we must match on output quality. | Mac-only, closed, no streaming. |
| **Cap** | Instant-share flow, clean recorder start UX. | Reliability pitfalls (our cautionary tale). |

### Web / gallery surface — expressive language
| Product | Steal this | Leave this |
|---|---|---|
| **Vercel / Geist** | Editorial minimalism, one sharp accent, geometric precision, superb empty states. | Over-monochrome if it feels cold for a creator tool. |
| **Arc / Family** | Playful spring motion, warm gradients, delightful micro-interactions — good doses for the gallery. | Don't let whimsy leak into the editor. |
| **Framer / template sites** | Hero motion patterns: spotlight cards, gradient meshes, scroll reveals for the landing + Look share pages. | Heavy page weight. |
| **Twitch / StreamElements galleries** | How streamers browse overlays today (what we're beating). | Ad-clutter, fragmented flows. |

## Part B — Component libraries (where to pull code)

All are **shadcn-compatible** (Radix + Tailwind + Motion), so adopting shadcn as
the base unlocks all of them via copy-in or the registry CLI.

| Library | Use for | Surface | Notes |
|---|---|---|---|
| **shadcn/ui** | The foundation: buttons, inputs, dialog, popover, tabs, tooltip, command (⌘K), dropdown, slider, switch. | Both | We already use Radix under the hood — shadcn is the styled layer. Copy-in, you own the code. |
| **Lucide** | All icons. 1.5px stroke, sized to type. | Both | MIT, tree-shakeable, the shadcn default. |
| **21st.dev** | Community registry — search for a pattern, pull the best variant via CLI. Also hosts agent-friendly component templates. | Both | The "npm for shadcn components." Great for finding a polished version of a specific block. |
| **Magic UI** | 150+ animated components: shimmer buttons, animated beams, marquees, number tickers, bento. | Web | "Companion for shadcn." Perfect for gallery/landing flourish. |
| **Aceternity UI** | Motion-rich hero blocks: spotlight, background gradients, 3D cards, parallax. | Web | The flagship flashy kit. Use *sparingly* and only on marketing surfaces. |
| **Cult UI** | Animated components + AI-pattern blocks (useful when we build the AI Director UI). | Web + AI panels | Bridge to AI-SDK patterns. |
| **tweakcn / theme tools** | Generate/adjust the shadcn theme from our `tokens.css` values. | Tooling | Speeds up wiring our tokens into shadcn. |

**Sourcing rule:** search 21st.dev / the awesome-shadcn list for the pattern you
need, pull the closest variant, then **restyle it to `tokens.css`** — never ship a
library's default theme (that's how apps end up looking generic). The component is
scaffolding; our tokens are the identity.

## Part C — Concrete "borrow list" for our screens

- **App shell / editor:** Linear's panel rhythm + Figma's contextual inspectors.
- **Command palette:** shadcn `command` styled like Raycast.
- **Transport bar (Record/Go Live):** one accent primary (Screen Studio calm) +
  a Raycast-style keycap hint.
- **Stream health strip:** Warp's dense mono readouts, ambient until it needs you.
- **Look gallery cards:** Magic UI shimmer/spotlight on hover over our live
  canvas preview (already animated by the scene engine).
- **Look share page:** Aceternity hero background + our in-browser live Look
  render as the centerpiece.
- **Onboarding:** Vercel-grade empty states that end in a share.

## Sources
- shadcn ecosystem overview (2026): https://github.com/birobirobiro/awesome-shadcn-ui , https://registry.directory/
- 21st.dev registry: https://21st.dev
- Magic UI: https://magicui.design
- Aceternity UI: https://ui.aceternity.com
- Cult UI: https://www.cult-ui.com
- Lucide icons: https://lucide.dev
- Raycast design analysis: https://getdesign.md/raycast/design-md , https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/raycast/DESIGN.md
- Linear redesign write-up: https://linear.app/now/how-we-redesigned-the-linear-ui
- Dark-mode design-system guide: https://muz.li/blog/dark-mode-design-systems-a-complete-guide-to-patterns-tokens-and-hierarchy/
