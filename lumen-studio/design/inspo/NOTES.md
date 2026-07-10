# Inspo capture notes

Captured 2026-07-10 by silva-frontendmaster capture-inspo plus direct asset
pulls. This sandbox's network policy blocks most marketing domains (the proxy
gateway 403s the CONNECT), so the full 17-site browser run in `sources.json`
must be executed locally:

```
npm i -D playwright-core
node <skills>/silva-frontendmaster/scripts/capture-inspo.mjs sources.json .
```

On a normal machine that captures dark-mode 1440x900 shots of Linear, Raycast,
Warp, Screen Studio, Cap, Meld, Vercel, Stripe, Arc, Family, Framer, shadcn,
Magic UI, Aceternity, 21st.dev, and Lucide, then rewrites this manifest.
`sources-sandbox.json` is the reduced list that was attempted here.

## editor

- `editor/cap--landing-cover.png`: Cap's real landing cover (from the Cap repo).
  Instant-share recorder framing, clean start UX.
- `editor/openscreen--editor-demo.png`: the OpenScreen editor itself. The
  feature bar we start from and the settings-panel-heavy layout we reject.
- `editor/openscreen--sample-output.png`: OpenScreen sample output. The
  output-polish floor; Screen Studio is the ceiling.

## components

- `components/shadcn--hero.png`: shadcn/ui hero image. The base kit look.
- `components/lucide--og.png`: Lucide icon set. 1.5px stroke, sized to type.

## looks

- `looks/openscreen--wallpaper1.jpg`, `looks/openscreen--wallpaper3.jpg`:
  canvas-background references for Look presets (MIT, from the OpenScreen repo).

## blocked here, capture locally

linear.app, raycast.com, warp.dev, screen.studio, meldstudio.co, vercel.com,
stripe.com, arc.net, family.co, framer.com, magicui.design, ui.aceternity.com,
21st.dev, ui.shadcn.com, lucide.dev (site), github.com HTML pages (session
gated). All listed in `sources.json` and captured automatically by the script
on an unproxied machine.
