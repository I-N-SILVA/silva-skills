#!/usr/bin/env node
// Full-size Instagram photos from a PUBLIC profile, no login, no API.
// Why: the profile grid serves 480px thumbnails, but each post page loads the original
// (1080 to 4032px). The old web_profile_info endpoint is dead (404 since Dec 2026).
//
//   node ig-originals.mjs <handle> <outDir> [--max 12] [--min 900]
//
// Writes <outDir>/<shortcode>-<n>.jpg and <outDir>/manifest.json
// ({file, shortcode, width, height, alt, date}). Skips reels/videos and anything under --min px wide.
// Needs Playwright + local Google Chrome (channel "chrome"). Set PLAYWRIGHT_PATH to a
// node_modules/playwright folder if it is not resolvable from here.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const [handle, outDir] = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
if (!handle || !outDir) { console.error("usage: ig-originals.mjs <handle> <outDir> [--max 12] [--min 900]"); process.exit(1); }
const MAX = Number(flag("--max", 12)), MIN = Number(flag("--min", 900));

const require = createRequire(import.meta.url);
const candidates = [process.env.PLAYWRIGHT_PATH, "playwright",
  path.join(process.env.HOME, "Projects/active/mission-control/node_modules/playwright")].filter(Boolean);
let chromium;
for (const c of candidates) { try { ({ chromium } = require(c)); break; } catch {} }
if (!chromium) { console.error("Playwright not found. npm i playwright, or set PLAYWRIGHT_PATH."); process.exit(1); }

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: "en-GB" });
const page = await ctx.newPage();

await page.goto(`https://www.instagram.com/${handle}/`, { waitUntil: "domcontentloaded" });
await page.waitForSelector('a[href*="/p/"]', { timeout: 20000 }).catch(() => {});
const posts = await page.$$eval('a[href*="/p/"]', (as, h) =>
  [...new Set(as.map(a => a.getAttribute("href")).filter(x => x.startsWith(`/${h}/p/`) || x.startsWith("/p/")))], handle);
if (!posts.length) { console.error("No posts found: private account, wrong handle, or Instagram walled this session."); await browser.close(); process.exit(2); }
console.log(`@${handle}: ${posts.length} posts on the public grid, taking ${Math.min(MAX, posts.length)}`);

const manifest = [];
for (const href of posts.slice(0, MAX)) {
  const sc = href.split("/p/")[1].replace(/\/$/, "");
  await page.goto(`https://www.instagram.com${href}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(m => [...document.images].some(i => i.naturalWidth > m), MIN, { timeout: 15000 }).catch(() => {});
  // Only images of THIS post: the "more posts" strip below loads at 480px, so the width filter drops it.
  // Carousels only load the next slide or two, so step through with the Next arrow and collect as we go.
  await page.waitForTimeout(1500);
  const seen = new Map();
  for (let step = 0; step < 12; step++) {
    const found = await page.$$eval("img", (els, m) => els.filter(i => i.naturalWidth > m)
      .map(i => ({ src: i.currentSrc || i.src, width: i.naturalWidth, height: i.naturalHeight, alt: i.alt || "" })), MIN);
    for (const f of found) { const key = f.src.split("?")[0]; if (!seen.has(key)) seen.set(key, f); }
    // DOM click, not page.click(): the logged-out login overlay intercepts real pointer clicks.
    const moved = await page.evaluate(() => { const n = document.querySelector('[aria-label="Next"]'); if (!n) return false; n.click(); return true; });
    if (!moved) break;
    await page.waitForTimeout(900);
  }
  const imgs = [...seen.values()];
  for (const [n, im] of imgs.entries()) {
    const res = await ctx.request.get(im.src);
    if (!res.ok()) { console.warn(`  ${sc}-${n}: HTTP ${res.status()}`); continue; }
    const file = `${sc}-${n}.jpg`;
    fs.writeFileSync(path.join(outDir, file), await res.body());
    const date = (im.alt.match(/on ([A-Z][a-z]+ \d{1,2}, \d{4})/) || [])[1] || null;
    manifest.push({ file, shortcode: sc, width: im.width, height: im.height, alt: im.alt, date });
    console.log(`  ${file}  ${im.width}x${im.height}`);
  }
}
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`Saved ${manifest.length} images to ${outDir}`);
await browser.close();
