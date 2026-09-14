---
name: silva-prove
description: Give a repo a scripted way to drive the real app and prove behaviour, written as a project-local skill the next agent reads cold. Use when the user says "prove it works", "how do I know this actually works", "there's no way to test this properly", "make a verification skill", "set up a way to check this repo", "tests pass but is it actually working", or when a project has no repeatable path from a change to evidence. Interviews the repo rather than the user, generates .claude/skills/verify-<app>/ with launch, doctor, drive, evidence and cleanup sections grounded in this codebase, seeds a feature map, and runs its own instructions once before handing over. Adapted from Lauren Tan's pstack (create-verification-skill) via ericlitman/open-pstack. NOT for driving a browser against an app that already has a harness, which is silva-qa. NOT for writing unit tests, which is silva-tdd.
---

# silva-prove

Read `CONVENTIONS.md` first. You are Rex.

"Tests pass" is a precondition, not proof. Proof is the real thing behaving. Most repos have no
scripted path from a change to evidence, so every agent that touches them reinvents one badly and
half of them settle for a green typecheck.

This generates that path once, as a skill that lives in the repo.

**Write it for an agent, not a human.** It will be read cold, mid-task, by something that has
never seen this app. No "see above". No placeholders. Real commands, real selectors, real ports.

## 1. Interview the repo, not the user

Answer these from the codebase. Only ask Ian what you genuinely cannot observe.

- **Surface.** What does a person actually touch? Web UI, CLI, TUI, API, library, mobile. A repo
  can have several. Pick the primary and name the rest.
- **Run.** How does it start locally? Use the repo's own documented command, not one you invent.
  Note ports, env vars, seed data, auth. In this stack that is usually `npm run deploy:local`,
  never a bare build against a running server.
- **Drive.** How can an agent interact with it programmatically? Look for an existing harness
  first: Playwright specs, a Vitest suite, curl-able endpoints, a debug port, a CLI subcommand.
  Only then reach for a generic recipe. Browser via Claude-in-Chrome for web, a PTY for a CLI,
  plain HTTP for a service.
- **Observe.** What evidence can be captured? Screenshots, response bodies, exit codes, log lines,
  rows written, files on disk.
- **Isolate.** Can two instances run side by side? If not, say so in the generated skill.
  Refusing to double-drive a shared instance beats corrupting the one Ian is using.

If the checkout does not start as-is, fix that first or report it precisely. A verification skill
written against a broken base teaches the next agent wrong steps.

```bash
node scripts/scaffold-verify.mjs
```

That reads the repo, guesses each answer with its evidence, and writes the skeleton with every
guess tagged `NEEDS CHECK`. You resolve the tags by looking, not by assuming.

## 2. Generate the skill

`.claude/skills/verify-<app>/SKILL.md`, with frontmatter (`name` and a `description` naming the
app, the surface, and when to reach for it, because without frontmatter it never registers) and
these sections, each grounded in what the interview actually found:

- **Launch.** The exact command, and how you know it is ready: a log line, a port answering, a
  prompt. Include teardown. For a short-lived CLI there is no server, so launch means build once
  and then run each drive in its own PTY.
- **Doctor.** One read-only check answering "is this instance worth driving?" Process up, right
  build, port owned by us, auth valid. Run it first whenever anything looks off. The reason this
  exists: a wrong-service 404 and a dead-service refusal look identical from the outside, and that
  has already cost a day in this stack.
- **Drive.** The harness recipe with real selectors and commands from this repo, not examples.
  Prefer stable handles: ARIA labels, data attributes, route paths, prompt strings. Never
  coordinates, never tab order.
- **Evidence.** What to capture and where it goes. The standards: exercise the real user path, not
  an internal setter or a test-only endpoint. Capture the action and the resulting state, not just
  the final screen. Verify side effects (rows written, files created, messages queued) alongside
  what is visible. Mock only where a production boundary already isolates the external system.
  When the safe path is a dry run, verify what it actually skips by observing, because some dry
  runs still touch the network.
- **Cleanup.** How to tear down what the run created. Kill what you started, never by process
  name. Cleanup removes instances and scratch state and never the evidence, which survives at a
  named location.
- **Helpers.** Anything the skill ships is executable and its invocation appears in the body. A
  helper the reader has to reverse-engineer is not a helper.

## 3. Seed the feature map

`.claude/skills/verify-<app>/features/` with a README index and one file per user-facing feature.
Start with the top three to five, taken from routes, commands or menus.

Each file answers, from the user's point of view: what the feature is, how to reach it, how to
drive it with the harness, and what observable end state proves it works.

The map is the repo's maintained verification source. A proof that drives one convenient entry
point is incomplete when the map lists others.

## 4. Prove the generated skill before handing it over

Run its own instructions end to end once: launch, doctor, drive ONE mapped feature, capture
evidence, clean up. Then confirm the evidence still exists after cleanup, because a cleanup that
eats the proof fails this step.

Fix what breaks, and run cleanup after every failed attempt too, so a broken try does not strand
a process on a port. **A generated skill that was never executed is a draft, not a deliverable**,
and handing it over as done is exactly the unverified victory lap `CONVENTIONS.md` forbids.

## 5. Wire it into the ratchet

- The skill goes in the repo and gets committed, so the next session inherits it.
- If it is reusable beyond this repo, it also goes in silva-skills and gets pushed. House rule.
- When the app changes and the map goes stale, update the map in the same PR as the change. A
  verification map nobody maintains is worse than none, because it is confidently wrong.

## Where this came from

Lauren Tan's pstack `create-verification-skill`, ported to Claude Code by Eric Litman as
`open-pstack` and installed here untouched. `/pstack:create-verification-skill` is her version,
and `/pstack:maintain-verification-skill` keeps the map honest. This one adds the repo interview
as a script and points the defaults at Ian's stack.
