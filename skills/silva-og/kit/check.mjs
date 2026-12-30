#!/usr/bin/env node
// Will this link show a proper card everywhere? Fetches the page and its image the way each platform's
// own crawler does and says what is wrong in plain words.
//
//   node check.mjs https://example.com            exit 0 = good everywhere, 1 = something to fix
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const BOTS = {
  LinkedIn: "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
  "Facebook, Instagram, WhatsApp": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  WhatsApp: "WhatsApp/2.23.20.0",
  X: "Twitterbot/1.0",
  Slack: "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
  Discord: "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
  Telegram: "TelegramBot (like TwitterBot)",
};

const get = (url, agent) => fetch(url, { headers: { "user-agent": agent }, redirect: "follow", signal: AbortSignal.timeout(12000) });
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Every meta tag as name -> first value, whatever order its attributes are in. */
export function metas(html) {
  const out = {};
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attr = (n) => tag.match(new RegExp(`\\b${n}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
    const key = attr("property") || attr("name");
    const val = attr("content");
    if (key && val) out[(key[2] ?? key[3]).toLowerCase()] ??= decode(val[2] ?? val[3]);
  }
  return out;
}

/** Real size of a PNG, JPEG or WebP from its bytes. Tags lie, bytes don't. */
export function sizeOf(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { type: "png", w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i < b.length - 9; ) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { type: m === 0xc2 ? "progressive jpeg" : "jpeg", w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  if (b.toString("ascii", 8, 12) === "WEBP") return { type: "webp" };
  if (/^\s*(<\?xml|<svg)/.test(b.toString("utf8", 0, 200))) return { type: "svg" };
  return { type: "unknown" };
}

export async function check(url) {
  const bad = [], warn = [], good = [];
  let first;
  await Promise.all(Object.entries(BOTS).map(async ([who, agent]) => {
    try {
      const t = Date.now(), r = await get(url, agent), html = await r.text(), ms = Date.now() - t;
      if (!r.ok) return bad.push(`${who} gets a ${r.status} instead of the page. Something is blocking its crawler.`);
      if (ms > 5000) warn.push(`${who} waited ${(ms / 1000).toFixed(1)}s. Slow pages get a blank card.`);
      if (who === "LinkedIn") first = { html, url: r.url, headers: r.headers };
      else if (!metas(html)["og:image"]) bad.push(`${who} gets a page with no og:image.`);
    } catch (e) { bad.push(`${who} could not open the page (${e.name}).`); }
  }));
  if (!first) return { bad, warn, good };
  const m = metas(first.html);
  const head = first.html.search(/<\/head>/i), at = first.html.search(/og:image/i);
  if (at > 300_000 || (head > -1 && at > head)) warn.push("The og tags sit very late in the page. Put them at the top of <head>.");
  for (const k of ["og:title", "og:description", "og:url", "og:type", "twitter:card"]) m[k] ? good.push(k) : warn.push(`${k} is missing.`);
  if (m["twitter:card"] && m["twitter:card"] !== "summary_large_image") warn.push(`twitter:card is "${m["twitter:card"]}". Use summary_large_image for the big picture on X.`);
  if ((m["og:title"] || "").length > 70) warn.push(`og:title is ${m["og:title"].length} characters. Most cards cut it near 70.`);
  if (/noindex/i.test(m.robots || "") || /noindex/i.test(first.headers.get("x-robots-tag") || "")) warn.push("The page says noindex. Cards still work, search does not.");

  const img = m["og:image"];
  if (!img) { bad.push("There is no og:image tag, so every platform shows text only."); return { bad, warn, good, metas: m }; }
  if (!/^https:\/\//.test(img)) { bad.push(`og:image must be a full https:// address. It is "${img}".`); return { bad, warn, good, metas: m }; }
  if (!m["og:image:width"] || !m["og:image:height"]) warn.push("og:image:width and og:image:height are missing. The first share can go out with no picture.");
  if (!m["og:image:alt"]) warn.push("og:image:alt is missing (people using screen readers get nothing).");

  let bytes;
  await Promise.all(Object.entries(BOTS).map(async ([who, agent]) => {
    try {
      const r = await get(img, agent), type = r.headers.get("content-type") || "";
      const b = Buffer.from(await r.arrayBuffer());
      if (!r.ok) return bad.push(`${who} gets a ${r.status} for the picture.`);
      if (!/^image\//.test(type)) return bad.push(`${who} gets "${type}" for the picture, not an image.`);
      if (who === "LinkedIn") bytes = b;
    } catch (e) { bad.push(`${who} could not fetch the picture (${e.name}). Check that its address resolves.`); }
  }));
  if (bytes) {
    const s = sizeOf(bytes), kb = Math.round(bytes.length / 1024);
    if (["svg", "webp", "unknown"].includes(s.type)) bad.push(`The picture is ${s.type}. Use JPG or PNG, other types fail on some platforms.`);
    if (s.w) {
      if (s.w < 1200 || s.h < 627) bad.push(`The picture is ${s.w}x${s.h}. LinkedIn asks for at least 1200x627.`);
      if (Math.abs(s.w / s.h - 1.91) > 0.06) bad.push(`The picture is ${(s.w / s.h).toFixed(2)}:1. It should be 1.91:1, or the edges get cut.`);
      if (m["og:image:width"] && (+m["og:image:width"] !== s.w || +m["og:image:height"] !== s.h)) warn.push(`The tags say ${m["og:image:width"]}x${m["og:image:height"]}, the picture is ${s.w}x${s.h}.`);
    }
    if (kb > 5120) bad.push(`The picture is ${kb} KB. LinkedIn stops at 5 MB.`);
    else if (kb > 300) warn.push(`The picture is ${kb} KB. Keep it under 300 KB so WhatsApp shows it every time.`);
    good.push(`picture ${s.w}x${s.h} ${s.type}, ${kb} KB`);
  }
  return { bad, warn, good, metas: m };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const url = process.argv[2];
  if (!url) { console.error("node check.mjs https://example.com"); process.exit(2); }
  const { bad, warn, good } = await check(url);
  good.forEach((x) => console.log("  ok   " + x)); warn.forEach((x) => console.log("  soon " + x)); bad.forEach((x) => console.log("  FIX  " + x));
  console.log(bad.length ? `\n${bad.length} to fix before sharing.` : "\nGood on every platform. If one still shows an old card, it is remembering it:");
  if (!bad.length) console.log(`  LinkedIn  https://www.linkedin.com/post-inspector/inspect/${encodeURIComponent(url)}\n  Facebook  https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(url)}`);
  process.exit(bad.length ? 1 : 0);
}
