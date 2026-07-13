// Multi-provider headless runner. Lets Mission Control talk to any of Ian's installed AI CLIs, each on
// its OWN subscription auth (no API billing): Claude (claude -p), GPT via Codex (codex exec, ChatGPT sub),
// Gemini (gemini -p). Same shape as _claude.mjs: resolve the binary to an absolute path and run with a
// PATH that includes the usual local bin dirs, because launchd/cron run with a minimal PATH.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runClaude } from "./_claude.mjs";

const LOCAL_BINS = [
  path.join(os.homedir(), ".local/bin"),
  path.join(os.homedir(), ".npm-global/bin"),
  "/opt/homebrew/bin",
  "/usr/local/bin",
];
const richPath = () => `${LOCAL_BINS.join(":")}:${process.env.PATH || "/usr/bin:/bin"}`;
const noDash = (s) => String(s).trim().replace(/\s*—\s*/g, ", ").replace(/–/g, "-");

function findBin(name) {
  const env = process.env[`${name.toUpperCase()}_BIN`];
  if (env && fs.existsSync(env)) return env;
  for (const dir of LOCAL_BINS) { const c = path.join(dir, name); if (fs.existsSync(c)) return c; }
  return name;
}

function runCli(bin, args, { timeoutSec = 120, cwd, env = {} } = {}) {
  return execFileSync(bin, args, {
    cwd: cwd || os.tmpdir(), encoding: "utf8", timeout: timeoutSec * 1000,
    maxBuffer: 10 * 1024 * 1024, env: { ...process.env, PATH: richPath(), ...env },
  });
}

// GPT, via the Codex CLI. auth_mode is "chatgpt" so this runs on Ian's ChatGPT subscription, no API cost.
// codex exec prints a lot of session chatter, so we capture only the final agent message via a temp file.
export function runCodex(prompt, { timeoutSec = 180, cwd } = {}) {
  const out = path.join(os.tmpdir(), `codex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.txt`);
  // Fast path for chat: --ignore-user-config skips loading all the plugins/hooks/marketplaces on every
  // call (auth still comes from CODEX_HOME, so the ChatGPT sub survives), --ephemeral skips session
  // files, low reasoning is plenty for chat. Cuts a reply from ~33s to ~4s. (Image gen keeps full config
  // because it needs the imagegen skill — see viaCodex in gen-image.mjs.)
  const args = ["exec", "--skip-git-repo-check", "--ephemeral", "--ignore-user-config", "-c", "model_reasoning_effort=low", "--output-last-message", out, prompt];
  try {
    runCli(findBin("codex"), args, { timeoutSec, cwd });
    const msg = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
    return noDash(msg);
  } finally {
    try { fs.unlinkSync(out); } catch {}
  }
}

// Gemini, via the Gemini CLI (-p = headless). Needs a trusted workspace; its account must be eligible for
// non-interactive use (set GEMINI_API_KEY or a GOOGLE_CLOUD_PROJECT if the bare login is rejected).
export function runGemini(prompt, { timeoutSec = 120, cwd, model } = {}) {
  const args = ["-p", prompt];
  if (model) args.unshift("-m", model);
  const raw = runCli(findBin("gemini"), args, { timeoutSec, cwd, env: { GEMINI_CLI_TRUST_WORKSPACE: "true" } });
  // strip ANSI + the CLI's own status lines, keep the model's prose
  return noDash(raw.replace(/\x1b\[[0-9;]*m/g, "").split("\n").filter((l) => !/^\s*(Loaded|Using|Data collection|MCP)/i.test(l)).join("\n"));
}

// Run a Claude Code skill headless: `claude -p "/skill-name <input>"`. silva-skills + ~/.agents skills
// are Claude skills, so this routes through claude. Strips a leading slash if the caller already added one.
export function runSkill(skillName, input = "", { timeoutSec = 600, cwd, flags = [] } = {}) {
  const name = String(skillName).replace(/^\//, "").trim();
  const prompt = input ? `/${name} ${input}` : `/${name}`;
  return runClaude(prompt, { timeoutSec, cwd, flags });
}

// Provider tiering: pick the cheapest/fastest brain that fits the job. "light" tasks (classify, tag,
// short rewrite, summarize) go to fast/free providers; "deep" tasks to the strong subscription models.
// Override anywhere with MC_PROVIDER_<TIER> env (e.g. MC_PROVIDER_LIGHT=ollama).
export function pickProvider(tier = "deep") {
  const env = process.env[`MC_PROVIDER_${String(tier).toUpperCase()}`];
  if (env && PROVIDERS[env]) return env;
  // codex is ~4s in fast mode and runs on the ChatGPT sub, so it's the default light worker;
  // claude is the default for deep reasoning.
  return tier === "light" ? "codex" : "claude";
}

export { runClaude };

export const PROVIDERS = {
  claude: { label: "Claude", run: runClaude, ready: true },
  codex: { label: "GPT (Codex)", run: runCodex, ready: true },
  gemini: { label: "Gemini", run: runGemini, ready: true },
};

// Route a prompt to the chosen provider. Throws a clear error for unknown providers.
export function runProvider(provider, prompt, opts = {}) {
  const p = PROVIDERS[provider];
  if (!p) throw new Error(`unknown provider: ${provider}`);
  return p.run(prompt, opts);
}
