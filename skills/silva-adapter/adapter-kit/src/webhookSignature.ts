/**
 * Webhook signature verification, HMAC + Bearer schemes. Generalized from
 * the Plyaz CMS webhook utils.
 *
 * CRITICAL CONTRACT: these THROW on failure, never return false. A silent
 * `false` loses audit context and lets bad signatures leak through a
 * truthiness check. Service code treats a void return as success and any
 * thrown error as 401 (with the original cause attached).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

import { AdapterError, ADAPTER_ERROR_CODES } from './errors.js';

/** Case-insensitive header lookup (header maps arrive lower/mixed case). */
export function pickHeader(headers: Record<string, string>, name: string): string | undefined {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return v;
  }
  return undefined;
}

/** Constant-time string compare that won't throw on length mismatch. */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export interface HmacVerifyInput {
  /** The signature header value the sender supplied. */
  supplied: string;
  /** Raw request body (verify against the EXACT bytes received). */
  body: string;
  /** Shared secret. */
  secret: string;
  /** Provider name for error context. */
  provider: string;
  /** Optional prefix on the supplied sig, e.g. 'sha256='. Stripped before compare. */
  prefix?: string;
}

/** Verify an HMAC-SHA256 body signature. Throws on mismatch. */
export function verifyHmacSignature(input: HmacVerifyInput): void {
  const { supplied, body, secret, provider, prefix = '' } = input;
  const expected = createHmac('sha256', secret).update(body).digest('hex');
  const normalized = prefix && supplied.startsWith(prefix) ? supplied.slice(prefix.length) : supplied;
  if (!normalized || !safeEqual(normalized, expected)) {
    throw new AdapterError(
      `${provider}: webhook HMAC signature mismatch`,
      ADAPTER_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID,
      { context: { provider, scheme: 'hmac' } },
    );
  }
}

export interface BearerVerifyInput {
  /** The Authorization header value, e.g. 'Bearer <secret>'. */
  supplied: string | undefined;
  /** Expected shared secret. */
  secret: string;
  /** Provider name for error context. */
  provider: string;
}

/** Verify a `Authorization: Bearer <secret>` shared-secret scheme. Throws on mismatch. */
export function verifyBearerSecret(input: BearerVerifyInput): void {
  const { supplied, secret, provider } = input;
  const token = supplied?.startsWith('Bearer ') ? supplied.slice('Bearer '.length) : supplied;
  if (!token || !safeEqual(token, secret)) {
    throw new AdapterError(
      `${provider}: webhook bearer secret mismatch`,
      ADAPTER_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID,
      { context: { provider, scheme: 'bearer' } },
    );
  }
}
