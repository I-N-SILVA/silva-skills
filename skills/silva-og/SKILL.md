---
name: silva-og
description: >-
  Make a share card (OG image, link preview, LinkedIn thumbnail) that looks designed, and prove it
  works on LinkedIn, Facebook, WhatsApp, X, Slack, Discord and Telegram. Use when the user says
  "make an OG image", "the LinkedIn thumbnail is broken", "I can't add my site on LinkedIn", "no
  image when I share the link", "create a social card", "make a thumbnail for my site", "something
  for my LinkedIn Featured section", or is shipping any site that will get shared. Builds the card
  from the page's own idea with real type and real product, shows it at every platform's size
  before it ships, then fetches the live page the way each platform's bot does and lists what to
  fix. Uses the Chrome already on the machine: no npm packages, no image credits. NOT for
  generating pictures from a prompt (higgsfield-generate) and NOT for brand social posts
  (silva-poster).
---

# silva-og

A share card that looks designed, and proof that it shows up everywhere. Three tools, no packages:

| Tool | Job |
|---|---|
| `kit/card.mjs` | turns a page or an HTML card into the picture, plus a sheet of how each platform shows it |
| `kit/check.mjs` | reads the live link as seven platforms do and says what to fix |
| `kit/og.mjs` | the older screenshot-in-a-frame card, still good for LinkedIn Featured |

**Read `CONVENTIONS.md` first.** Rex voice, no em dashes, outbound goes through a gate.

## The flow

1. **Find the idea.** One big line and one real thing from the page: the shirt line-up with a gap, the
   book with your title on it, the magazine cover. Not a screenshot of the whole site, not a logo on a
   gradient. If the page has a concept, the card is that concept standing still.
2. **Make it from the page itself.** A small CSS file hides the menu and enlarges the hero:

   ```bash
   node kit/card.mjs https://localhost-or-live-page --css og.css --out site/og.jpg --title "Name. The line." --site name
   ```

   Or point it at your own `card.html`. Out comes `og.jpg` (1200x630, under 300 KB) and `og.proof.png`.
3. **Look at the proof.** The small ones decide it. Can you read the line on the phone feed? Does the
   square WhatsApp cuts from the middle still show something? Is anything on an edge?
4. **Add the tags, publish, then check the live link:**

   ```bash
   node kit/check.mjs https://the-live-site.com
   ```

   Exit 1 means something is broken and it says what.
5. **Clear the memory.** Platforms keep the old card for about a week. The check prints the LinkedIn and
   Facebook refresh links. Open both. LinkedIn also refuses a link if the site was down the first time
   it looked, so if a link "can't be added", run the check, then the refresh link, then try again.

### The rules for a card

- 8 words at most, 100px or bigger, 50px clear of every edge. No small print, no web address: the
  platform writes that underneath.
- One thing next to the words, cut big. Real product, real photo, the page's own colours and type.
- Keep the thing near the middle third, because WhatsApp and small LinkedIn cards cut a square there.
- JPG, 1200x630, under 300 KB (WhatsApp drops heavier ones). The address in the tag is absolute and https.
- The address must be on a domain that works today. A card pointing at a domain you haven't moved yet is
  the most common break (SNAQR and QLICO, Dec 2026).

## Diagnose before you build

Nine times out of ten the card is not missing, it is misconfigured. Check in this order, because
each of these has actually been the cause:

1. **Does the og:image host resolve?** Real case: every tag on notchylimit.com pointed at
   `notchy-limit.app`, a domain with no DNS record. The page scraped fine, the image 404'd at DNS.
   `curl -sI $(curl -sL SITE | grep -o 'og:image" content="[^"]*"' | sed 's/.*content="//;s/"//')`
2. **Is there an og:image at all?** web.plyaz.net had og:title and og:description and no image.
   plyaz.net had no OG tags whatsoever.
3. **Is it 1.91:1?** iamnsilva.me served a 1024x1024 square. LinkedIn crops a square badly.
   1200x630 is the number.
