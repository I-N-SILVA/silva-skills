---
name: silva-gram
description: >-
  Import someone's Instagram photos into an app (portfolio, restaurant site, salon, artist page)
  as local self-hosted assets with captions preserved. Use when the user says "use my Instagram
  photos", "pull images from Instagram", "use the client's IG", "sync the gallery with their
  Instagram", "get client photos from Instagram", "feed the gallery from IG", or wants an app
  gallery backed by an Instagram account. Ships a zero-dep Node script that fetches a public
  profile's recent posts with no login and no API key, downloads to /public, and writes a manifest
  (src, caption, alt, shortcode). Includes the escalation ladder when 12 posts is not enough
  (Apify, Scrapling, official Platform API) and the permission checklist for client work. NOT for
  publishing TO Instagram or any channel: that is silva-post.
---

# Instagram photos into any app

> **27 Dec 2026: the `web_profile_info` endpoint below is DEAD** (404 from curl, node and even
> same-origin fetch inside instagram.com). What still works, logged out: each post page
> (`instagram.com/<handle>/p/<shortcode>/`) loads its images at full size (1080 to 4032px wide,
> vs 480px on the profile grid). Read `img.naturalWidth > 900` on the post page to find them.
> Getting the bytes out: Chrome blocks pages posting to localhost (Local Network Access) and
> the extension redacts signed CDN URLs, so the working route is **`scripts/ig-originals.mjs`**:
> Playwright drives local Chrome headless, opens every post, steps carousels with a DOM click
> (the login overlay eats real clicks), and saves the bytes from node. Proven on @han_breathes:
> 44 originals from 10 posts.
>
> ```bash
> node scripts/ig-originals.mjs <handle> <outDir> [--max 12] [--min 900]
> ```
>
> Logged out you only see the latest ~10 to 12 posts. Most wellness posts have caption text
> burned in, so plan crops around it. In web-kit, `scripts/new-preview.mjs` runs this for you.

Pull a client's Instagram photos into their app as **local, self-hosted files with captions
preserved**. No login, no API key, no paid actor for the base case. Proven on the Ritual
Archive build (2026-07-13): 12 posts fetched, downloaded, and wired into a Next.js gallery
in under 5 minutes.

## The core trick (free, no auth)

Instagram's own web app calls an internal endpoint that still serves public profiles to
anyone presenting a browser UA and Instagram's web app id:

```
GET https://i.instagram.com/api/v1/users/web_profile_info/?username=<handle>
Headers:
  User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36
  x-ig-app-id: 936619743392459
```

What you get back, under `data.user`:

- `edge_owner_to_timeline_media.edges[]`: the **12 most recent posts**
- per post: `display_url` (CDN image), `edge_media_to_caption` (caption), `shortcode`,
  `dimensions`, `is_video`, `__typename` (`GraphImage`, `GraphSidecar` = carousel, `GraphVideo`)
- profile metadata: bio, follower counts, total post count

Three rules that keep this working:

1. **Download immediately.** The `display_url` CDN links are signed and expire in hours.
   Never store or hotlink them. Pull the bytes into `/public` (or the client's bucket) the
   moment you fetch the JSON.
2. **Send the UA header on the image download too**, or the CDN will sometimes 403.
   And if you call the profile endpoint from node fetch (undici) instead of curl, you
   must also send `Accept`, `Referer: https://www.instagram.com/` and
   `Origin: https://www.instagram.com` or Instagram 400s you. The bundled script does
   this already.
3. **Sidecars give you the cover image only** at this level. Good enough for galleries.
   If you need every slide of a carousel, escalate (see ladder below).

## Run it

The script in `scripts/instagram-import.mjs` does the whole base case:

```bash
node scripts/instagram-import.mjs --user bhu_joy_ --out ./public/images/gallery --prefix ig
```

It skips videos, downloads every image with the right headers, and writes
`ig-manifest.json` next to the images:

```json
[
  {
    "file": "ig-01.jpg",
    "caption": "Stockholm subway stations are crazy",
    "alt": "Stockholm subway stations are crazy",
    "shortcode": "Cxyz...",
    "width": 1080,
    "height": 1080
  }
]
```

## Wire it into the app

Keep one content array as the single source of truth and map the manifest into it. The
pattern that worked on Ritual Archive (`lib/content.ts`):

```ts
gallery: [
  {
    src: "/images/gallery/ig-01.jpg",
    alt: "Stockholm subway station architecture.",
    caption: "Stockholm subway stations are crazy",
  },
  // append the rest from ig-manifest.json
],
```

Captions become alt text and lightbox notes for free. Rewrite alts by hand when the
caption is vibes instead of description (screen readers deserve better than "GOATS").

## When 12 posts isn't enough (the ladder)

1. **Apify `apify/instagram-scraper`** (needs a paid Apify plan): hundreds of posts,
   carousel slides, reels thumbnails. Per house rules, Apify actors first.
2. **Scrapling lab** for anything Apify can't crack or when the client won't pay for
   actors. Browser-driven, slower, works.
3. **Official Instagram Platform API** (Instagram Login for business/creator accounts,
   via a Meta app): the only correct answer for **production auto-sync**. Tokens, webhooks
   on new posts, no scraping fragility. Pitch this when the client wants "the site updates
   itself when I post". Setup is a Meta dev app + the client converting to a
   business/creator account, roughly an hour of ceremony.
4. **Manual fallback that never fails**: Instagram's own "Download your information"
   export. Client requests it, you get every original file plus captions as JSON.

## Client work checklist (do not skip)

- **Permission**: only pull accounts the client owns or controls. Get it in writing in the
  project agreement ("client grants use of their Instagram content on their site").
- **Self-host always**: expired CDN links are the number one way IG galleries die.
- **Private accounts**: the endpoint returns nothing useful. Use the manual export.
- **Rate limits**: the endpoint can 429 or CAPTCHA-wall datacenter IPs. Run it from your
  machine, not CI. One fetch per import is all you need anyway.
- **This endpoint is unofficial**: it can change without notice. It is fine for one-shot
  imports you supervise. It is not fine as a cron job in a client's production app; that
  is what rung 3 of the ladder is for.

## Pairs with

- **silva-storage** when the images should land in a bucket instead of `/public`.
- **silva-adapter** if you build the rung-3 official API integration (wrap it, don't
  couple the app to Meta's SDK).
- **local-lead-finder / student-outreach**: "I noticed your Instagram photos deserve a
  better home than a linktree" is a strong opener for the agency pipeline.
