/**
 * checkAdapterContract, a runner-agnostic harness that asserts a vendor
 * adapter satisfies its Base<X>Adapter contract. Run the SAME spec against
 * every vendor adapter plus the mock, so "swap the vendor, the tests still
 * pass" is enforced mechanically rather than by hope.
 *
 * It is purely structural (no method calls, no network, no side effects): it
 * checks that required + optional methods exist, the declared capability keys
 * are present, and `name` matches when pinned. Whether a required method is
 * actually wired (vs an inherited throwing default) is the job of the
 * vendor-specific integration test that exercises it against a mock server,
 * not this generic harness.
 *
 * Returns { ok, issues } so it composes with any test runner:
 *
 *   import { test } from 'node:test';
 *   import assert from 'node:assert/strict';
 *   import { checkAdapterContract } from '@yourorg/adapter-kit';
 *
 *   for (const make of [() => new StrapiCmsAdapter(cfg), () => new MockCmsAdapter()]) {
 *     test(`${make().name} satisfies the cms contract`, () => {
 *       const { ok, issues } = checkAdapterContract(make(), CMS_CONTRACT);
 *       assert.ok(ok, issues.join('\n'));
 *     });
 *   }
 */

export interface AdapterContractSpec {
  /** Expected `adapter.name`. Omit to skip the check. */
  name?: string;
  /** Methods that MUST be declared on the adapter surface. */
  required: string[];
  /** Methods that should at least be declared (Base provides throwing defaults). */
  optional?: string[];
  /** Keys expected on `adapter.capabilities`. */
  capabilities?: string[];
}

export interface AdapterContractResult {
  ok: boolean;
  issues: string[];
}

function hasMethod(adapter: object, method: string): boolean {
  const value = (adapter as Record<string, unknown>)[method];
  return typeof value === 'function';
}

export function checkAdapterContract(adapter: object, spec: AdapterContractSpec): AdapterContractResult {
  const issues: string[] = [];

  if (spec.name !== undefined) {
    const actual = (adapter as { name?: unknown }).name;
    if (actual !== spec.name) issues.push(`name mismatch: expected '${spec.name}', got '${String(actual)}'`);
  }

  const caps = (adapter as { capabilities?: Record<string, unknown> }).capabilities;
  for (const key of spec.capabilities ?? []) {
    if (!caps || !(key in caps)) issues.push(`missing capability flag: '${key}'`);
  }

  for (const method of spec.required) {
    if (!hasMethod(adapter, method)) issues.push(`required method missing: '${method}'`);
  }

  for (const method of spec.optional ?? []) {
    if (!hasMethod(adapter, method)) {
      issues.push(`optional method '${method}' is not declared (should at least inherit a throwing default)`);
    }
  }

  return { ok: issues.length === 0, issues };
}
