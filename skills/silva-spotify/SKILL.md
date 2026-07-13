---
name: silva-spotify
description: Import a client's or your own Spotify discography into any app (portfolio, artist site, EPK) as structured data — real track titles, durations, cover art, and links, grouped into releases. Use when the user says "pull my Spotify tracks", "use my Spotify discography", "wire up the music section from Spotify", "get real tracks from Spotify", or wants an app's music/discography section fed by a Spotify artist page. Ships a zero-dep Node script that hits Spotify's public embed pages (no login, no Developer app, no API key), hydrates each top track, and groups same-release tracks into one EP/album entry with cover art hotlinked from Spotify's stable CDN. Pairs with silva-gram (same pattern, different platform). Includes the escalation ladder for full back-catalogs and the one manual step Spotify always requires (release titles).
---

# Spotify discography into any app

Pull an artist's real tracks, durations, cover art, and links into their site as
**structured, extensible data** — no Spotify Developer account, no API key, no login.
Proven on the Ritual Archive build (2026-07-13): 10 tracks, correctly grouped into one
10-track EP by matching release date + cover art, in under a minute.

## The core trick (free, no auth)

Spotify's embed pages — the same iframe you get from "Share → Embed" — are server-rendered
and carry the full entity JSON in a `__NEXT_DATA__` script tag. Two endpoints, no auth:

```
GET https://open.spotify.com/embed/artist/<artistId>   → top ~10 tracks (title, uri, duration)
GET https://open.spotify.com/embed/track/<trackId>      → exact title, duration, releaseDate,
                                                            cover art (3 sizes), audio preview URL
```

Send a normal browser `User-Agent`; no other headers needed (unlike the Instagram
endpoint in `silva-gram`, this one doesn't fingerprint the client).

**The grouping trick**: Spotify doesn't expose an artist's discography structure
(album A has tracks 1-5, album B has tracks 6-8) to this unauthenticated view — every
track embed just says who the artist is. But tracks from the same release share an
identical `releaseDate` *and* cover art image path, so grouping on
`(releaseDate, coverImagePath)` reconstructs the album/EP boundaries correctly.

**One gotcha that will bite you**: Spotify serves the *same* cover image from different
CDN subdomains across requests (`image-cdn-fa.spotifycdn.com` one call,
`image-cdn-ak.spotifycdn.com` the next). Group on the image **path**, not the full URL
with host, or you'll split one release into phantom duplicates. The bundled script
already strips the host before grouping.

## Run it

```bash
node scripts/spotify-import.mjs --artist 6rTRxs0R8AoTXKA8uEYuzY
```

The artist ID is the last path segment of `open.spotify.com/artist/<id>`. Writes
`spotify-releases.json`, and — by default — downloads each track's 30-second preview clip
to `./audio-previews/<slug>.mp3` (pass `--previewDir <path>` to change the folder, or
`--no-previews` to skip it entirely for a faster cover-art-and-links-only run):

```json
{
  "artist": "BHU JOY",
  "releases": [
    {
      "id": "release-1",
      "title": null,
      "type": "EP or Album",
      "year": "2025",
      "coverSrc": "https://i.scdn.co/image/ab67616d0000b2738c12afb7a2be98f33def0816",
      "tracks": [
        {
          "no": "01",
          "title": "I AM",
          "duration": "3:47",
          "spotifyUrl": "https://open.spotify.com/track/3itleuKWhigeiRXtiXBTc4",
          "previewSrc": "audio-previews/i-am.mp3"
        }
      ]
    }
  ]
}
```

**`title` always comes back `null`.** This is the one thing Spotify will not give an
unauthenticated client — ask the artist/client what the release is actually called, fill
it by hand. Everything else (tracks, durations, cover, links, preview audio) is real.

`coverSrc` is normalized to `i.scdn.co`, Spotify's stable canonical image host. Unlike
Instagram's signed CDN links, these do not expire — hotlink directly, no download/self-host
step required.

**Preview MP3s are different: self-host them.** Unlike cover art, `p.scdn.co/mp3-preview/...`
links are not guaranteed stable long-term — the script downloads them for you (same rule as
`silva-gram`'s Instagram photos: never hotlink a link you didn't confirm is permanent). Move
the `audio-previews/` folder into your app's `/public` (e.g. `public/audio/previews/`) and
point `previewSrc` at the public path. A hover-preview player (fade the clip in on
`onMouseEnter`, fade out on leave) is a strong, cheap "wow" moment for a discography section —
built on Ritual Archive as `components/Discography.tsx`.

## Wire it into the app

Model the content as **releases, each holding tracks** — not a flat track list — so a
future album drop is "append one object," not a schema change. Pattern that worked on
Ritual Archive (`lib/content.ts`):

```ts
music: {
  artistUrl: "https://open.spotify.com/artist/6rTRxs0R8AoTXKA8uEYuzY",
  releases: [
    {
      id: "release-1",
      title: "Debut EP", // filled by hand
      type: "EP",
      year: "2025",
      coverSrc: "https://i.scdn.co/image/...",
      tracks: [/* from spotify-releases.json */],
    },
    // next album: paste the next release-import output here, nothing else changes
  ],
}
```

Render the most recent release expanded/featured, older releases as a collapsed list the
user can expand — same "featured + further volumes" rhythm as a books/works list, so
adding a release never requires touching component code.

## When you need more than "top tracks"

Spotify's unauthenticated top-tracks list caps at ~10 and is Spotify's own ranking, not
literally every release. For a full back-catalog or guaranteed-complete discography:

1. **Official Spotify Web API, client-credentials flow.** Free — register at
   developer.spotify.com, no user login required (this flow is for public catalog data
   only). Gives you `GET /artists/{id}/albums` (every album/single/compilation, paginated)
   and `GET /albums/{id}/tracks` (correct album grouping, no guessing). This is the
   correct answer for "list every release, guaranteed complete."
2. **Manual fallback**: the artist exports their own catalog list, or you transcribe
   from their Spotify for Artists dashboard.

## Client work checklist

- **Only public artist pages.** No login flow in this skill, so there's nothing private
  to accidentally expose. Still confirm the client is fine with republishing their
  Spotify metadata (titles, art, links) on their own site — normally a non-issue.
- **Ask for the release title up front** so you're not blocked mid-build; Spotify will
  never hand it to you unauthenticated.
- **Re-run after every new drop.** The whole point of the releases-array model: running
  the script again after an album ships, pasting the new release object in, is the entire
  update — no redesign.

## Pairs with

- **silva-gram**: same "public embed/CDN endpoint, no official API" pattern, applied to
  Instagram instead of Spotify. If you're building an artist's full media presence, run
  both.
- **silva-adapter**: if you build the rung-1 official Spotify Web API integration, wrap
  it behind an adapter rather than importing the Spotify SDK directly into app code.
