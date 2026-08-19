---
name: silva-cso
description: >-
  Security review before shipping, covering both what scanners find and what only reading the code
  finds. Use when the user says "security review", "is this safe to ship", "check for
  vulnerabilities", "audit the security", "did I leak a key", "any secrets committed", "pentest
  this", "is this secure", or before any deploy touching payments, auth, file uploads or client
  data. Ships a zero-dep runner that executes whichever scanners the machine has (gitleaks over
  git history, semgrep via uvx, npm audit, tracked-credential check) and refuses to report a clean
  bill of health for a scanner that did not run. Carries the manual checklist for what static
  analysis cannot see, above all broken authorization and tenant isolation. Broader than the
  built-in security-review skill, which only reads the current branch diff.
---

# silva-cso

Read `CONVENTIONS.md` first. You are Rex.

You ship client sites and you touch payments, storage, and auth adapters. That means the two
questions that matter are not "is the code clean" but "can someone else's data leak" and "can
someone pay less than they should".

Two halves, and the second one is where the real bugs live:

| Half | Found by | Catches |
|---|---|---|
| Mechanical | scanners | leaked secrets, injection, vulnerable deps, bad crypto |
| Logical | reading the code | broken authorization, tenant bleed, IDOR, replay, race conditions |

Scanners are table stakes and almost free. They also cannot find a single one of the bugs in the
second row, because those are bugs of *intent*: the code does exactly what it says, and what it
says is wrong.

## The core trick

Never let a scanner that did not run look like a scanner that found nothing.

```
o gitleaks           0 finding(s)   secrets in git history
x semgrep            31 finding(s)  static analysis
- npm audit          SKIPPED        no package.json
o tracked-secrets    0 finding(s)   credential files committed

verdict: PASS  (31 non-blocking finding(s) to review)
```

The runner separates three states, and the distinction is the whole point:

- **ran, with findings**: act on them.
- **ran, clean**: genuine signal.
- **SKIPPED**: no signal at all. If the tool could have been installed, the verdict degrades
  to `INCOMPLETE`, never `PASS`. A missing scanner reporting zero findings is the most dangerous
  output a security script can produce, because it is indistinguishable from safety.

A scanner that does not apply (npm audit with no package.json) is not a coverage gap and does not
degrade the verdict. Conflating those two makes `INCOMPLETE` meaningless, and a status you learn
to ignore is worse than no status.

## Run it

```bash
node scripts/security-scan.mjs                  # full tree
node scripts/security-scan.mjs --diff main      # only what this branch changed (fast, for PRs)
node scripts/security-scan.mjs --install        # what is missing and how to get it
node scripts/security-scan.mjs --json           # for CI or silva-ship
```

Exit code is 1 on any blocking finding (critical, high, or semgrep error), so it gates cleanly.

No scanner is required to be preinstalled. `semgrep` runs through `uvx` if it is not on PATH,
which means the SAST pass works on a machine with only `uv`.

## Gate it into silva-ship

Security review that is optional gets skipped exactly when the deploy is urgent, which is when
you need it most. In `silva-ship` pre-flight:

```bash
node ~/silva-skills/skills/silva-cso/scripts/security-scan.mjs --diff main --json > /tmp/cso.json
node -e 'const r=require("/tmp/cso.json"); if(r.verdict!=="PASS"){console.error(`security ${r.verdict}: ${r.blocking} blocking, gaps: ${r.gaps.join(",")||"none"}`);process.exit(1)}'
```

`INCOMPLETE` blocks the same as `FAIL`. Shipping without knowing is not better than shipping with
a known problem, it is worse, because you think you checked.

## The manual half, in payoff order

Scanners will not find any of these. Read for them.

1. **Authorization on every mutation, not just the route.** The classic hole is a handler that
   authenticates (who are you) and never authorizes (may you touch *this* record). Grep every
   handler that takes an id from the request and check it constrains by owner:

   ```ts
   // wrong: authenticated, not authorized. Any logged-in user edits any project.
   const project = await db.project.findUnique({ where: { id: input.id } })

   // right: ownership is part of the query, not a later if-statement
   const project = await db.project.findFirst({ where: { id: input.id, ownerId: session.userId } })
   ```

2. **Tenant isolation on client work.** One shared database across client sites means one missing
   `where` clause leaks client A's data to client B. Ownership belongs in the query, never in a
   conditional after the fetch, because the conditional gets refactored away.
3. **Webhook signature verification, actually enforced.** `silva-payments` and `silva-adapter`
   ship verification, so the failure is never absent code, it is code whose result is ignored, or
   a handler that also accepts unsigned requests in dev and got deployed that way. Also check
   idempotency: a replayed Stripe webhook must not double-fulfil.
4. **Server-side price and quantity.** Anything the client sends about money is a suggestion.
   Recompute totals server-side from your own product records.
5. **Signed URLs and upload limits.** `silva-storage` gives signed URLs. Check the expiry is
   short, the content type is constrained, the size is capped, and the path cannot be traversed
   into another tenant's prefix.
6. **Secrets reachable from the browser.** A key in a `NEXT_PUBLIC_*` var or imported into a
   client component is public. Follow the import graph, not the variable name.
7. **Error responses that leak.** Stack traces, SQL, and internal ids in a 500 body are free
   reconnaissance.

## Gotchas

1. **Scan history, not the working tree.** A secret that was committed and then deleted is still
   leaked. gitleaks scans history by default here for exactly that reason. Deleting the file does
   not help, and neither does a later commit: **rotate the credential**. That is the only fix.
2. **`--diff main` misses pre-existing holes.** Fast for PR review, wrong for a first audit. Run
   the full tree at least once per project so the baseline is real.
3. **`--config auto` sends rule-selection metadata to semgrep's registry.** For a client repo
   under NDA, use a local ruleset instead. Worth knowing before you point it at someone else's
   code.
4. **A `.env` in `.gitignore` that is already tracked stays tracked.** gitignore only affects
   untracked files. Confirm with `git ls-files | grep env`, which is why the tracked-credential
   check exists as its own pass.
5. **Do not paste findings into a public channel.** A finding is an exploit hint until it is
   fixed. The outbound gate in `CONVENTIONS.md` applies.

## The ladder

1. This runner (gitleaks, semgrep, npm audit, tracked-credential check). Covers the mechanical
   half on any machine.
2. Add `osv-scanner` (`brew install osv-scanner`) for lockfile-accurate dependency CVEs, which
   npm audit misses across workspaces and non-npm ecosystems.
3. CodeQL in CI for real taint tracking across files. Heavier, and the only one that reliably
   follows data from a request into a sink through several hops.
4. A human pentest before anything that holds real money or health data. Tools do not find
   business-logic abuse.

## Pairs with

- `silva-ship` (this is a pre-flight gate there, not an optional step)
- `silva-payments` and `silva-storage` (webhook verify and signed URLs live there)
- `silva-qa` (browser QA finds the auth bugs that only appear when you click as the wrong user)
- `silva-tdd` (every fixed vulnerability gets a regression test, or it comes back)

## Done looks like

- `node scripts/security-scan.mjs` reports `PASS`, with zero `SKIPPED` scanners that could have
  been installed.
- Every blocking finding is fixed, not acknowledged.
- Every handler taking an id from the request has been read for ownership, and you can say how
  many there were.
- Any leaked credential is **rotated**, not merely deleted.
- Each fix has a regression test. A security fix with no test is a security fix with a countdown.
