#!/usr/bin/env node
// Messenger engine. Routes one prompt to a chosen AI CLI provider (claude | codex | gemini), each on its
// own subscription. Prints a single JSON line for the API route to relay.
//   node scripts/chat.mjs '{"provider":"codex","prompt":"hi","system":"optional preamble"}'
import { runProvider, runSkill, PROVIDERS } from "./routines/_providers.mjs";

const out = (o) => { console.log(JSON.stringify(o)); process.exit(0); };

let req;
try { req = JSON.parse(process.argv[2] || "{}"); } catch { out({ ok: false, error: "bad json" }); }
if (!req.prompt || !String(req.prompt).trim()) out({ ok: false, error: "empty prompt" });

// Image mode: generate a picture (defaults to codex = GPT image_gen on the ChatGPT subscription).
if (req.mode === "image") {
  try {
    const { generateImage } = await import("./gen-image.mjs");
    const g = await generateImage(req.prompt);
    out({ ok: true, mode: "image", image: g.webPath, provider: g.provider });
  } catch (e) {
    out({ ok: false, mode: "image", error: String(e.message || e).slice(0, 240) });
  }
}

// Skill dispatch: a message starting with "/" (or mode:"skill") runs a Claude Code / silva skill headless.
// e.g. "/cv-tailor <job text>" or "/silva-radar". Turns the Messenger into a front door for every skill.
const trimmed = String(req.prompt).trim();
if (req.mode === "skill" || trimmed.startsWith("/")) {
  const body = req.mode === "skill" ? trimmed : trimmed.slice(1);
  const [name, ...rest] = body.split(/\s+/);
  try {
    const reply = runSkill(name, rest.join(" "), { timeoutSec: Number(req.timeoutSec) || 600, cwd: process.cwd() });
    if (!reply || !reply.trim()) out({ ok: false, mode: "skill", error: `skill /${name} returned nothing` });
    out({ ok: true, mode: "skill", skill: name, reply });
  } catch (e) {
    out({ ok: false, mode: "skill", error: String(e.message || e).slice(0, 240) });
  }
}

// Chat mode.
if (!PROVIDERS[req.provider]) out({ ok: false, error: `pick a provider: ${Object.keys(PROVIDERS).join(", ")}` });
const prompt = req.system ? `${req.system}\n\n${req.prompt}` : req.prompt;
const timeoutSec = Number(req.timeoutSec) || 180;

try {
  const reply = runProvider(req.provider, prompt, { timeoutSec, cwd: process.cwd(), model: req.model });
  if (!reply || !reply.trim()) out({ ok: false, error: `${req.provider} returned nothing (check auth / login)` });
  out({ ok: true, provider: req.provider, reply });
} catch (e) {
  out({ ok: false, provider: req.provider, error: String(e.message || e).slice(0, 240) });
}
