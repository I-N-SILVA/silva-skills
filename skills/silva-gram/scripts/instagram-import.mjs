#!/usr/bin/env node
/**
 * silva-gram: import a public Instagram profile's recent photos into an app.
 *
 * Zero dependencies. Fetches the profile via Instagram's web_profile_info
 * endpoint (public accounts, ~12 most recent posts, no login), downloads the
 * images with the headers the CDN expects, and writes a manifest with
 * captions ready to paste into a content file.
 *
 * Usage:
 *   node instagram-import.mjs --user <handle> --out <dir> [--prefix ig] [--limit 12]
 *
 * Example:
 *   node instagram-import.mjs --user bhu_joy_ --out ./public/images/gallery
 *
 * Notes:
 * - CDN URLs are signed and expire in hours. This script downloads
 *   immediately; never store the raw URLs.
 * - Videos are skipped. Carousels (GraphSidecar) yield their cover image.
 * - Run from your own machine. Datacenter IPs get 429/CAPTCHA walled.
 * - One-shot imports only. For production auto-sync use the official
 *   Instagram Platform API (see SKILL.md ladder, rung 3).
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const IG_APP_ID = "936619743392459";

// Instagram 400s bare fetch clients. Referer + Origin + Accept make node's
// fetch look like the web app; curl passes without them, undici does not.
const PROFILE_HEADERS = {
  "User-Agent": UA,
  "x-ig-app-id": IG_APP_ID,
  Accept: "*/*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: "https://www.instagram.com/",
  Origin: "https://www.instagram.com",
};

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const user = arg("user");
const out = arg("out");
const prefix = arg("prefix", "ig");
const limit = parseInt(arg("limit", "12"), 10);

if (!user || !out) {
  console.error(
    "Usage: node instagram-import.mjs --user <handle> --out <dir> [--prefix ig] [--limit 12]"
  );
  process.exit(1);
}

async function main() {
  console.log(`Fetching @${user} ...`);
  const res = await fetch(
    `https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(user)}`,
    { headers: PROFILE_HEADERS }
  );
  if (!res.ok) {
    console.error(
      `Profile fetch failed (HTTP ${res.status}).\n` +
        "Common causes: private account, typo in handle, or Instagram walled this IP.\n" +
        "Retry from a residential connection, or use the ladder in SKILL.md."
    );
    process.exit(1);
  }

  const data = await res.json();
  const userNode = data?.data?.user;
  if (!userNode) {
    console.error("No user data in response. Account may be private or the endpoint changed.");
    process.exit(1);
  }

  const posts = (userNode.edge_owner_to_timeline_media?.edges ?? [])
    .map((e) => e.node)
    .filter((p) => !p.is_video)
    .slice(0, limit);

  console.log(
    `Profile has ${userNode.edge_owner_to_timeline_media?.count ?? "?"} posts; importing ${posts.length} images.`
  );

  await mkdir(out, { recursive: true });

  const manifest = [];
  let n = 0;
  for (const p of posts) {
    n++;
    const file = `${prefix}-${String(n).padStart(2, "0")}.jpg`;
    const caption = (
      p.edge_media_to_caption?.edges?.[0]?.node?.text ?? ""
    )
      .split("\n")[0]
      .trim();

    const img = await fetch(p.display_url, { headers: { "User-Agent": UA } });
    if (!img.ok) {
      console.warn(`  ${file} download failed (HTTP ${img.status}), skipping`);
      n--;
      continue;
    }
    const buf = Buffer.from(await img.arrayBuffer());
    if (buf.length < 10_000) {
      console.warn(`  ${file} suspiciously small (${buf.length}B), skipping`);
      n--;
      continue;
    }
    await writeFile(join(out, file), buf);

    manifest.push({
      file,
      caption,
      alt: caption || `Photograph by @${user}`,
      shortcode: p.shortcode,
      width: p.dimensions?.width,
      height: p.dimensions?.height,
      type: p.__typename,
    });
    console.log(`  ${file} ${Math.round(buf.length / 1024)}KB | ${caption.slice(0, 60)}`);
  }

  const manifestPath = join(out, `${prefix}-manifest.json`);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nDone: ${manifest.length} images in ${out}`);
  console.log(`Manifest: ${manifestPath}`);
  console.log(
    "\nNext: map the manifest into your content file as { src, alt, caption } entries.\n" +
      "Rewrite alts by hand where the caption is vibes instead of description."
  );
}

main().catch((e) => {
  console.error("Import failed:", e.message);
  process.exit(1);
});
