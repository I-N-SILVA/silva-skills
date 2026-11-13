#!/usr/bin/env node
// Screenshot live products for carousel slides, desktop and phone, at retina scale.
//   node shoot.mjs <shots.json> [--out <dir>]
// shots.json: [{ "name": "hero", "url": "https://...", "device": "desk"|"mob",
//               "scrollTo": "visible text to scroll to" (optional), "offset": -120 (optional) }]
// Scrolls the whole page first so scroll-reveal sections render, then captures the viewport.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";

function loadPlaywright() {
  for (const b of [process.cwd() + "/", join(homedir(), "mission-control") + "/"]) {
    try { return createRequire(b)("playwright"); } catch {}
  }
  console.error("Playwright not found. `npm i -D playwright` (uses system Chrome, no download).");
  process.exit(1);
}
const args = process.argv.slice(2);
const cfg = resolve(args.find((a) => a.endsWith(".json")) || "");
const oi = args.indexOf("--out");
const OUT = resolve(oi >= 0 ? args[oi + 1] : join(dirname(cfg), "shots"));
mkdirSync(OUT, { recursive: true });
const jobs = JSON.parse(readFileSync(cfg, "utf8"));
const { chromium } = loadPlaywright();
const b = await chromium.launch({ channel: "chrome" });
for (const j of jobs) {
  const mob = j.device === "mob";
  const ctx = await b.newContext({
    viewport: mob ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: mob ? 3 : 2, isMobile: mob, hasTouch: mob, colorScheme: j.scheme || "light",
  });
  const p = await ctx.newPage();
  try {
    await p.goto(j.url, { waitUntil: "networkidle", timeout: 45000 });
    await p.waitForTimeout(1500);
    const h = await p.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 500) { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(120); }
    if (j.scrollTo) {
      const y = await p.evaluate(([t, off]) => {
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
        while ((n = w.nextNode())) if (n.textContent.includes(t)) return n.parentElement.getBoundingClientRect().top + window.scrollY + off;
        return -1;
      }, [j.scrollTo, j.offset || 0]);
      if (y < 0) throw new Error(`text not found: ${j.scrollTo}`);
      await p.evaluate((y) => window.scrollTo(0, y), y);
    } else await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(2000);
    await p.screenshot({ path: join(OUT, j.name + ".png"), fullPage: !!j.full });
    console.log("ok", j.name);
  } catch (e) { console.log("FAIL", j.name, e.message.slice(0, 120)); }
  await ctx.close();
}
await b.close();
