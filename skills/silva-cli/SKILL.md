---
name: silva-cli
description: Route prompts, image generation, and skill invocations to whichever AI CLI you have installed (Claude, GPT via Codex, Gemini, Ollama), each on its OWN subscription so there is no API billing. Use when an app needs to call an LLM headless from a server/route/cron without paying per-token, when the user says "use my Claude/ChatGPT subscription", "no API key", "route to codex/gemini", "make an image on my GPT sub", "run a skill headless", or when building a chat/messenger/agent feature on top of local CLIs. Ships a runnable zero-dep kit (provider router, fast codex config, codex image_gen, skill dispatch, provider tiering, a Next API route, and an MCP-tool pattern). Generalized from Mission Control's Messenger (built 2026-06-27).
---

# Silva CLI, subscription-priced LLM access from your own machine

The pattern: instead of calling paid provider APIs, shell out to the AI **CLIs** you already
pay a flat subscription for (`claude`, `codex`, `gemini`, `ollama`) and read their output. Auth
comes from each CLI's own login, so there is zero per-token billing. This is how Mission Control's
Messenger talks to Claude and GPT for free.

Bundled in `cli-kit/` is runnable code you copy into a project, not pseudocode.

## When to use this

- A server route / cron / routine needs an LLM but you don't want API costs.
- You want to switch brains per task (Claude for deep reasoning, Codex for fast/cheap, Ollama for offline).
- You want "make an image" on a ChatGPT subscription (no `OPENAI_API_KEY`).
- You want one chat UI that can also run slash-command skills.

## The four moves

1. **Provider router** (`cli-kit/_providers.mjs`): `runClaude` / `runCodex` / `runGemini`, plus
   `runProvider(name, prompt)`, `runSkill(name, input)`, and `pickProvider(tier)`. Each resolves the
   binary to an absolute path and runs with an enriched PATH (launchd/cron strip `~/.local/bin` etc).

2. **Fast Codex** (the key trick): `codex exec --skip-git-repo-check --ephemeral --ignore-user-config -c model_reasoning_effort=low --output-last-message <file>`.
   `--ignore-user-config` skips loading every plugin/hook/marketplace on each call (auth still comes from
   `CODEX_HOME`, so the ChatGPT sub survives). Cuts a reply from ~33s to ~4s. Read the clean final message
   from the `--output-last-message` file; stdout is noisy session chatter.

3. **Image on the GPT sub** (`cli-kit/codex-image.mjs`): run `codex exec` (FULL config, it needs the
   `imagegen` skill) asking for an image, parse `session id:` from stdout, then read the newest PNG in
   `~/.codex/generated_images/<session-id>/`. No API key. ~95s/image.

4. **Skill dispatch**: a prompt starting with `/` runs a Claude Code skill headless via
   `claude -p "/skill args"`. Turns any chat box into a front door for your whole skill library.

## Gotchas (learned in production)

- `next start` only serves `public/` files that existed at boot. Serve runtime-generated images through
  an API route that reads from disk at request time (`cli-kit/generated-route.ts`), not `/public/*`.
- Gemini CLI needs a trusted workspace (`GEMINI_CLI_TRUST_WORKSPACE=true`) and an eligible account for
  headless `-p`; if it 429s/rejects, fall back to another provider.
- Always wrap the client fetch in an `AbortController` + try/finally so a slow CLI never hangs the UI.
- Codex per-call cost is high in full config; only use full config for image gen, fast flags for chat.

## MCP / agent-native

Expose the same actions as MCP tools (`messenger_send`, `generate_image`, `run_skill`) so agents and
phones use the identical path. See `cli-kit/mcp-tools.py`.

Pairs with: silva-adapter (vendor swap pattern), silva-radar / silva-post (skills you can dispatch).
