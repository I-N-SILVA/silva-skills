#!/usr/bin/env node
// BRAND POSTER. Turns a queued social draft into an on-brand image.
//
// This is a registry, not a special case. A brand that owns a real design system registers an
// adapter here; every other brand returns null and keeps using the generative lane (gen-image.mjs).
// Adding a second branded poster system later means adding one entry, not branching this file.
//
// PLYAZ is the first adapter. It has an actual design system (the `plyaz-design` skill) with six
// poster templates, its own type scale and a locked palette, so its images should be RENDERED from
// that system rather than described to an image model. Deterministic, on-brand, zero credits.
import { realpathSync } from "node:fs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderPoster, pickTemplate, skillInstalled, headlineForNewsprint, TEMPLATES } from "./plyaz-poster.mjs";
import { brandDir, brandWebPath, recordAsset } from "../brand-assets.mjs";
import { runWithFallback } from "../routines/_providers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// LinkedIn takes 1:1 first (Post Creator's own default for the platform), X and Threads too.
const FORMAT_BY_PLATFORM = { linkedin: "1:1", x: "1:1", threads: "4:5", instagram: "4:5", substack: "16:9" };

const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

/** Strip emoji. The PLYAZ system forbids them outright and models add them to social copy anyway. */
function deEmoji(s) {
  return String(s || "").replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{20E3}]/gu, "").replace(/\s{2,}/g, " ").trim();
}

function firstJsonObject(raw) {
  const s = raw.indexOf("{");
  const e = raw.lastIndexOf("}");
  if (s < 0 || e < 0) return null;
  try { return JSON.parse(raw.slice(s, e + 1)); } catch { return null; }
}

