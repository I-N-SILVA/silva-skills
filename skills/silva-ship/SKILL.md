---
name: silva-ship
description: >-
  Deploy a change to production safely: pre-flight checks, Vercel deploy, canary verify, and a
  one-tap rollback plan. Use when the user says "ship it", "ship this", "deploy", "deploy this",
  "push to prod", "push it live", "release", "go live", or "put it on Vercel". Gates silva-cso
  into pre-flight so a security pass cannot be skipped, and knows the Mission Control deploy rule
  (always npm run deploy:local, never a bare next build against the live server). NOT for auditing
  what still needs doing before a release: that is ship-ready. NOT for clicking through the app to
  find bugs first: that is silva-qa, run it before this.
---

# silva-ship

**Read `CONVENTIONS.md` in this folder first.** Shipping is not `git push`. It is: prove it works, deploy, verify the deploy with your own eyes, and know exactly how to undo it. Outbound to prod is a gated action. Confirm before the prod step, always.

## Pre-flight (block the ship if any fail)
1. **Tests green.** Run the suite (Vitest). Red tests stop the ship, no exceptions.
2. **QA done.** If the change is user-facing and `silva-qa` has not run, run it or say why not.
3. **Security clean.** `silva-cso` is not optional here. A security review that is optional gets
   skipped exactly when the deploy is urgent, which is when you need it most:

   ```bash
   node ~/silva-skills/skills/silva-cso/scripts/security-scan.mjs --diff main --json > /tmp/cso.json
   node -e 'const r=require("/tmp/cso.json"); if(r.verdict!=="PASS"){console.error(`security ${r.verdict}: ${r.blocking} blocking, gaps: ${r.gaps.join(",")||"none"}`);process.exit(1)}'
   ```

   `INCOMPLETE` blocks the same as `FAIL`. Shipping without knowing is worse than shipping with a
   known problem, because you think you checked. Mandatory on anything touching payments, auth,
   uploads, or client data.
4. **Build clean.** For local Mission Control style apps use `npm run deploy:local` (rebuild + restart together, never a bare `next build` against a running `next start`, it serves stale chunks and blanks the page). For Vercel apps confirm `npm run build` passes locally first.
5. **Diff sanity.** Skim the diff. Any secrets, debug logs, commented-out blocks, or stray `console.log`? Clean them.
6. **Env + migrations.** New env vars set in Vercel? Any data migration that needs to run, and is it reversible?

## Ship
- **Preview first.** Deploy a preview (Vercel preview URL or the deploy-to-vercel skill). Never promote blind.
- **Confirm with Ian** before promoting to production. State what is going live in one line.
- **Promote.** Push the preview to prod.

## Canary verify (the part people skip)
After prod is live, actually check it:
- Hit the real prod URL, walk the changed flow, watch for runtime errors (Vercel runtime logs).
- Check the one metric that matters for this change (signup works, page renders, the new route responds).
- Watch for ~the first few minutes. A deploy that "succeeded" and a deploy that works are different things.

## Rollback plan (write it before you ship, not after)
State, in one line, how to undo this: the previous Vercel deployment to re-promote, the migration
to reverse, the flag to flip. If you cannot say it, you are not ready to ship.

## Done
Prod URL, what went live, canary result, and the rollback one-liner. Append a line to
`docs/LEARNINGS.md` if anything surprised you. No "shipped!" without having loaded the live page.
