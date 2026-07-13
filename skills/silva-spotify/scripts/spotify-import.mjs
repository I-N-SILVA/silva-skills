#!/usr/bin/env node
/**
 * silva-spotify: import an artist's discography for a portfolio/app.
 *
 * Zero dependencies. Fetches Spotify's public embed pages (the same JSON
 * that powers the embeddable player iframe) — no login, no API key, no
 * Spotify Developer app needed. Pulls the artist's top-tracks list, hydrates
 * each track for exact title/duration/release-date/cover art, and groups
 * tracks that share a release date + cover image into one "release" (an
 * EP/album's tracks all carry identical artwork + date; singles end up as
 * one-track releases).
 *
 * Usage:
 *   node spotify-import.mjs --artist <spotifyArtistId>
 *
 * The artist ID is the last segment of the artist's Spotify URL:
 *   https://open.spotify.com/artist/6rTRxs0R8AoTXKA8uEYuzY
 *                                     ^^^^^^^^^^^^^^^^^^^^ this
 *
 * Output: spotify-releases.json — cover art URLs point at i.scdn.co, which
 * is Spotify's stable canonical image host (safe to hotlink directly, unlike
 * signed/expiring CDN links from some other platforms — no download step
 * needed).
 *
 * Spotify does not expose an unauthenticated release/album TITLE to this
 * endpoint (only the artist name). Every release comes back with
 * `title: null` — fill it by hand before shipping.
 *
 * Caveat: "top tracks" is Spotify's own ranking, capped at 10, and may not
 * be literally every release. For a full discography (all albums, deep
 * catalogs, back-catalog reissues) use the official Spotify Web API with a
 * free Developer app (client-credentials flow, no user login) instead —
 * see SKILL.md.
 */
import { writeFile } from "node:fs/promises";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const artistId = arg("artist");
if (!artistId) {
  console.error("Usage: node spotify-import.mjs --artist <spotifyArtistId>");
  process.exit(1);
}

function fmtDuration(ms) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

async function fetchEntity(kind, id) {
  const res = await fetch(`https://open.spotify.com/embed/${kind}/${id}`, {
    headers: { "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`${kind}/${id} -> HTTP ${res.status}`);
  const html = await res.text();
  const m = html.match(
    /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
  );
  if (!m) throw new Error(`${kind}/${id}: no __NEXT_DATA__ found`);
  return JSON.parse(m[1]).props.pageProps.state.data.entity;
}

async function main() {
  console.log(`Fetching artist ${artistId} ...`);
  const artist = await fetchEntity("artist", artistId);
  console.log(`Artist: ${artist.name} — ${artist.trackList.length} top tracks`);

  const tracks = [];
  for (const t of artist.trackList) {
    const id = t.uri.split(":").pop();
    console.log(`  hydrating ${t.title} ...`);
    const full = await fetchEntity("track", id);
    const cover =
      full.visualIdentity.image.find((i) => i.maxWidth >= 600)?.url ??
      full.visualIdentity.image[0]?.url;
    tracks.push({
      id,
      title: full.name,
      durationMs: full.duration,
      duration: fmtDuration(full.duration),
      releaseDate: full.releaseDate?.isoString?.slice(0, 10) ?? null,
      cover,
      spotifyUrl: `https://open.spotify.com/track/${id}`,
    });
  }

  // Group into releases by (releaseDate, cover image id). Spotify serves
  // the identical image from different CDN subdomains (image-cdn-fa vs
  // image-cdn-ak) across requests, so key on the image path, not the host.
  const groups = new Map();
  for (const t of tracks) {
    const imgPath = t.cover.replace(/^https?:\/\/[^/]+/, "");
    const key = `${t.releaseDate}|${imgPath}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }

  const releases = [...groups.values()]
    .sort((a, b) => (b[0].releaseDate ?? "").localeCompare(a[0].releaseDate ?? ""))
    .map((group, i) => ({
      id: `release-${i + 1}`,
      title: null, // Spotify doesn't expose this to unauthenticated clients — fill by hand
      type: group.length > 1 ? "EP or Album" : "Single",
      year: group[0].releaseDate?.slice(0, 4) ?? "",
      // Normalize to i.scdn.co — Spotify's canonical stable image host.
      coverSrc: group[0].cover.replace(
        /^https?:\/\/[^/]+/,
        "https://i.scdn.co"
      ),
      tracks: group.map((t, j) => ({
        no: String(j + 1).padStart(2, "0"),
        title: t.title,
        duration: t.duration,
        spotifyUrl: t.spotifyUrl,
      })),
    }));

  await writeFile(
    "spotify-releases.json",
    JSON.stringify({ artist: artist.name, artistUri: artist.uri, releases }, null, 2)
  );

  console.log(`\nFound ${releases.length} release(s):`);
  releases.forEach((r) =>
    console.log(`  ${r.year} · ${r.type} · ${r.tracks.length} tracks — TITLE NEEDED`)
  );
  console.log("\nWritten: spotify-releases.json");
  console.log("Fill in each release's `title` by hand (Spotify hides it from this endpoint), then map into lib/content.ts.");
}

main().catch((e) => {
  console.error("Import failed:", e.message);
  process.exit(1);
});
