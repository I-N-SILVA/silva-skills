#!/usr/bin/env node
// Google Maps businesses, scraped on this machine for free. Wraps gosom/google-maps-scraper (MIT) in a
// throwaway container pinned by digest, telemetry off, and returns the same fields as our Apify actor.
//
//   node maps.mjs --where "Whitstable, Kent, England" --what "barbers; cafes" [--depth 10] [--emails] [--out leads.json]
//
import { execFile } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// v1.33.0, 24 Dec 2026. To upgrade: read the release notes, change the digest, run the tests and one town.
export const IMAGE = "gosom/google-maps-scraper@sha256:f1ef44b07425902076271de82f26f8912cc63b03ac8f2934ec22ae600ff82cd0";
const PLACEHOLDER = /@(example|domain|email|yourdomain|sentry|wixpress)\.|@.*\.(png|jpe?g|webp|gif|svg)$|^(user|name|your|you|example)@/i;

/** One scraper row to the shape lib/leads.js already reads. */
export function toLead(r, searchTerm = "") {
  const site = /^https?:\/\/(www\.)?google\./i.test(r.web_site || "") ? "" : r.web_site || ""; // a Google search link is not a website
  const emails = (r.emails || []).filter((e) => !PLACEHOLDER.test(e));
  return { name: r.title || "", category: r.category || "", searchTerm, phone: r.phone || "", website: site, emails,
    googleMapsUrl: r.link || "", address: r.address || "", rating: r.review_rating || 0, reviews: r.review_count || 0,
    lat: r.latitude, lng: r.longtitude ?? r.longitude, placeId: r.place_id || r.cid || "", closed: /permanently closed/i.test(r.status || "") };
}
/** Drops closed places and repeats (the same shop shows up under several searches). */
export function dedupe(leads) {
  const seen = new Set();
  return leads.filter((l) => {
    const k = l.placeId || `${l.name.toLowerCase()}|${l.phone.replace(/\D/g, "")}`;
    if (l.closed || !l.name || seen.has(k)) return false;
    seen.add(k); return true;
  });
}
const docker = (args, ms) => new Promise((ok, no) => execFile("docker", args, { timeout: ms, maxBuffer: 1 << 28 }, (e, out, err) => (e ? no(Object.assign(e, { tail: String(err).slice(-600) })) : ok(out))));

export async function scrapeLocal({ where, what, depth = 10, emails = true, concurrency = 2, minutes = 30 }) {
  const dir = mkdtempSync(join(homedir(), ".silva-maps-")), name = dir.split("/").pop().replace(/^\./, "");
  try {
    chmodSync(dir, 0o777); // the container writes as its own user
    writeFileSync(join(dir, "q.txt"), what.map((w, i) => `${w} in ${where} #!#${i}`).join("\n") + "\n");
    const args = ["run", "--rm", "--name", name, "--memory", "3g", "--cpus", "4", "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "-e", "DISABLE_TELEMETRY=1", "-v", `${dir}:/out`, IMAGE,
      "-input", "/out/q.txt", "-results", "/out/r.json", "-json", "-depth", String(depth), "-c", String(concurrency), "-exit-on-inactivity", "1m", ...(emails ? ["-email"] : [])];
    try { await docker(args, minutes * 60_000); }
    catch (e) { await docker(["rm", "-f", name], 20_000).catch(() => {}); throw new Error(`maps scraper stopped: ${e.killed ? `over ${minutes} min` : e.tail || e.message}`); }
    const f = join(dir, "r.json"), rows = existsSync(f) ? readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
    if (!rows.length) throw new Error("0 businesses came back. Google may be blocking this connection: stop, wait a few hours, don't retry in a loop"); // never record an empty town as done
    return dedupe(rows.map((r) => toLead(r, what[Number(r.input_id)] || "")));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
  const where = arg("where"), what = (arg("what", "") || "").split(";").map((s) => s.trim()).filter(Boolean);
  if (!where || !what.length) { console.error('usage: maps.mjs --where "Town, County, England" --what "barbers; cafes" [--depth 10] [--emails] [--out f.json]'); process.exit(1); }
  const t = Date.now(), L = await scrapeLocal({ where, what, depth: Number(arg("depth", 10)), emails: process.argv.includes("--emails") }).catch((e) => { console.error("STOPPED:", e.message); process.exit(1); });
  const out = arg("out"); out ? writeFileSync(out, JSON.stringify(L, null, 1)) : console.log(JSON.stringify(L, null, 1));
  console.error(`${L.length} businesses, ${L.filter((l) => !l.website).length} with no website, ${L.filter((l) => l.emails.length).length} with email, ${Math.round((Date.now() - t) / 1000)}s, $0`);
}
