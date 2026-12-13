---
name: silva-shop-promo
description: Free promotion run for a small product shop (eBay, Etsy, own store) through Facebook groups and Marketplace. Use when Ian says "promote the shop", "tr3dx promo", "post in facebook groups", "push today's product" or the promo routine pings. Picks the product from a config rotation (seasonal first), checks each group's rules, drafts different wording per group, waits for approval, posts spaced out, logs to a tracker with 48h check-backs. Never posts without approval. No paid ads.
---

# /tr3dx-promo

Free promotion for Ian's 3D print shop (eBay tr3dxuk). The MC routine `tr3dx-promo` pings every 2 days
with today's product. No paid ads, ever.

Config: `~/mission-control/config/tr3dx-promo.json` (rotation, groups, limits).
Tracker: `~/Documents/MIND/06-Business/TR3DX/Marketing-Tracker.md` (log every action there).
Strategy and evidence: `~/Documents/MIND/06-Business/TR3DX/Growth-Plan-2026-12.md` and `Research-Notes.md`.

## Steps

1. **Pick.** Use the product from the ping, or `pickProduct()` in `scripts/routines/tr3dx-promo.mjs`.
   Read the tracker's Activity Log: skip a group posted in within `sameGroupMinDays`, and a listing posted in
   that group within `sameListingInGroupMinDays`.
2. **Browser.** Claude in Chrome, Ian's logged-in Facebook (UI is in Portuguese). Login page = STOP, tell Ian.
   Never type a password.
3. **Check each candidate group** (max `groupPostsPerRun`): is Ian a member? If not, list it as "join?"
   for Ian's OK, do not post. If a member: read the rules and pinned post. Sales allowed? Which day? Promo
   thread only? Record the answer in the tracker's Groups table. A group that bans sales gets value posts only.
4. **Draft** per group, 40 to 90 words, sounding like a maker not an advert:
   - Lead with the use (the candle glowing, the tag being tapped), then price, then the eBay link.
   - "I design and print these myself in the UK" is true and works. Use the real photo or the reel from `media`.
   - No fake scarcity, no invented reviews or sales numbers, no em dashes, no hashtag walls.
   - Each group gets different wording; never the same text in two groups.
   - Also draft a Facebook Marketplace listing for the item (title, price same as eBay, description,
     "posting available"), and one comment-reply line for "ISO" (in search of) posts in the dog/cat groups.
5. **Show Ian a table**: group · rule check · post text · image. WAIT for his OK on each post.
6. **Post approved ones** one at a time, `gapMinutes` apart; zoom to verify each landed. Never post in a group
   whose rules you have not read.
7. **Log** each post in the tracker (date, channel, group, product, link) and set a check-back: 48h later,
   record reactions/comments and eBay views for that item (Seller Hub, Performance, Traffic).
8. **Reply** to every comment on Ian's posts within the run, drafts approved by Ian.

## Gotchas
- Facebook group 'Sell something' forms take currency from the account setting; check it before posting.
- AI-generated media gets Facebook's 'AI content' tag; groups that ban AI art need real photos.
- Entry questions asking location are the owner's to answer, never fill personal data.

- Facebook Marketplace "advertise in more places" (Mais opcoes on each listing) cross-posts one listing into up to 20 of your buy/sell groups. Highest reach per minute of any free channel: do it for every listing.
- Moderated groups park posts in Pending. Put the shop link in the first comment only after approval.
- Pinterest drafts filled by script can leak text into the next draft if you switch before autosave. Check each draft's fields before Publish.
- Quote prices only after reading them off the live listing.

## Hard limits
- Ian approves every post, every join, every Marketplace listing. A past approval never carries over.
- Max `groupPostsPerRun` group posts a run. One run every 2 days.
- If Facebook shows a warning, a "posting too fast" block, or a post goes to "pending" twice in the same
  group: stop, log it, tell Ian.
- Product claims only from the real listing. Pet tags: do not claim GPS or tracking; they are NFC (tap to read).

## Reuse for another shop
Copy `config/tr3dx-promo.json` to `config/<shop>-promo.json` (rotation with itemId, angle, media, season window, group keys; groups by niche; limits), copy the routine json and point the command at the new config and tracker. The rotation picker is `pickProduct()` in `scripts/routines/tr3dx-promo.mjs`.
