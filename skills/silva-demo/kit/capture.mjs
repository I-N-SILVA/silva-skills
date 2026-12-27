#!/usr/bin/env node
// Real screen footage of a live web app: system Chrome, CDP screencast at 3x, real taps.
//   node capture.mjs [clipId]  ->  footage/<clipId>.mp4 (30fps H.264, 1170x2532) + footage/<clipId>.json
// The JSON logs every tap ({t, x, y} in footage pixels, t in seconds from the first frame)
// so the composition's virtual camera can push in exactly where the finger lands.
// Frames arrive only on repaint, each timestamped; ffmpeg concat holds each for its real duration.
import { createRequire } from "node:module";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const HERE = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(join(homedir(), "mission-control") + "/")("playwright");
const BASE = "http://localhost:5173";
const DPR = 3;

// Steps starting with "_" run before recording starts (setup, never on camera).
// wait ms | scroll by px over ms | tap {role,name}|text|css | jump css
const MC = "http://localhost:4321";
const CLIPS = {
  // Mission Control: the morning gate. Writes are blocked and approvals come from a fictional fixture.
  "mc-overview": {
    url: `${MC}/`, scheme: "dark", safe: true,
    fixtures: { "/api/approvals": "fixtures/mc-approvals.json" },
    steps: [["_wait", 2500], ["wait", 2600], ["tap", { text: "Start deciding" }], ["wait", 250]],
  },
  "mc-inbox": {
    url: `${MC}/inbox`, scheme: "dark", safe: true,
    fixtures: { "/api/approvals": "fixtures/mc-approvals.json" },
    steps: [["_wait", 6000], ["wait", 1500], ["scroll", 260, 1100], ["wait", 1500],
            ["tap", { role: "button", name: "Approve", exact: true }], ["wait", 2200]],
  },
  // Sofia: a guest with a gluten allergy filters the menu at table 4.
  "snaqr-allergy": {
    url: `${BASE}/m/showcase-london?t=4`,
    steps: [
      ["_tap", { role: "button", name: "No", exact: true }], ["_wait", 600],
      ["wait", 1800],
      ["scroll", 330, 1300], ["wait", 700],
      ["tap", { role: "button", name: "Allergies" }], ["wait", 1700],
      ["tap", { text: "Cereals containing gluten" }], ["wait", 1300],
      ["tap", { role: "button", name: /Show \d+ of \d+ dishes/ }], ["wait", 1300],
      ["scroll", 900, 2600], ["wait", 700],
      ["scroll", 700, 2000], ["wait", 1200],
    ],
  },
};

const TAP_CSS = `.__tap{position:fixed;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:rgba(255,255,255,.35);border:3px solid rgba(255,255,255,.95);box-shadow:0 0 0 2px rgba(0,0,0,.25);pointer-events:none;z-index:2147483647;animation:__tap .6s ease-out forwards}@keyframes __tap{from{transform:scale(.5);opacity:1}to{transform:scale(1.6);opacity:0}}`;

function locate(p, sel) {
  if (sel.role) return p.getByRole(sel.role, { name: sel.name, exact: !!sel.exact }).first();
  if (sel.text) return p.getByText(sel.text).first();
  return p.locator(sel).first();
}

async function run(id, clip) {
  const dir = join(HERE, "footage", "_frames", id);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ channel: "chrome" });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true, colorScheme: clip.scheme || "light" });
  if (clip.safe) {
    // hard safety for apps with real side effects: no write ever reaches the server,
    // and listed endpoints are answered from fictional fixtures instead of real data
    const { readFileSync } = await import("node:fs");
    await ctx.route("**/*", (r) => {
      const req = r.request(), u = new URL(req.url());
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method())) return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' });
      const fx = clip.fixtures?.[u.pathname];
      if (fx) return r.fulfill({ status: 200, contentType: "application/json", body: readFileSync(join(HERE, fx), "utf8") });
      return r.continue();
    });
  }
  const p = await ctx.newPage();
  await p.goto(clip.url, { waitUntil: clip.safe ? "domcontentloaded" : "networkidle", timeout: 45000 });
  await p.addStyleTag({ content: TAP_CSS + "html{scroll-behavior:auto!important}" });
  await p.waitForTimeout(1200);

  const frames = [], taps = []; let cdp, recording = false;
  const start = async () => {
    cdp = await ctx.newCDPSession(p);
    cdp.on("Page.screencastFrame", (f) => {
      frames.push({ ts: f.metadata.timestamp, data: f.data });
      cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 390 * DPR, maxHeight: 844 * DPR, everyNthFrame: 1 });
    recording = true;
  };
  for (const [kind, a, c] of clip.steps) {
    const pre = kind.startsWith("_"), k = kind.replace(/^_/, "");
    if (!pre && !recording) await start();
    if (k === "wait") await p.waitForTimeout(a);
    if (k === "scroll") await p.evaluate(([by, ms]) => new Promise((res) => {
      const from = scrollY, s = performance.now(), e = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      const f = (n) => { const q = Math.min(1, (n - s) / ms); scrollTo(0, from + by * e(q)); q < 1 ? requestAnimationFrame(f) : res(); };
      requestAnimationFrame(f);
    }), [a, c]);
    if (k === "tap") {
      const loc = locate(p, a);
      await loc.waitFor({ state: "visible", timeout: 8000 });
      const box = await loc.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      if (!pre) {
        await p.evaluate(([x, y]) => { const d = document.createElement("div"); d.className = "__tap"; d.style.left = x + "px"; d.style.top = y + "px"; document.body.appendChild(d); setTimeout(() => d.remove(), 800); }, [x, y]);
        taps.push({ wall: Date.now() / 1000, x: Math.round(x * DPR), y: Math.round(y * DPR), what: String(a.name || a.text || a) });
        await p.waitForTimeout(140); // let the ring show before the UI reacts
      }
      await p.touchscreen.tap(x, y);
    }
  }
  await p.waitForTimeout(200);
  await cdp.send("Page.stopScreencast");
  await b.close();
  if (!frames.length) throw new Error("no frames");

  const list = [];
  frames.forEach((f, i) => {
    const file = `${String(i).padStart(5, "0")}.jpg`;
    writeFileSync(join(dir, file), Buffer.from(f.data, "base64"));
    const next = frames[i + 1]?.ts ?? f.ts + 0.2;
    list.push(`file '${file}'`, `duration ${Math.max(0.001, next - f.ts).toFixed(4)}`);
  });
  list.push(`file '${String(frames.length - 1).padStart(5, "0")}.jpg'`);
  writeFileSync(join(dir, "list.txt"), list.join("\n"));
  const out = join(HERE, "footage", id + ".mp4");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"),
    "-vf", `fps=30,scale=${390 * DPR}:${844 * DPR}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-crf", "15", "-preset", "slow", "-movflags", "+faststart", out]);
  const dur = +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]).toString().trim();
  const t0 = frames[0].ts;
  const log = { w: 390 * DPR, h: 844 * DPR, duration: dur, taps: taps.map(({ wall, ...r }) => ({ t: +(wall - t0).toFixed(2), ...r })) };
  writeFileSync(join(HERE, "footage", id + ".json"), JSON.stringify(log, null, 2));
  console.log("ok", id, frames.length, "frames", dur + "s", JSON.stringify(log.taps));
}

const want = process.argv[2] ? [process.argv[2]] : Object.keys(CLIPS);
for (const id of want) { try { await run(id, CLIPS[id]); } catch (e) { console.log("FAIL", id, e.message.slice(0, 300)); } }
