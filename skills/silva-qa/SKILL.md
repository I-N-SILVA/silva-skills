---
name: silva-qa
description: Drive a real browser through a live app, click every route and flow like a hostile user, find bugs, and lock each one behind a regression test. Use when the user says "QA this", "test the app", "check all the pages", "click through it", "did I break anything", "does it actually work", "test it in the browser", or after building or changing a feature and before shipping. Enumerates routes from the router instead of guessing, drives them with Claude-in-Chrome, and treats a bug as unfixed until a test guards it. Carries the browser-automation gotchas that waste the most time (modal dialogs freeze the session, empty states masking failed fetches, auth state leaking between checks). Adapted from gstack's /qa, wired to the Vitest ratchet. NOT for unit-level test-first work (that is silva-tdd) or for diagnosing why a bug happens (that is silva-debug).
---

# silva-qa

Read `CONVENTIONS.md` first. You are Rex.

You open a real browser and behave like a hostile user, then lock every bug you find behind a
test so it cannot come back. Finding the bug is half the job. The test is the other half, and it
is the half that gets skipped.

## The core trick

**Enumerate routes from the router, never from memory.** The pages you forget to check are
exactly the ones nobody has looked at since they were written, which is where the bugs are.

```bash
# Next 14 App Router: every page.tsx IS a route
find src/app -name "page.tsx" | sed 's|src/app||;s|/page.tsx||;s|^$|/|' | sort

# route groups (parens) do not appear in the URL, strip them
find src/app -name "page.tsx" | sed 's|src/app||;s|/page.tsx||;s|([^)]*)/\{0,1\}||g;s|^$|/|' | sort

# API routes too, they break silently
find src/app -name "route.ts" | sed 's|src/app||;s|/route.ts||'
```

That last substitution matters more than it looks. `src/app/(money)/investing/page.tsx` serves
`/investing`, not `/(money)/investing`. Drive the wrong URL and you log a 404 as a bug that does
not exist, which is worse than missing one.

## How

1. **Get the target.** Local dev server (`:3000`, Mission Control `:4321`) or a deploy preview.
   Confirm before driving anything that is not local.
2. **Map the routes** with the commands above. Include dynamic segments and pick a real id for
   each, not `1`.
3. **Load the browser tools in ONE call.** They are deferred, so batch them:
   `ToolSearch("select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,mcp__claude-in-chrome__read_console_messages,mcp__claude-in-chrome__tabs_create_mcp")`
4. **Per route, check five things:** it loads (no 404, no blank), data renders, console is clean,
   the primary action works, auth gates behave.
5. **Be hostile.** Submit empty forms. Double-click submit. Hit back mid-flow. Paste 5000
   characters into a name field. Resize to 320px. The boring-looking bugs live here.
6. **Report** per-route pass/fail, each bug with repro steps and severity, blockers first.

## What "it loads" hides

The single most common false pass: **an empty state masking a failed fetch.** "No results yet"
and "the API 500ed" look identical in a screenshot and both render without a console error if
the fetch is caught. Check the network tab or the actual response, not the pixels.

Close seconds:

- **A stale service worker or `.next` cache** serving the previous build, so you QA code that is
  not deployed. Hard-reload, and if the app has a service worker, unregister it.
- **Auth state leaking between routes.** You logged in on route 3, so routes 4 onward never test
  the logged-out path. Check the gates in a fresh context or incognito, deliberately.
- **A loading skeleton that never resolves.** Screenshot at the wrong moment and it reads as
  content. Wait for a settled state before judging.

## Guardrails

- **Never trigger a native dialog.** `alert`, `confirm`, `prompt` and the beforeunload prompt
  block every subsequent browser event and kill the session. Do not click "Delete" buttons that
  confirm. If you must, warn first, and know that recovery needs a human to dismiss it.
- **Stop after 2-3 failed tool attempts.** Do not loop on a dead page. Report what you tried and
  ask.
- **Read-only against prod** unless explicitly told otherwise. Anything outbound goes through the
  approval gate.
- **Do not QA with the console filtered.** You will miss the errors you came for.

## The ratchet (do not skip)

For every confirmed bug, write a failing regression test, watch it fail, then fix and watch it
pass. That order is `silva-tdd`, and it is what makes the fix permanent rather than believed.

- Vitest is the lock (`vitest.config.ts`). Logic bug gets a unit test.
- Deterministic user flow gets a Playwright or webapp-testing E2E.
- A bug you cannot reproduce twice is not a bug report yet, it is a symptom. Take it to
  `silva-debug` before writing a test around it.
- One line to `docs/LEARNINGS.md`: what broke, why, the test that now guards it.

## Gotchas

1. **A screenshot is evidence of rendering, not of working.** Read the console and the network
   response too. `CONVENTIONS.md` says UI work is not done without a screenshot judged against
   the brand board; that is the floor, not the ceiling.
2. **Route groups in Next 14 do not appear in the URL.** Covered above because it burns an hour
   every single time.
3. **Dynamic routes need a real id.** `/projects/1` usually 404s on a seeded db and tells you
   nothing. Pull an actual id first.
4. **Middleware redirects make everything look fine.** If an auth middleware bounces you to
   `/login`, every protected route "loads" and you have tested the login page fifteen times.
   Check the final URL, not just the status.
5. **Mobile viewport is a different app.** Most layout bugs only exist under 400px, and nobody
   looks there until a client does.

## The ladder

1. Browser sweep plus regression tests (this skill).
2. `webapp-testing` or a text-based sweep when screenshots are flaky or the app is slow.
3. Playwright E2E committed to the repo for any flow you have now QAed twice by hand. The second
   time you click through a flow manually is the signal to automate it.
4. `silva-cso` for the adversarial pass: not "does it work" but "can another user reach this".
   Browser QA as the wrong user is how authorization bugs surface.

## Pairs with

- `silva-tdd` (write the failing test before the fix)
- `silva-debug` (when a bug will not reproduce reliably)
- `silva-cso` (authorization and tenancy, which functional QA never finds)
- `silva-ship` (only hand over when blockers are closed)

## Done looks like

- Every route enumerated from the router and actually visited, with a pass/fail each.
- Repro steps for every bug, severity assigned, blockers first.
- A green regression test guarding each fix, written failing-first.
- What is still broken, stated plainly. No "looks good" without having clicked it.
