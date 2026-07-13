// Shared headless Claude runner for node-engine routines.
// launchd/cron run with a minimal PATH that excludes ~/.local/bin, so a bare `claude` is not found.
// Resolve the binary to an absolute path and run with a PATH that includes the usual local bin dirs.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const LOCAL_BINS = [path.join(os.homedir(), ".local/bin"), "/opt/homebrew/bin", "/usr/local/bin"];

function claudeBin() {
  if (process.env.CLAUDE_BIN && fs.existsSync(process.env.CLAUDE_BIN)) return process.env.CLAUDE_BIN;
  for (const dir of LOCAL_BINS) { const c = path.join(dir, "claude"); if (fs.existsSync(c)) return c; }
  return "claude";
}

// Pass the prompt as a real argv entry (NOT through a shell), so backticks, $(...) and quotes in the
// prompt or its context are never interpreted by sh. This is the safe way to hand Claude long prompts.
// synchronous sleep (execFileSync is sync, so we block between retries)
function sleepMs(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

export function runClaude(prompt, { timeoutSec = 600, cwd, flags = [], retries = 3 } = {}) {
  const RICH_PATH = `${LOCAL_BINS.join(":")}:${process.env.PATH || "/usr/bin:/bin"}`;
  const args = ["-p", ...flags, prompt];
  const backoff = [5000, 20000]; // wait between attempts 1->2 and 2->3
  let lastErr;
  // The `claude -p` subprocess fails transiently (CLI/API hiccup) often enough to break routines.
  // Retry a few times before giving up so one flaky invocation does not fail the whole run.
  for (let attempt = 0; attempt < Math.max(1, retries); attempt++) {
    try {
      const stdout = execFileSync(claudeBin(), args, {
        cwd: cwd || process.cwd(), encoding: "utf8", timeout: timeoutSec * 1000,
        maxBuffer: 10 * 1024 * 1024, env: { ...process.env, PATH: RICH_PATH },
      });
      // Enforce Ian's no-em-dash rule on generated prose.
      return stdout.trim().replace(/\s*—\s*/g, ", ").replace(/–/g, "-");
    } catch (e) {
      lastErr = e;
      if (attempt < Math.max(1, retries) - 1) { console.warn(`[claude] attempt ${attempt + 1} failed (${String(e.message).slice(0, 80)}), retrying`); sleepMs(backoff[Math.min(attempt, backoff.length - 1)]); }
    }
  }
  throw lastErr;
}
