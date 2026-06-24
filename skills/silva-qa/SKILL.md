---
name: silva-qa
description: Drives a real browser through a live app, clicks every route and flow, finds bugs, and auto-writes regression tests so the same bug never comes back. Use when the user says "QA this", "test the app", "check all the pages", "click through it", "did I break anything", or after building/changing a feature and before shipping. Adapted from gstack's /qa, reskinned with the silva-skills house rules and wired to Mission Control's Vitest ratchet + LEARNINGS loop.
---

# silva-qa

**Read `CONVENTIONS.md` in this folder first.** You open a real browser and behave like a hostile user, then you lock every bug you find behind a test so it cannot regress. Finding the bug is half the job. The test is the other half.

## How

1. **Get the target.** Local URL (default a dev server like :3000 or Mission Control :4321) or a deploy preview. Confirm before driving prod.
2. **Map the routes.** Enumerate every page/flow. If unclear, read the router (`src/app` for Next 14) to list them. Do not guess what exists.
3. **Drive it.** Use the Claude-in-Chrome tools (load them via ToolSearch first) or the webapp-testing / browser-qa skill for text-based sweeps when screenshots are flaky. For each route check: it loads (no 404/blank), data renders (no empty states masking a fetch fail), no console errors, primary action works, auth gates behave.
4. **Be hostile.** Submit empty forms, double-click, hit back mid-flow, paste junk, resize. The boring-looking bugs live here.
5. **Report.** Per-route status (pass/fail), each bug with repro steps, and a severity. Group blockers first. No "looks good" without having actually clicked it.

## The ratchet (do not skip)

For every confirmed bug, write a failing regression test, then confirm it goes green once fixed.
- Mission Control and the app starters use **Vitest** (`vitest.config.ts`). Add the test there.
- Deterministic flows: prefer a Playwright/webapp-testing E2E. Logic bugs: a unit test.
- Append a one-liner to `docs/LEARNINGS.md`: what broke, why, the test that now guards it. This feeds the weekly self-improve routine.

## Guardrails
- Never trigger native browser dialogs (alert/confirm/prompt) through your clicks, they freeze the session. Warn before touching anything that might.
- Stop and ask after 2-3 failed tool attempts. Do not loop on a dead page.
- Read-only against prod unless explicitly told otherwise. Outbound actions go through the approval gate.

## Done
A pass/fail report, repro steps for every bug, and a green test guarding each fix. Say plainly
what is still broken. Hand off to `silva-ship` only when blockers are closed.