// ─── PLYAZ adapter ──────────────────────────────────────────────────────────
// Reduces a long LinkedIn post down to the handful of slots a poster template actually has.
// The templates are typographic, so the constraint that matters is LENGTH: an over-long quote
// overflows the canvas and collides with the accent word.
function plyazPosterFields(text, { platform }) {
  const prompt = [
    `You are preparing a PLYAZ poster from a ${platform} post. PLYAZ keeps released academy footballers visible, funded and connected.`,
    ``,
    `THE POST:`,
    text,
    ``,
    `Extract the poster slots. Hard constraints, the design breaks if you exceed them:`,
    `- "quote": the single sharpest line from the post, rewritten to stand alone. 90 to 150 characters. No emoji. No hashtags. No em dashes.`,
    `- "accent_word_quote": ONE word that appears verbatim inside "quote". Pick the word carrying the meaning. It gets set in flame-coloured italic.`,
    `- "headline": the takeaway, max 60 characters, sentence case.`,
    `- "headline_eyebrow": 2 to 3 words of category, e.g. "The mechanism" or "Academy football".`,
    `- "cta_pill": 2 to 4 words, an action, e.g. "Read the breakdown".`,
    `- "edge_labels": exactly 2 short uppercase strings, max 40 chars each, printed vertically down the margins.`,
    ``,
    `Never invent statistics. Never claim "10,000 players released every year", that figure is false.`,
    `Respond with ONLY a JSON object, no prose, no markdown fences.`,
  ].join("\n");

  const raw = runWithFallback(prompt, { timeoutSec: 120, cwd: ROOT }).text;
  const j = firstJsonObject(raw);
  if (!j || !j.quote) return null;

  const quote = deEmoji(j.quote).slice(0, 200);
  let accent = deEmoji(j.accent_word_quote || "").replace(/[^\p{L}\p{N}'-]/gu, "");
  // The template highlights the accent word with a word-boundary regex against the quote. If the
  // model returned a word that is not actually in the quote, the highlight silently no-ops, so
  // fall back to the longest word present rather than shipping a poster with no accent.
  if (!accent || !new RegExp(`\\b${accent.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(quote)) {
    accent = (quote.match(/\b[\p{L}]{5,}\b/gu) || []).sort((a, b) => b.length - a.length)[0] || "";
  }

  return {
    quote,
    accent_word_quote: accent,
    headline: deEmoji(j.headline || "").slice(0, 80),
    headline_eyebrow: deEmoji(j.headline_eyebrow || "The mechanism").slice(0, 30),
    cta_pill: deEmoji(j.cta_pill || "").slice(0, 28),
    edge_labels: (Array.isArray(j.edge_labels) ? j.edge_labels : [])
      .slice(0, 2).map((s) => deEmoji(s).toUpperCase().slice(0, 44)),
    foot_center: "Milestone funding · Verified backing · Club discovery",
    url: "plyaz.net",
  };
}

const ADAPTERS = {
  plyaz: {
    label: "PLYAZ Design System",
    available: () => skillInstalled(),
    unavailableHint: "install the plyaz-design skill at ~/.claude/skills/plyaz-design",
    build(text, ctx) {
      const fields = plyazPosterFields(text, ctx);
      if (!fields) return null;
      // No photo library is wired into the draft path yet, so restrict to templates that render
      // cleanly without one. pull-quote is the default: fully typographic, Playfair italic.
      const template = pickTemplate("quote", { hasPhoto: false, format: ctx.format });
      const post = template === "newsprint-type"
        ? { ...fields, headline: headlineForNewsprint(fields.headline, { hasPhoto: false }) }
        : fields;
      return { template, post };
    },
  },
};

export function posterAdapterFor(brandId) {
  return ADAPTERS[String(brandId || "").toLowerCase()] || null;
}

/**
 * Render an on-brand poster for a draft, if the brand has a design system registered.
 * Returns null (never throws) when the brand has no adapter, so callers can fall through to the
 * generative lane without special-casing.
 *
 * @returns {Promise<null | { webPath: string, file: string, template: string, format: string }>}
 */
export async function posterForDraft({ brandId, platform, text, format }) {
  const adapter = posterAdapterFor(brandId);
  if (!adapter) return null;
  if (!adapter.available()) {
    console.error(`[brand-poster] ${brandId}: adapter unavailable, ${adapter.unavailableHint}`);
    return null;
  }

  const fmt = format || FORMAT_BY_PLATFORM[platform] || "1:1";
  const built = adapter.build(text, { platform, format: fmt });
  if (!built) {
    console.error(`[brand-poster] ${brandId}: could not derive poster fields from the draft`);
    return null;
  }
  if (!TEMPLATES[built.template]) {
    console.error(`[brand-poster] ${brandId}: adapter picked unknown template ${built.template}`);
    return null;
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const file = `poster-${stamp}-${built.template}-${slug(built.post.headline || platform)}-${Date.now().toString(36)}.png`;
  const out = path.join(brandDir(brandId), file);

  await renderPoster({ template: built.template, format: fmt, post: built.post, out });

  const webPath = brandWebPath(brandId, file);
  recordAsset(brandId, {
    kind: "image",
    file,
    webPath,
    provider: `plyaz-design/${built.template}`,
    platform,
    aspect: fmt,
    prompt: built.post.quote || built.post.headline || "",
  });
  return { webPath, file, template: built.template, format: fmt };
}

// ─── CLI ────────────────────────────────────────────────────────────────────
// node scripts/lib/brand-poster.mjs --brand plyaz --platform linkedin --text "..."
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const arg = (k, d) => {
    const i = process.argv.indexOf(`--${k}`);
    return i > -1 ? process.argv[i + 1] : d;
  };
  const textArg = arg("text");
  const text = textArg && fs.existsSync(textArg) ? fs.readFileSync(textArg, "utf8") : textArg;
  if (!text) { console.error("need --text <string|file>"); process.exit(1); }
  const r = await posterForDraft({ brandId: arg("brand", "plyaz"), platform: arg("platform", "linkedin"), text });
  if (!r) { console.error("no poster produced"); process.exit(1); }
  console.log(`${r.webPath}  (${r.template} ${r.format})`);
}
