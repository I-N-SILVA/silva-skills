import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";
const DIR = path.join(process.cwd(), "public", "generated");
const TYPES: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };

// Serve runtime-generated images. Next's static handler only serves public/ files that existed when
// `next start` booted, so images made after startup 404 from /generated/*. Reading from disk here works
// regardless of when the file was created. Path is sanitized to the generated dir (no traversal).
export async function GET(_req: Request, { params }: { params: { name: string } }) {
  const name = path.basename(params.name || "");
  const file = path.join(DIR, name);
  if (!file.startsWith(DIR) || !fs.existsSync(file)) return new Response("not found", { status: 404 });
  const body = fs.readFileSync(file);
  return new Response(body, {
    headers: { "Content-Type": TYPES[path.extname(name).toLowerCase()] || "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
