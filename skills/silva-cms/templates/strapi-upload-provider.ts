/**
 * TEMPLATE, Strapi v5 custom upload provider that DELEGATES uploads to YOUR
 * API instead of Strapi's disk/CDN. Editors drop files in Strapi admin; the
 * bytes POST to your `/api/v1/files/upload`, which routes through your own
 * storage layer (Supabase/R2/S3). Strapi stores only your file id + a stable
 * URL. This keeps storage, auth, and audit centralized in your platform.
 *
 * Ship as its OWN node module (own package.json) wired via a `file:` dep, 
 * NOT a relative path string. Strapi resolves the provider name through Node
 * module resolution; a relative path resolves against the upload plugin's
 * dir inside node_modules and silently fails, so uploads fall back to
 * Strapi's CDN. (Strapi docs → Media Library providers → Creating providers.)
 *
 * Build with `tsc` before `strapi build` (Strapi Cloud installs with
 * --ignore-scripts, so `prepare` won't run). `main` → dist/index.js.
 *
 * Env:
 *   PLYAZ_API_BASE_URL        your API host, scheme, no trailing slash
 *   STRAPI_TO_PLYAZ_API_TOKEN service-account bearer (same value on your API)
 *   PLYAZ_CMS_BUCKET          default 'cms-media'
 */
import type { Readable } from 'node:stream';

interface StrapiFile {
  hash: string;
  ext: string;
  mime: string;
  size: number;
  name: string;
  buffer?: Buffer;
  stream?: Readable;
  url?: string;
  width?: number;
  height?: number;
  provider_metadata?: Record<string, unknown>;
}
interface ProviderOptions {
  apiBaseUrl?: string;
  apiToken?: string;
  bucket?: string;
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

const provider = {
  init(opts: ProviderOptions) {
    const apiBaseUrl = (opts.apiBaseUrl ?? '').replace(/\/+$/, '');
    const apiToken = opts.apiToken ?? '';
    const bucket = opts.bucket ?? 'cms-media';

    // Boot-tolerant: missing env DEGRADES to "fails at first upload" instead
    // of crashing Strapi. Admin UI + content browsing still work.
    if (!apiBaseUrl || !apiToken) {
      // eslint-disable-next-line no-console
      console.warn('[upload-plyaz] DISABLED: missing PLYAZ_API_BASE_URL / STRAPI_TO_PLYAZ_API_TOKEN');
      const fail = async (): Promise<never> => {
        throw new Error('upload-plyaz not configured');
      };
      return { upload: fail, uploadStream: fail, delete: fail, checkFileSize: () => undefined };
    }
    // eslint-disable-next-line no-console
    console.info(`[upload-plyaz] ENABLED → ${apiBaseUrl} (bucket=${bucket})`);

    // NOTE the FULL path `/api/v1/...`, Nest setGlobalPrefix('api') + URI
    // version 'v'. Collapsing to `/v1/...` is a 404 on the gateway.
    const uploadUrl = `${apiBaseUrl}/api/v1/files/upload`;
    const deleteUrl = (id: string): string => `${apiBaseUrl}/api/v1/files/${encodeURIComponent(id)}`;

    async function send(file: StrapiFile, body: Buffer | Readable): Promise<void> {
      const buffer = Buffer.isBuffer(body) ? body : await streamToBuffer(body);
      // Copy into a fresh ArrayBuffer-backed Uint8Array so Blob accepts it
      // under Strapi Cloud's stricter TS lib (no SharedArrayBuffer ambiguity).
      const bytes = new Uint8Array(buffer.byteLength);
      bytes.set(buffer);

      // Web FormData + Blob (Node 18+ globals). Do NOT use the `form-data`
      // stream lib: undici won't set Content-Length on a Node stream body and
      // the multer receiver hits "Multipart: Unexpected end of form".
      const form = new FormData();
      form.append('file', new Blob([bytes], { type: file.mime }), `${file.hash}${file.ext}`);
      form.append('bucket', bucket);
      form.append('category', 'cms_asset');
      form.append('entityType', 'cms');
      form.append('isPublic', 'true'); // CMS media renders via plain <img src>

      // Don't set Content-Type, fetch adds the multipart boundary itself.
      const res = await fetch(uploadUrl, { method: 'POST', headers: { Authorization: `Bearer ${apiToken}` }, body: form });
      if (!res.ok) throw new Error(`upload failed: ${res.status} ${await res.text().catch(() => '')}`);

      const json = (await res.json()) as { data?: { id?: string; publicUrl?: string; url?: string }; id?: string; publicUrl?: string };
      const payload = json.data ?? json;
      if (!payload?.id) throw new Error('upload returned no file id');

      file.url = payload.publicUrl ?? payload.url ?? `${apiBaseUrl}/api/v1/files/${payload.id}/signed-url?redirect=1`;
      file.provider_metadata = { plyazId: payload.id, bucket };
    }

    return {
      upload(file: StrapiFile) {
        if (!file.buffer) throw new Error('file.buffer missing');
        return send(file, file.buffer);
      },
      uploadStream(file: StrapiFile) {
        if (!file.stream) throw new Error('file.stream missing');
        return send(file, file.stream);
      },
      async delete(file: StrapiFile) {
        const id = file?.provider_metadata?.plyazId as string | undefined;
        if (!id) return;
        const res = await fetch(deleteUrl(id), { method: 'DELETE', headers: { Authorization: `Bearer ${apiToken}` } });
        if (!res.ok && res.status !== 404) throw new Error(`delete failed: ${res.status}`);
      },
      checkFileSize(file: StrapiFile, options: { sizeLimit?: number }) {
        if (typeof options?.sizeLimit === 'number' && file.size > options.sizeLimit) {
          throw new Error(`File ${file.size} exceeds limit ${options.sizeLimit}`);
        }
      },
    };
  },
};

// `export =` emits `module.exports = provider` so Strapi's
// `require('strapi-provider-upload-plyaz').init` resolves. `export default`
// would compile to `exports.default` and Strapi reads `.init` as undefined.
export = provider;