4. **Is it HTTPS and unblocked?** Check robots.txt and that the asset is not behind auth.
5. **Has the platform cached the old one?** This is the step everyone misses. LinkedIn will not
   re-fetch on its own. Bust it in the
   [Post Inspector](https://www.linkedin.com/post-inspector/).

Fixing the tag does nothing visible until the cache is busted. Say that out loud every time.

## The older framed card

```bash
node kit/og.mjs \
  --url https://example.com \
  --preset dark \
  --mark "Product Name" \
  --title "The line that <em>actually matters.</em>" \
  --sub "One sentence of support." \
  --out card.png \
  --drive "LinkedIn Featured"
```

`--config card.json` takes the same keys plus `facts: [{label, value}]` for the stat strip.

| Flag | Notes |
|---|---|
| `--size` | `og` 1200x630 (link previews AND LinkedIn Featured), `square` 1200x1200 (feed posts, most vertical space), `portrait` 1080x1350 (max reach), `wide`, or `WxH` |
| `--preset` | Dark: `dark` (violet, generic), `obsidian` (PLYAZ flame + Playfair italic accent), `terminal` (IAMNSILVA mono). Light counterparts: `light`, `paper`, `cream` |
| `--both` | Renders the light/dark pair in one run. Use it for anything sitting on a profile, since viewers see either theme |
| `--layout` | `bleed` (default: shot angled, running off the right edge, dissolved into the ground) or `framed` (contained, squarer, safest under a hard crop) |
| `--logo PATH` | A real mark instead of a text label. `obsidian` and `paper` default to the PLYAZ wordmark automatically, light on dark and dark on light |
| `--crop N` | Drop N pixels off the top of the screenshot. Almost always needed |
| `--shot FILE` | Skip capture, compose around an image you already have |
| `--drive FOLDER` | Copies into Google Drive for Desktop, which is a real mount, so no API and no base64 |

## The rules that make these not look generated

1. **The text carries it, the screenshot supports it.** A card renders at roughly a third of its
   size in a feed. A whole page shrunk to 1200x630 is unreadable mush. Big left-hand type survives
   the downscale; the screenshot is texture that proves the thing is real.
2. **Contain the screenshot, never bleed it off an edge.** LinkedIn centre-crops Featured tiles.
   A frame bled to the edge loses its own border and looks broken.
3. **Crop the top of every capture.** The top of a page is a nav bar and whatever strapline is
   currently there. On plyaz.net that strapline is a false statistic, which is exactly why this
   is a rule and not a preference.
4. **Never put an unverified number on a card.** Check `config/social-pillars.json` bannedClaims
   before any figure goes on. A card gets reshared for months.
5. **Dark cards win on LinkedIn.** The feed is white, so contrast does the work. Ship the light
   one too though: `--both` costs nothing and a profile gets viewed in either theme.
6. **A light card is not an inverted dark one.** Drop the wash right down or it goes muddy, swap
   the heavy drop shadow for a soft one (a dark shadow on a light ground reads as dirt), and give
   the frame a real border since it no longer separates itself by luminance.
7. **Use the real logo.** Letterspaced text is a placeholder, not a mark. PLYAZ ships a wordmark
   in `plyaz-design/assets/logos/` and Notchy has its app icon. Presets carry the right one per
   theme, since a light wordmark on a light ground is invisible.
8. **Let the accent carry its own typeface.** PLYAZ's Playfair italic is signature; Inter italic
   is not it. Presets can set `accentFont` for the `<em>` inside the title.

## Two bugs worth not repeating

**Alpha on a shorthand hex.** Appending `CC` to `#000` gives `#000CC`, five digits, not a colour.
CSS drops the whole declaration silently, so the bleed scrim rendered as nothing on the obsidian
preset only. `hex6()` expands shorthand before any alpha is composed.

**A tall screenshot overflowing a scaled frame.** Sizing the frame by width alone means a
1600x1000 capture scales past the canvas and clips top and bottom, while a pre-cropped short one
looks fine. The bleed layout caps frame height and uses `object-fit:cover` with
`object-position:top`, so any source aspect works and the crop takes the top of the page, which is
the part people recognise.

## Capture that will not settle

Heavy SPAs never reach network-idle: long polling, websockets, scroll-driven reveals, animated
intros. `capture()` caps virtual time and kills Chrome itself rather than hanging.

When it still fails, and it will:

- **Animated intro** (iamnsilva.me boots as "IAMNSILVA OS" before resolving): headless catches the
  boot screen. Either use that, it is often the most distinctive thing on the site, or drive a real
  browser with Claude-in-Chrome and screenshot after the animation.
- **Auth-walled or empty state** (web.plyaz.net/campaigns renders "No campaigns found"): use the
  marketing site instead. An empty list is the worst possible thumbnail.
- **Never settles at all**: capture by hand, pass `--shot`.

Do not spend more than three attempts on a capture. Switch approach or ask.

## Install it after rendering

The card is useless until the tag points at it and the cache is busted:

```html
<meta property="og:image" content="https://SITE/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:image:alt" content="What the picture shows">
```

Then Post Inspector. Deploying is outbound, so confirm before pushing.

## Pairs with

`silva-poster` (brand-system social posts, different job), `higgsfield-generate` (net-new imagery,
which this deliberately avoids because image models hallucinate lettering), `silva-ship` (deploy).
