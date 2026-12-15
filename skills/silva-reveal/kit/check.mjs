#!/usr/bin/env node
// The Look gate. Run before every render. Exit 1 on any error, so an agent cannot skip it quietly.
//
//   node check.mjs reveal.html                      landscape: QA report + contact sheet
//   node check.mjs reveal.html --format all         every format
//   node check.mjs reveal.html --no-sheet           report only
//
// What it checks, per timed element, at the moment it is fully settled:
//   copy      em dashes, banned slop phrases (slop.json), numbers on screen with no data-source
//             (years and zero-padded step labels like 01 are not claims; [data-quoted] text is exempt)
//   reading   a line meant to be read stays settled for >= 0.3s per word + 0.4s
//   layout    off-stage, inside the 48px edge margin, overlapping another text block, clipped overflow
//   vertical  readable text between 13% and 80% height, clear of the right 140px in the lower half
//   contrast  WCAG ratio vs the nearest painted background (4.5 body, 3 for 40px+)
// Then it shoots every scene's peak frame (most on screen) and a mid-entrance frame into one contact sheet.
import { readFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { args, formatsFrom, openReveal, outDir } from "./lib/browser.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SLOP = JSON.parse(readFileSync(join(HERE, "slop.json"), "utf8"));
const a = args(process.argv.slice(2));
const file = a._[0];
if (!file) { console.error("usage: check.mjs <reveal.html> [--format landscape|vertical|square|all] [--no-sheet] [--out dir]"); process.exit(2); }
const out = outDir(file, a.out);
mkdirSync(out, { recursive: true });
const name = basename(file).replace(/\.html?$/, "");
const fmt = (t) => `${t.toFixed(2)}s`;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const phraseRes = SLOP.phrases.map((p) => [p, new RegExp(`(^|[^a-z])${esc(p.toLowerCase())}($|[^a-z])`, "i")]);

let totalErrors = 0;

for (const format of formatsFrom(a.format, file)) {
  const r = await openReveal(file, format);
  const tl = await r.page.evaluate(() => window.__reveal.timeline());
  const issues = [];
  const add = (level, where, msg) => issues.push({ level, where, msg });
  const where = (it) => `scene ${it.scene + 1} "${(tl.scenes[it.scene].label || "").slice(0, 24)}" · ${it.move} "${it.text.slice(0, 38)}${it.text.length > 38 ? "…" : ""}"`;

  // ---- structure -----------------------------------------------------------------------------
  if (tl.duration < 8) add("warn", "timeline", `only ${fmt(tl.duration)} long; a reveal under 8s rarely lands`);
  if (tl.duration > 90) add("warn", "timeline", `${fmt(tl.duration)} long; split it, feeds drop off after 60s`);
  const sc = [...tl.scenes].sort((x, y) => x.at - y.at);
  for (let i = 1; i < sc.length; i++) {
    const gap = sc[i].at - (sc[i - 1].at + sc[i - 1].dur);
    if (gap > 0.01) add("error", `scene ${sc[i].i + 1}`, `${fmt(gap)} of empty frames before it`);
    if (gap < -0.01) add("error", `scene ${sc[i].i + 1}`, `overlaps the previous scene by ${fmt(-gap)}; scenes must not overlap`);
  }
  for (const e of r.errors) add("error", "page", e);

  // ---- copy ----------------------------------------------------------------------------------
  const allText = await r.page.evaluate(() => {
    const st = document.querySelector(".stage");
    const w = document.createTreeWalker(st, NodeFilter.SHOW_TEXT);
    const out = [];
    let n;
    while ((n = w.nextNode())) {
      if (n.parentElement.closest("[data-quoted]")) continue;
      const s = n.textContent.replace(/\s+/g, " ").trim();
      if (s) out.push(s);
    }
    return out;
  });
  for (const it of tl.items) if (it.move === "type" && it.text && !it.quoted) allText.push(it.text);
  const joined = allText.join(" \n ");
  for (const [mark, why] of Object.entries(SLOP.punctuation)) if (joined.includes(mark)) add("error", "copy", `contains ${why}: "${allText.find((s) => s.includes(mark)).slice(0, 60)}"`);
  { const ph = allText.find((x) => /\{\{[A-Z0-9_]+\}\}/.test(x)); if (ph) add("error", "copy", `unfilled template placeholder: "${ph.slice(0, 60)}"`); }
  for (const [p, re] of phraseRes) { const hit = allText.find((s) => re.test(s)); if (hit) add("error", "copy", `slop phrase "${p}" in "${hit.slice(0, 60)}"`); }
  for (const it of tl.items) {
    if (it.decorative || !it.text) continue;
    const hasNumber = it.move === "count" || /\d/.test(it.text.replace(/\{\{[A-Z0-9_]+\}\}/g, "").replace(/\b(19|20)\d\d\b/g, "").replace(/\b0\d\b/g, ""));
    if (hasNumber && !it.source) add("error", where(it), `a number on screen with no data-source. Cite it, mark the UI data-source="illustrative", or cut it`);
  }

  // ---- reading time --------------------------------------------------------------------------
  for (const it of tl.items) {
    if (it.decorative || it.words < 2) continue;
    const need = it.words * 0.3 + 0.4;
    const have = it.leavesAt - it.settledAt;
    if (have < need) add("error", where(it), `readable for ${fmt(have)}, needs ${fmt(need)} for ${it.words} words`);
  }

  // ---- layout + contrast, sampled when each element is settled ---------------------------------
  const sampleTimes = [...new Set(tl.items.filter((it) => (it.text || it.container) && !it.decorative)
    .map((it) => +Math.min(it.settledAt + 0.05, it.leavesAt - 0.02).toFixed(3)))].sort((x, y) => x - y);
  const seen = new Set();
  for (const t of sampleTimes) {
    await r.seek(t);
    const boxes = await r.page.evaluate(({ W, H, vertical }) => {
      const parse = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 1]; };
      const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if ((c[3] ?? 1) > 0.5 && getComputedStyle(e).backgroundColor !== "rgba(0, 0, 0, 0)") return c; } return parse(getComputedStyle(document.querySelector(".stage")).backgroundColor); };
      const visible = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || +s.opacity < 0.98) return false; } return true; };
      const res = [];
      for (const el of document.querySelectorAll("[data-reveal-id]")) {
        if (!visible(el) || el.closest("[data-decor]")) continue;
        const text = (el.textContent || "").trim();
        if (!text) continue;
        const own = [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) ||
          [...el.querySelectorAll("*")].some((c) => c.closest("[data-move]") === el && [...c.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()));
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const cs = getComputedStyle(el);
        const fg = parse(cs.color);
        const transparentText = (fg[3] ?? 1) < 0.1 || cs.webkitTextFillColor === "rgba(0, 0, 0, 0)";
        const bg = bgOf(el);
        const L1 = lum(fg), L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        res.push({
          id: +el.dataset.revealId, x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height,
          fontSize: parseFloat(cs.fontSize), ratio: transparentText ? null : ratio,
          clipped: el.scrollWidth > el.clientWidth + 2 && cs.overflow !== "visible",
          inScreen: !!el.closest(".r-screen"), own,
        });
      }
      return res;
    }, { W: r.w, H: r.h, vertical: format === "vertical" });

    for (const bx of boxes) {
      const it = tl.items[bx.id];
      if (!it || it.decorative) continue;
      const key = (k) => { const s = `${bx.id}:${k}`; if (seen.has(s)) return false; seen.add(s); return true; };
      if ((bx.x < -1 || bx.y < -1 || bx.r > r.w + 1 || bx.b > r.h + 1) && key("off")) add("error", where(it), `runs off the ${format} frame at ${fmt(t)}`);
      else if ((bx.x < 48 || bx.y < 48 || bx.r > r.w - 48 || bx.b > r.h - 48) && !bx.inScreen && key("edge")) add("warn", where(it), `inside the 48px edge margin at ${fmt(t)}`);
      if (format === "vertical" && !bx.inScreen && it.words >= 2) {
        if ((bx.y < r.h * 0.13 || bx.b > r.h * 0.8) && key("band")) add("error", where(it), `outside the readable band (13%-80% height); platform UI covers it`);
        if (bx.r > r.w - 140 && bx.b > r.h * 0.5 && key("rail")) add("warn", where(it), `under the like/comment rail (right 140px, lower half)`);
      }
      if (!bx.own) continue; // a container: its children are checked on their own
      if (bx.clipped && key("clip")) add("error", where(it), `text is clipped by its box at ${fmt(t)}`);
      if (bx.ratio !== null && !bx.inScreen) {
        const need = bx.fontSize >= 40 ? 3 : 4.5;
        if (bx.ratio < need && key("contrast")) add("error", where(it), `contrast ${bx.ratio.toFixed(2)}:1, needs ${need}:1`);
      }
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const p = boxes[i], q = boxes[j];
      if (p.inScreen || q.inScreen || !p.own || !q.own) continue;
      const ix = Math.max(0, Math.min(p.r, q.r) - Math.max(p.x, q.x));
      const iy = Math.max(0, Math.min(p.b, q.b) - Math.max(p.y, q.y));
      const area = ix * iy;
      const contained = (p.x <= q.x && p.r >= q.r && p.y <= q.y && p.b >= q.b) || (q.x <= p.x && q.r >= p.r && q.y <= p.y && q.b >= p.b);
      if (area > 0.08 * Math.min(p.w * p.h, q.w * q.h) && !contained) {
        const s = `ov:${Math.min(p.id, q.id)}:${Math.max(p.id, q.id)}`;
        if (!seen.has(s)) { seen.add(s); add("error", where(tl.items[p.id]), `overlaps "${tl.items[q.id].text.slice(0, 30)}" at ${fmt(t)}`); }
      }
    }
  }

  // ---- contact sheet -------------------------------------------------------------------------
  let sheet = null;
  if (!a["no-sheet"]) {
    const shots = [];
    for (const s of sc) {
      const items = tl.items.filter((it) => it.scene === s.i);
      // "peak": the settle time with the most elements on screen at once (not simply the last one to land).
      let peak = s.at + s.dur / 2, best = -1;
      for (const it of items) {
        const t = Math.min(it.settledAt + 0.05, s.at + s.dur - 0.05);
        const n = items.filter((o) => o.settledAt <= t && o.leavesAt > t).length;
        if (n > best) { best = n; peak = t; }
      }
      // "in-flight": mid-entrance, where overlaps and jumpy layouts actually show.
      const firsts = items.map((it) => it.settledAt - 0.35).filter((t) => t > s.at);
      const flight = firsts.length ? Math.min(s.at + s.dur - 0.05, firsts.sort((x, y) => x - y)[Math.floor(firsts.length / 2)]) : s.at + 0.3;
      shots.push([peak, `${s.i + 1} peak`], [flight, `${s.i + 1} in-flight`]);
    }
    const tmp = join(out, `.sheet-${format}`);
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    for (let k = 0; k < shots.length; k++) {
      const [t, label] = shots[k];
      await r.seek(t);
      await r.page.evaluate((lbl) => {
        const d = document.createElement("div");
        d.id = "__lbl";
        d.textContent = lbl;
        d.style.cssText = "position:fixed;left:16px;top:16px;z-index:9999;font:600 34px/1 ui-monospace,monospace;color:#fff;background:#000c;padding:10px 14px;border-radius:8px";
        document.body.appendChild(d);
      }, `${label} · ${fmt(t)}`);
      await r.page.screenshot({ path: join(tmp, `${String(k).padStart(3, "0")}.jpg`), type: "jpeg", quality: 85 });
      await r.page.evaluate(() => document.getElementById("__lbl")?.remove());
    }
    const cols = format === "vertical" ? 6 : 4;
    const rows = Math.ceil(shots.length / cols);
    const cell = format === "vertical" ? "320:-2" : "480:-2";
    sheet = join(out, `${name}-${format}-sheet.jpg`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "1", "-i", join(tmp, "%03d.jpg"),
      "-vf", `scale=${cell},pad=iw+8:ih+8:4:4:color=0x222222,tile=${cols}x${rows}:color=0x222222`, "-frames:v", "1", "-q:v", "3", sheet]);
    rmSync(tmp, { recursive: true, force: true });
  }
  await r.browser.close();

  // ---- report --------------------------------------------------------------------------------
  const errors = issues.filter((i) => i.level === "error");
  const warns = issues.filter((i) => i.level === "warn");
  totalErrors += errors.length;
  const lines = [`# ${name} · ${format} · ${fmt(tl.duration)} · ${tl.scenes.length} scenes · ${tl.items.length} timed elements`, ""];
  lines.push(errors.length ? `**${errors.length} error(s), fix before render**` : "**No errors.** Look at the sheet anyway: this script cannot judge taste.", "");
  for (const i of [...errors, ...warns]) lines.push(`- ${i.level === "error" ? "ERROR" : "warn "} ${i.where}: ${i.msg}`);
  if (sheet) lines.push("", `Contact sheet: ${sheet}`);
  const report = lines.join("\n");
  writeFileSync(join(out, `${name}-${format}-check.md`), report + "\n");
  console.log(report + "\n");
}
process.exit(totalErrors ? 1 : 0);
