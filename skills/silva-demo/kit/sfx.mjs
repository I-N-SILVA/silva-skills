#!/usr/bin/env node
// Synthesised sound effects for the story cuts: deterministic, license-free, 48 kHz mono WAV.
//   node sfx.mjs  ->  sfx/tap.wav, sfx/whoosh.wav, sfx/chime.wav, sfx/click.wav
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "sfx");
const SR = 48000;

let seed = 1337; // seeded noise so every build is byte-identical
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

function wav(name, samples) {
  const n = samples.length, buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVE", 8); buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  const peak = Math.max(...samples.map(Math.abs)) || 1;
  samples.forEach((s, i) => buf.writeInt16LE(Math.round((s / peak) * 0.89 * 32767), 44 + i * 2));
  writeFileSync(join(OUT, name), buf);
}
const len = (sec) => Math.round(sec * SR);

// tap: a soft, glassy UI tick (short sine blip plus a bright transient)
function tap() {
  const n = len(0.12), o = [];
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.exp(-t * 55);
    o.push(env * (0.7 * Math.sin(2 * Math.PI * 1850 * t) + 0.3 * Math.sin(2 * Math.PI * 3700 * t)) + Math.exp(-t * 900) * rnd() * 0.35);
  }
  return o;
}
// click: lower, drier, for a desktop mouse click
function click() {
  const n = len(0.07), o = [];
  for (let i = 0; i < n; i++) { const t = i / SR; o.push(Math.exp(-t * 120) * Math.sin(2 * Math.PI * 900 * t) * 0.8 + Math.exp(-t * 1500) * rnd() * 0.5); }
  return o;
}
// whoosh: band-passed noise sweeping up then down, for cuts between beats
function whoosh() {
  const n = len(0.42), o = []; let lp = 0, hp = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const q = i / n, env = Math.sin(Math.PI * q) ** 2;
    const cut = 0.04 + 0.22 * Math.sin(Math.PI * q); // one-pole lowpass coefficient sweep
    const x = rnd(); lp += cut * (x - lp); hp = 0.97 * (hp + lp - prev); prev = lp;
    o.push(env * hp);
  }
  return o;
}
// chime: two soft bell partials, the "sent" moment
function chime() {
  const n = len(0.9), o = [];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const a = Math.exp(-t * 5) * Math.sin(2 * Math.PI * 1318.5 * t);
    const b = t > 0.09 ? Math.exp(-(t - 0.09) * 4.5) * Math.sin(2 * Math.PI * 1975.5 * (t - 0.09)) : 0;
    o.push(0.6 * a + 0.5 * b + 0.08 * Math.exp(-t * 3) * Math.sin(2 * Math.PI * 2637 * t));
  }
  return o;
}

mkdirSync(OUT, { recursive: true });
wav("tap.wav", tap()); wav("click.wav", click()); wav("whoosh.wav", whoosh()); wav("chime.wav", chime());
console.log("sfx written to", OUT);
