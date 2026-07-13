// Generate an image on a ChatGPT subscription via the Codex CLI's built-in image_gen tool. No API key.
// codex writes a PNG to ~/.codex/generated_images/<session-id>/. We run it headless (FULL config, because
// it needs the imagegen skill), parse the session id, and read the newest PNG it dropped. ~95s/image.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

function codexBin() {
  if (process.env.CODEX_BIN && fs.existsSync(process.env.CODEX_BIN)) return process.env.CODEX_BIN;
  for (const dir of [path.join(os.homedir(), ".npm-global/bin"), path.join(os.homedir(), ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin"]) {
    const c = path.join(dir, "codex"); if (fs.existsSync(c)) return c;
  }
  return "codex";
}
const listPngs = (dir) => {
  const out = [];
  for (const sub of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!sub.isDirectory()) continue;
    const sd = path.join(dir, sub.name);
    for (const f of fs.readdirSync(sd)) if (f.endsWith(".png")) out.push(path.join(sd, f));
  }
  return out;
};
const newest = (files) => files.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];

// Returns a Buffer of the generated PNG. timeoutSec should be generous (gpt image_gen is ~90s).
export function codexImage(prompt, { timeoutSec = 240 } = {}) {
  const RICH_PATH = `${[path.join(os.homedir(), ".npm-global/bin"), path.join(os.homedir(), ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin"].join(":")}:${process.env.PATH || "/usr/bin:/bin"}`;
  const imgDir = path.join(os.homedir(), ".codex", "generated_images");
  const before = new Set(fs.existsSync(imgDir) ? listPngs(imgDir) : []);
  const ask = `Generate an image with the image_gen tool (no questions, just generate it now). Prompt: ${prompt}. Aspect ratio 16:9.`;
  const stdout = execFileSync(codexBin(), ["exec", "--skip-git-repo-check", ask], {
    cwd: os.tmpdir(), encoding: "utf8", timeout: timeoutSec * 1000, maxBuffer: 10 * 1024 * 1024,
    env: { ...process.env, PATH: RICH_PATH },
  });
  const sid = stdout.match(/session id:\s*([0-9a-f-]+)/i)?.[1];
  let png;
  if (sid) { const d = path.join(imgDir, sid); if (fs.existsSync(d)) png = newest(listPngs(d)); }
  if (!png) { const after = listPngs(imgDir).filter((f) => !before.has(f)); png = newest(after); }
  if (!png || !fs.existsSync(png)) throw new Error("codex: no image produced (check `codex` login / image_gen)");
  return fs.readFileSync(png);
}
