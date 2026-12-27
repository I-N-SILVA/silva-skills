#!/usr/bin/env node
// Checks a site for the things that cost it customers: search basics, share previews, broken links, AI search access.
// Zero dependencies, read only, obeys robots.txt, one request at a time.
//   node sitecheck.mjs https://example.com [--pages 15] [--json]
import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const UA = "Mozilla/5.0 (compatible; SilvaSiteCheck/1.0)";
// "search" bots decide whether an assistant can cite the site. "training" bots are the owner's choice, never a fault.
export const BOTS = { search: ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot"], training: ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot"] };

export function parseRobots(txt) {
  const groups = []; let g = null, open = false;
  for (const raw of txt.split(/\r?\n/)) {
    const m = raw.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === "user-agent") { if (!open) { g = { agents: [], rules: [] }; groups.push(g); open = true; } g.agents.push(v.toLowerCase()); }
    else if (k === "allow" || k === "disallow") { open = false; if (g && v) g.rules.push({ allow: k === "allow", path: v }); }
  }
  return groups;
}
export function allowed(groups, bot, path) {
  const b = bot.toLowerCase(), own = groups.filter((g) => g.agents.includes(b)), use = own.length ? own : groups.filter((g) => g.agents.includes("*"));
  let best = null;
  for (const r of use.flatMap((g) => g.rules)) {
    const re = new RegExp("^" + r.path.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$(?!$)/g, "\\$"));
    if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return best ? best.allow : true;
}
const attr = (tag, n) => { const m = tag.match(new RegExp(`(?:^|\\s)${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")); return m ? (m[1] ?? m[2] ?? m[3]).replace(/&amp;/g, "&").trim() : null; };
export function readPage(html, url) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, ""), tags = (n) => clean.match(new RegExp(`<${n}\\b[^>]*>`, "gi")) || [];
  const meta = (k) => { const t = tags("meta").find((x) => (attr(x, "name") || attr(x, "property") || "").toLowerCase() === k); return t ? attr(t, "content") : null; };
  const link = (r) => { const t = tags("link").find((x) => (attr(x, "rel") || "").toLowerCase().split(/\s+/).includes(r)); return t ? attr(t, "href") : null; };
  const types = [];
  for (const m of clean.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === "object") { if (o["@type"]) types.push(...[o["@type"]].flat()); Object.values(o).forEach(walk); } }; walk(JSON.parse(m[1])); } catch { types.push("INVALID"); }
  }
  const text = clean.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const links = tags("a").map((t) => attr(t, "href")).filter((h) => h && !/^(#|mailto:|tel:|javascript:|data:|sms:|whatsapp:)/i.test(h)).flatMap((h) => { try { const u = new URL(h, url); u.hash = ""; return /^https?:$/.test(u.protocol) ? [u.href] : []; } catch { return []; } });
  return { url, title: (clean.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim(), description: meta("description"), canonical: link("canonical"), ogTitle: meta("og:title"), ogImage: meta("og:image"),
    robots: meta("robots") || "", viewport: meta("viewport"), lang: attr(tags("html")[0] || "", "lang"), h1: tags("h1").length, words: text ? text.split(" ").length : 0,
    noAlt: tags("img").filter((t) => attr(t, "alt") === null).length, types: [...new Set(types)], links: [...new Set(links)] };
}
async function get(url, method = "GET") {
  const hops = []; let u = url;
  for (let i = 0; i < 8; i++) {
    let r; try { r = await fetch(u, { method, redirect: "manual", headers: { "user-agent": UA }, signal: AbortSignal.timeout(12_000) }); } catch (e) { return { url: u, status: 0, hops, body: "", error: e.cause?.code || e.name }; }
    const to = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && to) { hops.push(u); await r.body?.cancel(); u = new URL(to, u).href; continue; }
    const type = r.headers.get("content-type") || "", body = method === "GET" && /html|text|xml/.test(type) ? await r.text() : (await r.body?.cancel(), "");
    return { url: u, status: r.status, hops, body, type, xrobots: r.headers.get("x-robots-tag") || "" };
  }
  return { url: u, status: 0, hops, body: "", error: "REDIRECT_LOOP" };
}
const BLOCKED = new Set([0, 401, 403, 405, 429, 503, 999]); // may only be refusing a script: report as unknown, never as broken

export async function check(start, { pages = 15, links = 40, delay = 150, seconds = 55 } = {}) {
  const end = Date.now() + seconds * 1000, late = () => Date.now() > end; // slow sites get a partial answer, not a hang
  const issues = [], add = (level, what, where, fix) => issues.push({ level, what, where, fix }), nap = () => new Promise((r) => setTimeout(r, delay));
  const first = await get(start);
  if (first.status !== 200) return { url: first.url, reached: false, status: first.status, error: first.error, issues: [], pages: [] };
  const home = first.url, origin = new URL(home).origin;
  const rb = await get(origin + "/robots.txt"), groups = rb.status === 200 && !/html/.test(rb.type) ? parseRobots(rb.body) : [];
  const path = (u) => { const x = new URL(u); return x.pathname + x.search; };
  const blocked = (l) => BOTS[l].filter((b) => !allowed(groups, b, "/"));
  if (blocked("search").length) add("high", `Search and AI assistants blocked: ${blocked("search").join(", ")}`, "/robots.txt", "Remove the Disallow for these bots");
  if (!/^\s*sitemap\s*:/im.test(rb.body) && (await get(origin + "/sitemap.xml", "HEAD")).status !== 200) add("low", "No sitemap found", "/sitemap.xml", "Publish one and name it in robots.txt");
  if (home.startsWith("http:")) add("high", "Site is not on https", home, "Turn on a certificate and redirect");
  const out = [], seen = new Set([home]), queue = [home], from = new Map(); let skipped = 0;
  while (queue.length && out.length < pages && !late()) {
    const u = queue.shift(); if (!allowed(groups, "SilvaSiteCheck", path(u))) { skipped++; continue; }
    const r = u === home ? first : (await nap(), await get(u)); if (r.status !== 200 || !/html/.test(r.type)) continue;
    const p = readPage(r.body, r.url); out.push(p); const w = path(r.url), noindex = /noindex|none/i.test(p.robots + r.xrobots);
    if (noindex) add(u === home ? "high" : "low", "Page told search engines to stay away (noindex)", w, "Remove noindex if this page should be found");
    if (!p.title) add("high", "No page title", w, "Write one, 50 to 60 characters");
    if (!p.description) add("medium", "No meta description", w, "Write one, up to 155 characters");
    if (!p.canonical) add("low", "No canonical link", w, "Add one with the full address");
    else { try { if (new URL(p.canonical, r.url).origin !== origin) add("high", "Canonical points at another site", w, `Now ${p.canonical}`); else if (!/^https?:/i.test(p.canonical)) add("low", "Canonical is a relative link", w, "Use the full address"); } catch { add("medium", "Canonical is not a valid link", w, "Use the full address"); } }
    if (!p.ogImage) add("medium", "No share image, so links look blank on WhatsApp and Instagram", w, "Add og:image, 1200x630"); else if (!/^https?:/i.test(p.ogImage)) add("medium", "Share image is a relative link, so apps can't load it", w, "Use the full address");
    if (!p.viewport) add("high", "Not set up for phones (no viewport)", w, "Add the viewport tag");
    if (p.h1 !== 1) add("low", `${p.h1} main headings (h1)`, w, "Use exactly one");
    if (p.noAlt) add("low", `${p.noAlt} images with no alt text`, w, "Describe each image, or alt=\"\" if decorative");
    if (p.words < 60) add(u === home ? "high" : "medium", `Only ${p.words} words without JavaScript, so AI assistants may see an empty page`, w, "Render the text on the server");
    if (p.types.includes("INVALID")) add("medium", "Structured data is broken JSON", w, "Fix the JSON-LD block");
    for (const l of p.links) { if (!from.has(l)) from.set(l, w); if (new URL(l).origin === origin && !seen.has(l) && !/\.(pdf|jpe?g|png|webp|gif|svg|zip|mp4)$/i.test(new URL(l).pathname)) { seen.add(l); queue.push(l); } }
  }
  if (out.length && !out.some((p) => p.types.some((t) => /Organization|Business|Store|Restaurant|Person|Salon|Service|Dentist|Cafe|Barber/i.test(t)))) add("medium", "Nothing tells Google or AI who the business is (no Organization or LocalBusiness data)", "/", "Add LocalBusiness JSON-LD with name, address, phone, hours");
  let checked = 0; const unknown = [];
  for (const [l, w] of [...from].slice(0, links)) {
    if (late()) break;
    if (new URL(l).origin === origin && !allowed(groups, "SilvaSiteCheck", path(l))) { skipped++; continue; }
    await nap(); checked++; let r = await get(l, "HEAD"); if (r.status !== 200) r = await get(l);
    if (r.error === "ENOTFOUND" || r.error === "REDIRECT_LOOP" || r.status === 404 || r.status === 410 || (r.status >= 500 && !BLOCKED.has(r.status))) add("high", `Broken link (${r.error || r.status}): ${l}`, w, "Fix or remove it");
    else if (BLOCKED.has(r.status)) unknown.push(l);
    if (r.hops.length > 1) add("low", `Link goes through ${r.hops.length} redirects: ${l}`, w, `Link straight to ${r.url}`);
  }
  const rank = { high: 0, medium: 1, low: 2 }; issues.sort((a, b) => rank[a.level] - rank[b.level]);
  return { url: home, reached: true, ranOutOfTime: late(), pages: out, issues, linksChecked: checked, linksFound: from.size, linksUnknown: unknown, skippedByRobots: skipped, trainingBotsBlocked: blocked("training"), llmsTxt: (await get(origin + "/llms.txt", "HEAD")).status === 200 };
}
export function report(r) {
  if (!r.reached) return `COULD NOT CHECK ${r.url}: ${r.error || "HTTP " + r.status}. This says nothing about the site's quality.`;
  const by = new Map(); for (const i of r.issues) { const k = `${i.level}|${i.what}`; by.set(k, { ...i, n: (by.get(k)?.n || 0) + 1 }); }
  const n = (l) => r.issues.filter((i) => i.level === l).length;
  return [`${r.url}: ${n("high")} high, ${n("medium")} medium, ${n("low")} low`, `Read ${r.pages.length} pages, tested ${r.linksChecked} of ${r.linksFound} links${r.skippedByRobots ? `, skipped ${r.skippedByRobots} that robots.txt disallows` : ""}${r.ranOutOfTime ? ". Slow site, stopped early, so this is partial" : ""}`, "",
    ...[...by.values()].map((i) => `[${i.level}] ${i.what}${i.n > 1 ? ` (${i.n} pages)` : ` (${i.where})`}. Fix: ${i.fix}`),
    ...(r.linksUnknown.length ? ["", `${r.linksUnknown.length} links refused the check, open them by hand: ${r.linksUnknown.slice(0, 5).join(" ")}`] : []),
    ...(r.trainingBotsBlocked.length ? ["", `AI training bots blocked: ${r.trainingBotsBlocked.join(", ")}. Owner's choice, not a fault.`] : [])].join("\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const url = process.argv[2], i = process.argv.indexOf("--pages");
  if (!url || url.startsWith("--")) { console.error("usage: sitecheck.mjs <url> [--pages 15] [--json]"); process.exit(1); }
  const r = await check(/^https?:/.test(url) ? url : "https://" + url, { pages: i > 0 ? Number(process.argv[i + 1]) : 15 });
  console.log(process.argv.includes("--json") ? JSON.stringify(r, null, 1) : report(r)); process.exit(r.reached ? 0 : 2);
}
