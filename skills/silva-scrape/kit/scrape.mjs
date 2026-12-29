#!/usr/bin/env node
// One front door for all of Ian's scraping. Everything here is free and runs on this Mac. Never touches Apify.
//   node scrape.mjs help
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(realpathSync(fileURLToPath(import.meta.url)));
const PANEL = process.env.AGENCY_PANEL || join(homedir(), "ai-agency/control-panel");
const LAB = process.env.SCRAPLING_LAB || join(homedir(), "scrapling-lab");
const MC = process.env.MISSION_CONTROL || join(homedir(), "mission-control");
const MAPS = join(HERE, "../../silva-maps-local/kit/maps.mjs");
const PATH = [join(homedir(), ".orbstack/bin"), "/usr/local/bin", "/opt/homebrew/bin", process.env.PATH].join(":");

const HELP = `scrape: free, on this Mac

  maps  --where "Whitstable, Kent, England" --what "barbers; cafes" [--emails] [--depth 5] [--out f.json]
        businesses from Google Maps for one place
  town  [--limit 5] [--market us] [--county "Kent"]
        the next towns on the list, saved into ai-agency/leads, exports rebuilt after
  site  <url>
        emails, phones and socials from one business website
  lab   <scraper> [args]
        the Scrapling lab (football squads, Pinterest, trends). "lab" alone lists them
  check [--live]
        is everything working? --live also scrapes one small real search`;

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const JUNK = /\.(png|jpe?g|webp|gif|svg|css|js)$|sentry|wixpress|@(example|domain|email|yourdomain)\.|@\d+x|^(user|name|your|you|example)@/i;
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, "&");
const uniq = (a) => [...new Set(a)];

/** Contact details in one page of HTML. */
export function contacts(html) {
  const h = decode(html);
  const hrefs = [...h.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1].trim());
  const shown = h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ");
  return {
    title: (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/\s+/g, " ").trim(),
    emails: uniq((shown.match(EMAIL) || []).map((e) => e.toLowerCase()).filter((e) => !JUNK.test(e))),
    phones: uniq(hrefs.filter((x) => /^tel:/i.test(x)).map((x) => decodeURIComponent(x.slice(4)).replace(/[^\d+]/g, "")).filter((x) => x.length > 6)),
    socials: uniq(hrefs.filter((x) => /^https?:\/\/(www\.)?(instagram|facebook|linkedin|tiktok)\.com\/./i.test(x) && !/sharer|\/share|\/tr\?/i.test(x))),
    links: hrefs,
  };
}
async function get(url) {
  const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15_000), headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36", accept: "text/html" } });
  if ([401, 403, 429, 503].includes(r.status)) throw new Error(`the site said no (${r.status}). Leave it, or open it by hand`);
  if (!r.ok) throw new Error(`the site answered ${r.status}`);
  if (!/html/.test(r.headers.get("content-type") || "")) throw new Error("that is not a web page");
  return { url: r.url, html: (await r.text()).slice(0, 2_000_000) };
}
/** Home page, then up to three contact or about pages it links to. */
export async function site(input) {
  const home = await get(/^https?:/i.test(input) ? input : `https://${input}`), first = contacts(home.html), origin = new URL(home.url).origin;
  const more = uniq(first.links.filter((l) => /contact|about|find-us/i.test(l)).map((l) => { try { return new URL(l, home.url).href.split("#")[0]; } catch { return ""; } }).filter((l) => l.startsWith(origin) && l !== home.url)).slice(0, 3);
  const pages = [first];
  for (const u of more) try { pages.push(contacts((await get(u)).html)); } catch { /* one missing page is fine */ }
  const all = (k) => uniq(pages.flatMap((p) => p[k]));
  return { url: home.url, title: first.title, emails: all("emails"), phones: all("phones"), socials: all("socials"), pagesRead: pages.length };
}

const run = (cmd, args, o = {}) => spawnSync(cmd, args, { stdio: "inherit", env: { ...process.env, PATH }, ...o }).status ?? 1;
const quiet = (cmd, args, o = {}) => spawnSync(cmd, args, { encoding: "utf8", timeout: 30_000, env: { ...process.env, PATH }, ...o });

