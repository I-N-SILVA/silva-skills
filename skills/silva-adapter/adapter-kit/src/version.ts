/**
 * Response-contract version dispatch. Generalized from the Plyaz CMS
 * version helper. Lets an adapter contract evolve (v1 → v2) with ZERO
 * call-site churn: append a mapper + (optionally) bump the default.
 *
 * Bridges the runtime ↔ compile-time gap at the version boundary: the
 * requested version arrives as a plain string from a call-site option;
 * the mapper registry is keyed by literal strings; the handler's return
 * type is generic on the caller's V. This module isolates the single
 * boundary cast so individual handlers stay clean.
 *
 * Adding a version later means:
 *   1. append to the contract's `versions`
 *   2. add a mapper to the registry
 *   3. (optionally) bump `defaultVersion`
 * No refactor of call sites.
 */
import { AdapterError, ADAPTER_ERROR_CODES } from './errors.js';

export interface VersionSelectInput {
  /** Caller-supplied version (e.g. options?.version). undefined → use defaultVersion. */
  requested?: string;
  /** Contract default. undefined for single-version actions, then `requested` is required. */
  defaultVersion?: string;
  /** Allowed versions. Validated against; unknown requests throw. */
  allowed: ReadonlyArray<string>;
  /** Used in error messages so the source is obvious. */
  actionName: string;
}

/**
 * Resolve a version string against the contract's allowed list. Throws on
 * unknown/missing versions so callers see misuse immediately.
 *  - VERSION_UNKNOWN on caller-supplied junk → map to HTTP 400.
 *  - CONTRACT_MISCONFIGURED on missing defaultVersion for an unpinned
 *    request → kernel-level misconfig, 500.
 */
export function resolveVersion(input: VersionSelectInput): string {
  const { requested, defaultVersion, allowed, actionName } = input;

  if (requested && !allowed.includes(requested)) {
    throw new AdapterError(
      `${actionName}: unknown version '${requested}'. Supported: ${allowed.join(', ') || '(none)'}`,
      ADAPTER_ERROR_CODES.VERSION_UNKNOWN,
      { context: { action: actionName, requestedVersion: requested, allowedVersions: [...allowed] } },
    );
  }

  const resolved = requested ?? defaultVersion;
  if (!resolved) {
    throw new AdapterError(
      `${actionName}: no version requested and contract has no defaultVersion`,
      ADAPTER_ERROR_CODES.CONTRACT_MISCONFIGURED,
      { context: { action: actionName, field: 'defaultVersion' } },
    );
  }
  return resolved;
}

/**
 * Pick a mapper from a version-keyed registry. The generic `Out` is the
 * caller's expected return type, enforced at the boundary so adapter
 * bodies need no casts. Runtime safety comes from `resolveVersion` having
 * validated `resolved` against the allow-list first.
 *
 * Throws CONTRACT_MISCONFIGURED if the registry lacks a mapper for an
 * allowed version (registry/contract drift), so a contract bump that
 * forgot the matching mapper surfaces at the first call.
 */
export function selectMapper<
  Registry extends Record<string, (...args: never[]) => unknown>,
  Out,
>(
  registry: Registry,
  resolved: string,
  actionName: string,
): (...args: Parameters<Registry[keyof Registry]>) => Out {
  const mapper = registry[resolved];
  if (!mapper) {
    throw new AdapterError(
      `${actionName}: no mapper registered for version '${resolved}'`,
      ADAPTER_ERROR_CODES.CONTRACT_MISCONFIGURED,
      { context: { action: actionName, field: `mappers[${resolved}]` } },
    );
  }
  return mapper as unknown as (...args: Parameters<Registry[keyof Registry]>) => Out;
}
