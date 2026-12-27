#!/usr/bin/env node
// Turns researched signals into a ranked shortlist. No network, sends nothing.
//   node rank.mjs prospects.json [--days 90] [--seen seen.json] [--out folder]
// Scoring weights and evidence caps adapted from Kappaemme-git/codex-first-customer-finder-skill (MIT).
import { existsSync, mkdirSync, readFileSync, writeFileSync, realpathSync } from "node:fs";
import { join } from "node:path"; import { pathToFileURL } from "node:url";

const WEIGHT = { pain: 25, fit: 25, timing: 20, reach: 15, evidence: 15 };
const isUrl = (u) => { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } };
const words = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !["ltd", "limited", "the", "and", "co", "uk", "llc", "inc"].includes(w));
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const SHARED = /(facebook|instagram|linkedin|google|reddit|x|twitter|github|tiktok|youtube|linktr|threads)\.\w+$/;
const dist = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 0; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1])); return d[a.length][b.length]; };
/** Same site, or nearly the same name in the same town. Different towns are different customers. */
export function same(a, b) {
  const h = host(a.url); if (h && h === host(b.url) && !SHARED.test(h)) return true;
  const x = words(a.name).join(""), y = words(b.name).join(""); if (!x || !y) return false;
  const town = words(a.town).join("") === words(b.town).join("");
  return town && (x === y || (Math.min(x.length, y.length) >= 8 && dist(x, y) <= 2));
}
export function rank(list, { today = new Date().toISOString().slice(0, 10), days = 0, seen = [] } = {}) {
  const kept = [], out = []; const drop = (p, why) => out.push({ name: p.name || "(no name)", why });
  for (const p of list) {
    const s = { ...p.scores }, notes = [];
    if (!p.name) { drop(p, "no name"); continue; }
    if (p.minors) { drop(p, "serves under 18s, never contact"); continue; }
    if (p.resolved) { drop(p, "already solved it"); continue; }
    if (!p.signal || !isUrl(p.signalUrl)) { drop(p, "no public signal with a link, so it's a guess"); continue; }
    if (!p.opened) { drop(p, "source was never opened, only seen in search results"); continue; }
    const bad = Object.keys(WEIGHT).filter((k) => !(Number.isFinite(s[k]) && s[k] >= 0 && s[k] <= 5)); if (bad.length) { drop(p, `scores missing or not 0 to 5: ${bad.join(", ")}`); continue; }
    const age = /^\d{4}-\d\d-\d\d$/.test(p.signalDate || "") ? Math.round((Date.parse(today) - Date.parse(p.signalDate)) / 864e5) : null;
    if (age !== null && age < 0) { drop(p, "signal date is in the future"); continue; }
    if (days && (age === null || age >= days)) { drop(p, age === null ? "no date, and you asked for recent only" : `signal is ${age} days old`); continue; }
    if (age === null && s.timing > 2) { s.timing = 2; notes.push("no date on the signal"); }
    if (!isUrl(p.contactUrl) && s.reach > 1) { s.reach = 1; notes.push("no public contact route found"); }
    if (seen.some((x) => same(x, p))) { drop(p, "already contacted or rejected"); continue; }
    const score = Math.round(Object.entries(WEIGHT).reduce((n, [k, w]) => n + (s[k] / 5) * w, 0));
    if (score < 50) { drop(p, `score ${score}, under 50`); continue; }
    const item = { ...p, scores: s, score, age, notes }, twin = kept.findIndex((k) => same(k, item));
    if (twin >= 0) { const [win, lose] = kept[twin].score >= score ? [kept[twin], item] : [item, kept[twin]]; kept[twin] = win; drop(lose, `same business as ${win.name}`); continue; }
    kept.push(item);
  }
  return { kept: kept.sort((a, b) => b.score - a.score), out };
}
const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }; // a leading = would run as a formula in Sheets
export const csv = (k) => ["Rank,Score,Name,Town,Signal,Signal Date,Signal URL,Contact URL,Opener,Caution", ...k.map((p, i) => [i + 1, p.score, p.name, p.town, p.signal, p.signalDate, p.signalUrl, p.contactUrl, p.opener, [p.caution, ...p.notes].filter(Boolean).join("; ")].map(cell).join(","))].join("\n") + "\n";
export const md = ({ kept, out }) => [`# First customers: ${kept.length} worth a message`, "", "Potential customers based on public signals. None has said they want to buy. Nothing was sent.", "",
  ...kept.flatMap((p, i) => [`## ${i + 1}. ${p.name} (${p.score})`, `- Why now: ${p.signal} ([source](${p.signalUrl}), ${p.signalDate || "no date"})`, `- Reach them: ${isUrl(p.contactUrl) ? p.contactUrl : "no public route found"}`, ...(p.opener ? [`- Opener: ${p.opener}`] : []), ...([p.caution, ...p.notes].filter(Boolean).length ? [`- Careful: ${[p.caution, ...p.notes].filter(Boolean).join("; ")}`] : []), ""]),
  ...(out.length ? ["## Left out", ...out.map((o) => `- ${o.name}: ${o.why}`)] : [])].join("\n") + "\n";
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; }, f = process.argv[2];
  if (!f || f.startsWith("--")) { console.error("usage: rank.mjs prospects.json [--days 90] [--seen seen.json] [--out folder]"); process.exit(1); }
  const read = (p) => JSON.parse(readFileSync(p, "utf8")), sf = arg("seen"), r = rank(read(f), { days: Number(arg("days") || 0), seen: sf && existsSync(sf) ? read(sf) : [] });
  const dir = arg("out"); if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "shortlist.md"), md(r)); writeFileSync(join(dir, "shortlist.csv"), csv(r.kept)); console.log(`${r.kept.length} kept, ${r.out.length} left out: ${dir}`); } else console.log(md(r));
}
