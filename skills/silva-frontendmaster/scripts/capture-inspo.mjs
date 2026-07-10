#!/usr/bin/env node
// capture-inspo: automated inspiration capture for silva-frontendmaster.
// Reads a sources.json, drives headless Chromium, and drops dark-mode viewport
// screenshots into design/inspo/<category>/ using the house naming convention
// (source--what-it-is.jpg), plus a NOTES.md manifest with the why per shot.
//
//   node capture-inspo.mjs <sources.json> <inspo-dir>
//
// sources.json shape:
//   [{ "source": "linear", "url": "https://linear.app", "category": "editor",
//      "shot": "homepage", "note": "surface ladder + hairline borders" }, ...]
//
// Requirements: playwright-core resolvable from cwd (npm i -D playwright-core)
// and a Chromium binary. Uses $PLAYWRIGHT_CHROMIUM or /opt/pw-browsers/chromium
// or playwright's own install. Proxy-aware via $HTTPS_PROXY (self-signed proxy
// CAs are tolerated for screenshots only).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const [srcPath, outRoot] = process.argv.slice(2);
if (!srcPath || !outRoot) {
	console.error("usage: node capture-inspo.mjs <sources.json> <inspo-dir>");
	process.exit(1);
}

const require = createRequire(join(process.cwd(), "package.json"));
let chromium;
try {
	({ chromium } = require("playwright-core"));
} catch {
	console.error("playwright-core not found. Run: npm i -D playwright-core");
	process.exit(1);
}

const sources = JSON.parse(readFileSync(srcPath, "utf8"));
const executablePath =
	process.env.PLAYWRIGHT_CHROMIUM ??
	(existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;

const browser = await chromium.launch({ executablePath, proxy });
const results = [];

for (const s of sources) {
	const dir = join(outRoot, s.category);
	mkdirSync(dir, { recursive: true });
	const file = `${s.source}--${s.shot ?? "homepage"}.jpg`;
	const dest = join(dir, file);
	const context = await browser.newContext({
		viewport: { width: 1440, height: 900 },
		colorScheme: "dark",
		ignoreHTTPSErrors: true, // proxy CA; screenshots only, no auth flows
		userAgent:
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
	});
	const page = await context.newPage();
	try {
		await page.goto(s.url, { waitUntil: "domcontentloaded", timeout: 30_000 });
		// Let fonts/hero animations settle; networkidle is flaky on marketing sites.
		await page.waitForTimeout(3_500);
		if (s.scrollTo) await page.evaluate((y) => window.scrollTo(0, y), s.scrollTo);
		await page.screenshot({ path: dest, type: "jpeg", quality: 80 });
		results.push({ ...s, file: join(s.category, file), ok: true });
		console.log(`ok   ${s.category}/${file}`);
	} catch (err) {
		results.push({ ...s, ok: false, error: String(err).split("\n")[0] });
		console.log(`FAIL ${s.source} (${s.url}): ${String(err).split("\n")[0]}`);
	} finally {
		await context.close();
	}
}
await browser.close();

// Manifest: the why per shot, so the folder stays useful without this script.
const captured = results.filter((r) => r.ok);
const failed = results.filter((r) => !r.ok);
const lines = [
	"# Inspo capture notes",
	"",
	`Auto-captured ${captured.length}/${results.length} references on ${new Date().toISOString().slice(0, 10)}`,
	"via silva-frontendmaster capture-inspo. Dark mode, 1440x900 viewport.",
	"Re-run: node <skill>/scripts/capture-inspo.mjs sources.json .",
	"",
];
const byCategory = {};
for (const r of captured) (byCategory[r.category] ??= []).push(r);
for (const [cat, items] of Object.entries(byCategory)) {
	lines.push(`## ${cat}`, "");
	for (const r of items) lines.push(`- \`${r.file}\`: ${r.note ?? r.url}`);
	lines.push("");
}
if (failed.length) {
	lines.push("## failed (capture manually)", "");
	for (const r of failed) lines.push(`- ${r.source} (${r.url}): ${r.error}`);
	lines.push("");
}
writeFileSync(join(outRoot, "NOTES.md"), lines.join("\n"));
console.log(`\n${captured.length} captured, ${failed.length} failed. Manifest: NOTES.md`);
