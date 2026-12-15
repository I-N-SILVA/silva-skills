#!/usr/bin/env node
// Render a reveal to MP4, one file per format. Deterministic: frame n is seek(n / fps), nothing else.
//
//   node render.mjs reveal.html                                  landscape, 30fps -> out/reveal-landscape.mp4
//   node render.mjs reveal.html --format all --audio bed.mp3     every format, audio muxed and faded out
//   node render.mjs reveal.html --poster 6.2                     frame 0 becomes the 6.2s frame (thumbnail)
//   node render.mjs reveal.html --from 4 --to 9                  render a slice while iterating
//
// Run check.mjs first. This script renders whatever it is given, including broken layouts.
import { spawn } from "node:child_process";
import { mkdirSync, existsSync } from "node:fs";
import { basename, join } from "node:path";
import { args, formatsFrom, openReveal, outDir } from "./lib/browser.mjs";

const a = args(process.argv.slice(2));
const file = a._[0];
if (!file) { console.error("usage: render.mjs <reveal.html> [--format landscape|vertical|square|all] [--fps 30] [--audio f] [--poster s] [--from s --to s] [--out dir]"); process.exit(2); }
const fps = Number(a.fps || 30);
const out = outDir(file, a.out);
mkdirSync(out, { recursive: true });
const name = basename(file).replace(/\.html?$/, "");

for (const format of formatsFrom(a.format, file)) {
  const r = await openReveal(file, format);
  const from = Number(a.from || 0);
  const to = Math.min(Number(a.to || r.duration), r.duration);
  const frames = Math.round((to - from) * fps);
  const posterAt = a.poster !== undefined && a.poster !== true ? Number(a.poster) : null;
  const dest = join(out, `${name}-${format}.mp4`);

  const ff = ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-"];
  const audio = a.audio && a.audio !== true && existsSync(a.audio) ? a.audio : null;
  if (audio) ff.push("-ss", String(from), "-i", audio);
  ff.push("-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p", "-r", String(fps), "-movflags", "+faststart");
  if (audio) {
    const len = to - from;
    ff.push("-c:a", "aac", "-b:a", "192k", "-af", `afade=t=in:st=0:d=0.3,afade=t=out:st=${Math.max(0, len - 1.2)}:d=1.2`, "-t", String(len));
  }
  ff.push(dest);
  const enc = spawn("ffmpeg", ff, { stdio: ["pipe", "inherit", "inherit"] });
  const encDone = new Promise((ok, bad) => enc.on("close", (c) => (c === 0 ? ok() : bad(new Error(`ffmpeg exited ${c}`)))));

  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    // Frame 0 carries the poster so every platform's thumbnail is a settled frame, not a black one.
    await r.seek(i === 0 && posterAt !== null ? posterAt : from + i / fps);
    const buf = await r.page.screenshot({ type: "png", optimizeForSpeed: true });
    if (!enc.stdin.write(buf)) await new Promise((ok) => enc.stdin.once("drain", ok));
    if (i % fps === 0) process.stdout.write(`\r  ${format} ${String(Math.round((i / frames) * 100)).padStart(3)}%`);
  }
  enc.stdin.end();
  await encDone;
  if (posterAt !== null) {
    await r.seek(posterAt);
    await r.page.screenshot({ path: join(out, `${name}-${format}-poster.jpg`), type: "jpeg", quality: 92 });
  }
  if (r.errors.length) console.log(`\n  ! page errors during render:\n    ${r.errors.slice(0, 5).join("\n    ")}`);
  await r.browser.close();
  console.log(`\r  ${format} done: ${dest}  (${frames} frames, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