async function check(live) {
  const rows = [], add = (ok, what, note = "") => rows.push({ ok, what, note });
  const step = async (what, fn) => { try { add(true, what, await fn()); } catch (e) { add(false, what, e.message); } };
  const need = (v, msg) => { if (!v) throw new Error(msg); return v; };
  await step("OrbStack", () => { need(quiet("docker", ["info"]).status === 0, "not running. Open OrbStack"); return "running"; });
  await step("Maps scraper", async () => { const { IMAGE } = await import(pathToFileURL(MAPS).href); need(quiet("docker", ["image", "inspect", IMAGE]).status === 0, "not downloaded yet. The first maps run fetches it"); return "downloaded"; });
  await step("Website reader", () => { const c = contacts('<a href="tel:0114 496 0000">x</a> hi@shop.co.uk'); need(c.emails[0] === "hi@shop.co.uk" && c.phones[0] === "01144960000", "its own test failed"); return "ok"; });
  await step("Scrapling lab", () => { const r = quiet(join(LAB, ".venv/bin/python"), ["-c", "import lib.fetchers"], { cwd: LAB }); need(r.status === 0, (r.stderr || String(r.error || "no venv")).trim().split("\n").pop()); return "ok"; });
  await step("Town list", () => { const r = quiet(process.execPath, ["scripts/sweep.mjs", "--status"], { cwd: PANEL }); need(r.status === 0, r.stderr.trim().split("\n").pop()); return r.stdout.trim().split("\n").pop(); });
  await step("Free by default", () => { for (const f of ["sweep", "bulk-scrape"]) need(/arg\("engine", "local"\)/.test(readFileSync(join(PANEL, `scripts/${f}.mjs`), "utf8")), `${f}.mjs would spend Apify money`); return "sweep and bulk both use this Mac"; });
  await step("Exports", () => {
    const leads = join(PANEL, "../leads"), src = join(leads, "sweep-england.csv");
    for (const f of ["call-list-no-site.csv", "email-ready-leads.csv"]) { const p = join(leads, "exports", f); need(existsSync(p), `${f} is missing. Run: scrape town --refresh-only`); need(statSync(p).mtimeMs >= statSync(src).mtimeMs, `${f} is older than the leads. Run: scrape town --refresh-only`); }
    return "newer than the leads";
  });
  await step("Night sweep", () => {
    need(JSON.parse(readFileSync(join(MC, "routines/maps-sweep-night.json"), "utf8")).enabled, "switched off");
    const f = join(MC, "data/maps-sweep-night.json"); if (!existsSync(f)) return "on, has not run yet";
    const s = JSON.parse(readFileSync(f, "utf8")); need((s.failedNights || 0) < 2, "paused after 2 bad nights"); const h = (Date.now() - Date.parse(s.startedAt || 0)) / 36e5; need(h < 26, `last started ${Math.round(h / 24)} days ago. Read the newest note in MIND/10-Routines/Town-Sweep`); return `on, last start ${s.startedAt || "unknown"}`;
  });
  if (live) await step("Real Maps search", async () => { const { scrapeLocal } = await import(pathToFileURL(MAPS).href), t = Date.now(); const l = await scrapeLocal({ where: "Bakewell, Derbyshire, England", what: ["cafes"], depth: 2, emails: false, minutes: 6 }); return `${l.length} businesses in ${Math.round((Date.now() - t) / 1000)}s`; });
  for (const r of rows) console.log(`${r.ok ? "ok  " : "FAIL"}  ${r.what.padEnd(18)} ${r.note}`);
  const bad = rows.filter((r) => !r.ok).length; console.log(bad ? `\n${bad} to fix.` : "\nAll working."); return bad ? 1 : 0;
}

async function main([cmd, ...rest]) {
  if (cmd === "maps") return run(process.execPath, [MAPS, ...rest]);
  if (cmd === "town") {
    if (rest.includes("apify")) { console.error("This command is free only. For Apify, run sweep.mjs --engine apify by hand."); return 1; }
    if (quiet("pgrep", ["-f", "scripts/sweep.mjs"]).status === 0) { console.error("A town sweep is already running. One at a time, or Google blocks this connection."); return 1; }
    const args = rest.includes("--limit") || rest.includes("--refresh-only") ? rest : [...rest, "--limit", "5"];
    return run(process.execPath, ["scripts/sweep-and-refresh.mjs", ...args], { cwd: PANEL });
  }
  if (cmd === "site") { if (!rest[0]) { console.error("usage: scrape site <url>"); return 1; } try { console.log(JSON.stringify(await site(rest[0]), null, 1)); return 0; } catch (e) { console.error("STOPPED:", e.message); return 1; } }
  if (cmd === "lab") return run(join(LAB, ".venv/bin/python"), ["run.py", ...rest], { cwd: LAB });
  if (cmd === "check") return check(rest.includes("--live"));
  console.log(HELP); return !cmd || cmd === "help" ? 0 : 1;
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exit(await main(process.argv.slice(2)));
