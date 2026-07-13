#!/usr/bin/env node
/**
 * silva-motion: turn a static image into a living, web-ready ambient video.
 *
 * Pipeline (one command):
 *   1. Generate  - Higgsfield Seedance 2.0, image-to-video, locked camera
 *   2. Loop      - ffmpeg ping-pong (forward then reversed) so the restart
 *                  is invisible; ambient motion simply breathes back
 *   3. Compress  - h264 crf 26, faststart, audio stripped (web delivery)
 *   4. Poster    - first frame extracted as a compressed JPG fallback
 *
 * Requires: `higgsfield` CLI (authenticated) and `ffmpeg` on PATH.
 *
 * Usage:
 *   node animate.mjs --image ./art.png [--prompt "..."] [--out ./motion-out]
 *                    [--name hero] [--duration 8] [--resolution 1080p]
 *                    [--aspect 16:9] [--no-loop]
 *
 *   # Post-process an existing clip (skip generation, costs nothing):
 *   node animate.mjs --video ./raw.mp4 [--out ./motion-out] [--name hero]
 *
 * If --prompt is omitted, a proven ambient template is used. Edit the
 * SCENE-SPECIFIC MOTION line for your image; the framing lines (locked
 * camera, no text) should stay.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const has = (name) => process.argv.includes(`--${name}`);

const image = arg("image");
const existingVideo = arg("video");
const out = arg("out", "./motion-out");
const name = arg("name", "hero");
const duration = arg("duration", "8");
const resolution = arg("resolution", "1080p");
const aspect = arg("aspect", "16:9");
const loop = !has("no-loop");

const DEFAULT_PROMPT = [
  "Locked-off static camera, no camera movement.",
  // SCENE-SPECIFIC MOTION: describe only what should move, gently.
  "The scene is alive with quiet ambient motion: foliage sways softly in a breeze, points of light twinkle and shimmer, glowing elements pulse slowly as if breathing, wisps of atmosphere drift very slowly.",
  "Overall mood: serene, cinematic stillness with living atmospheric detail.",
  "No text, no watermark.",
].join(" ");
const prompt = arg("prompt", DEFAULT_PROMPT);

if (!image && !existingVideo) {
  console.error(
    "Usage: node animate.mjs --image <path> [options], or --video <path> to post-process only.\nRun with --help-prompt to print the ambient prompt template."
  );
  process.exit(1);
}

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { encoding: "utf8", ...opts });
  if (res.status !== 0) {
    throw new Error(
      `${cmd} ${args.slice(0, 3).join(" ")}... failed:\n${res.stderr || res.stdout}`
    );
  }
  return res.stdout;
}

function sizeMB(p) {
  return (statSync(p).size / 1024 / 1024).toFixed(2);
}

async function main() {
  mkdirSync(out, { recursive: true });
  const rawPath = join(out, `${name}-raw.mp4`);

  if (existingVideo) {
    if (!existsSync(existingVideo)) throw new Error(`No such video: ${existingVideo}`);
    run("cp", [existingVideo, rawPath]);
    console.log(`Using existing clip: ${existingVideo}`);
  } else {
    if (!existsSync(image)) throw new Error(`No such image: ${image}`);
    console.log("Generating with Seedance 2.0 (this takes a few minutes)...");
    const stdout = run("higgsfield", [
      "generate", "create", "seedance_2_0",
      "--prompt", prompt,
      "--start-image", image,
      "--aspect_ratio", aspect,
      "--resolution", resolution,
      "--duration", duration,
      "--mode", "std",
      "--generate_audio", "false",
      "--wait", "--wait-timeout", "15m",
    ]);
    const url = stdout.trim().split("\n").filter((l) => l.startsWith("http")).pop();
    if (!url) throw new Error(`No result URL in higgsfield output:\n${stdout}`);
    console.log("Downloading result...");
    run("curl", ["-sf", "-o", rawPath, url]);
  }

  const finalPath = join(out, `${name}.mp4`);
  if (loop) {
    console.log("Building seamless ping-pong loop + web encode...");
    run("ffmpeg", [
      "-y", "-i", rawPath,
      "-filter_complex", "[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v]",
      "-map", "[v]",
      "-c:v", "libx264", "-crf", "26", "-preset", "slow",
      "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart", "-an",
      finalPath,
    ]);
  } else {
    console.log("Web encode (no loop treatment)...");
    run("ffmpeg", [
      "-y", "-i", rawPath,
      "-c:v", "libx264", "-crf", "26", "-preset", "slow",
      "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart", "-an",
      finalPath,
    ]);
  }

  const posterPath = join(out, `${name}-poster.jpg`);
  run("ffmpeg", ["-y", "-i", finalPath, "-frames:v", "1", "-q:v", "3", posterPath]);

  console.log(`\nDone.`);
  console.log(`  video:  ${finalPath} (${sizeMB(finalPath)} MB${loop ? ", seamless ping-pong loop" : ""})`);
  console.log(`  poster: ${posterPath} (${sizeMB(posterPath)} MB)`);
  console.log(`  raw:    ${rawPath} (${sizeMB(rawPath)} MB, keep for re-encodes)`);
  console.log(
    `\nNext: move video+poster into the app's /public and wire per SKILL.md ("Frontend integration"): muted autoplay loop, masked scroll reveal, poster-behind fade-in, pause offscreen, lite-mode fallback.`
  );
}

main().catch((e) => {
  console.error("Failed:", e.message);
  process.exit(1);
});
