/**
 * Centralized environment access. EVERY package reads env through these, 
 * never `process.env.X` scattered around the codebase. One place to add
 * validation, defaults, and capability checks.
 *
 * Generalized from @plyaz/config.
 */
import { ConfigError, PLATFORM_ERROR_CODES } from './errors.js';

type EnvSource = Record<string, string | undefined>;

function source(): EnvSource {
  return typeof process !== 'undefined' && process.env ? process.env : {};
}

/** Typed get with default. */
export function getEnv(key: string, fallback = ''): string {
  return source()[key] ?? fallback;
}

/** Throws ConfigError if unset, use for required secrets at boot. */
export function requireEnv(key: string): string {
  const v = source()[key];
  if (v === undefined || v === '') {
    throw new ConfigError(`Missing required env var: ${key}`, PLATFORM_ERROR_CODES.CONFIG_MISSING, {
      context: { key },
      userMessage: 'The service is misconfigured.',
    });
  }
  return v;
}

/** Parses '1'|'true'|'yes'|'on' (case-insensitive) as true. */
export function getBoolEnv(key: string, fallback = false): boolean {
  const v = source()[key];
  if (v === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(v.trim().toLowerCase());
}

/** Number.parseFloat with NaN guard → fallback. */
export function getNumEnv(key: string, fallback = 0): number {
  const v = source()[key];
  if (v === undefined) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Capability check, "is this integration configured?" Drives graceful degradation. */
export function hasEnv(...keys: string[]): boolean {
  const s = source();
  return keys.every((k) => s[k] !== undefined && s[k] !== '');
}

export function isProduction(): boolean {
  return getEnv('NODE_ENV') === 'production';
}
