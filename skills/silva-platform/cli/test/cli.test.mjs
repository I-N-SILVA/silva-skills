import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { names, generate, generateAdapter, undo, planFor } from '../forge.mjs';

test('names normalizes any casing', () => {
  for (const input of ['campaign', 'campaigns', 'Campaign']) {
    const n = names(input);
    assert.equal(n.Name, 'Campaign');
    assert.equal(n.name, 'campaign');
    assert.equal(n.Names, 'Campaigns');
    assert.equal(n.names, 'campaigns');
    assert.equal(n.key, 'campaigns');
    assert.equal(n.kebab, 'campaign');
    assert.equal(n.CONST, 'CAMPAIGN');
  }
});

test('names handles multi-word + y-plural', () => {
  const n = names('user-profile');
  assert.equal(n.Name, 'UserProfile');
  assert.equal(n.kebab, 'user-profile');
  assert.equal(n.CONST, 'USER_PROFILE');

  const c = names('category');
  assert.equal(c.Names, 'Categories');
  assert.equal(c.names, 'categories');
});

test('planFor returns the right file set per command', () => {
  const n = names('order');
  assert.equal(planFor('type', n).length, 1);
  assert.equal(planFor('service', n).length, 3);
  assert.equal(planFor('feature', n).length, 7); // type, service, validator, controller, module, hook, test
  assert.equal(planFor('feature', n, { backendOnly: true }).length, 6); // drops the hook
  assert.equal(planFor('feature', n, { frontendOnly: true }).length, 5); // drops controller + module
});

test('feature generation writes the full stack with rendered content', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-'));
  try {
    const written = generate('feature', 'campaign', { dir });
    assert.deepEqual(written.sort(), [
      'packages/core/src/backend/campaign/CampaignController.ts',
      'packages/core/src/backend/campaign/CampaignModule.ts',
      'packages/core/src/domain/campaign/CampaignService.ts',
      'packages/core/src/domain/campaign/CampaignValidator.ts',
      'packages/core/src/frontend/campaign/useCampaigns.ts',
      'packages/core/tests/campaign.test.ts',
      'packages/types/src/campaign.ts',
    ].sort());

    const service = readFileSync(join(dir, 'packages/core/src/domain/campaign/CampaignService.ts'), 'utf8');
    assert.match(service, /export class CampaignService extends BaseDomainService<Campaign>/);
    assert.match(service, /CAMPAIGN_SERVICE_KEY = 'campaigns'/);
    assert.match(service, /eventPrefix = 'campaign'/);

    const controller = readFileSync(join(dir, 'packages/core/src/backend/campaign/CampaignController.ts'), 'utf8');
    assert.match(controller, /@Controller\(\{ path: 'campaigns', version: '1' \}\)/);
    assert.match(controller, /export class CampaignController/);

    const hook = readFileSync(join(dir, 'packages/core/src/frontend/campaign/useCampaigns.ts'), 'utf8');
    assert.match(hook, /export function useCampaigns\(\): UseCampaignsResult/);

    const type = readFileSync(join(dir, 'packages/types/src/campaign.ts'), 'utf8');
    assert.match(type, /export interface Campaign \{/);

    // No unreplaced placeholders anywhere.
    for (const f of written) {
      assert.doesNotMatch(readFileSync(join(dir, f), 'utf8'), /\{\{\w+\}\}/);
    }

    assert.ok(existsSync(join(dir, '.forge-manifest.json')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('layer flags trim the stack', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-'));
  try {
    const be = generate('feature', 'order', { dir, backendOnly: true });
    assert.ok(be.some((f) => f.endsWith('OrderController.ts')));
    assert.ok(!be.some((f) => f.includes('/frontend/')));
    undo({ dir });

    const fe = generate('feature', 'order', { dir, frontendOnly: true });
    assert.ok(fe.some((f) => f.endsWith('useOrders.ts')));
    assert.ok(!fe.some((f) => f.includes('/backend/')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--with-adapter adds the adapter file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-'));
  try {
    const written = generate('feature', 'payment', { dir, withAdapter: true });
    assert.ok(written.includes('packages/payment/src/BasePaymentAdapter.ts'));
    const adapter = readFileSync(join(dir, 'packages/payment/src/BasePaymentAdapter.ts'), 'utf8');
    assert.match(adapter, /export abstract class BasePaymentAdapter/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('adapter command scaffolds a vendor adapter + contract test', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-'));
  try {
    const written = generateAdapter('sanity', 'cms', { dir });
    assert.deepEqual(written.sort(), [
      'packages/cms/src/adapters/sanity/client.ts',
      'packages/cms/src/adapters/sanity/index.ts',
      'packages/cms/src/adapters/sanity/mappers.ts',
      'packages/cms/tests/sanity.contract.test.ts',
    ].sort());

    const index = readFileSync(join(dir, 'packages/cms/src/adapters/sanity/index.ts'), 'utf8');
    assert.match(index, /export class SanityCmsAdapter extends BaseCmsAdapter/);
    assert.match(index, /readonly name = 'sanity'/);

    const mappers = readFileSync(join(dir, 'packages/cms/src/adapters/sanity/mappers.ts'), 'utf8');
    assert.match(mappers, /export function mapSanityCms\(raw: unknown\): Cms/);

    const ctest = readFileSync(join(dir, 'packages/cms/tests/sanity.contract.test.ts'), 'utf8');
    assert.match(ctest, /CMS_CONTRACT: AdapterContractSpec/);
    assert.match(ctest, /checkAdapterContract\(adapter, CMS_CONTRACT\)/);

    for (const f of written) {
      assert.doesNotMatch(readFileSync(join(dir, f), 'utf8'), /\{\{\w+\}\}/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('undo rolls back the last generation', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-'));
  try {
    const written = generate('feature', 'invoice', { dir });
    for (const f of written) assert.ok(existsSync(join(dir, f)));
    undo({ dir });
    for (const f of written) assert.equal(existsSync(join(dir, f)), false);
    assert.equal(existsSync(join(dir, '.forge-manifest.json')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('dry run writes nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-'));
  try {
    const written = generate('feature', 'ghost', { dir, dry: true });
    assert.equal(written.length, 0);
    assert.equal(existsSync(join(dir, 'packages/types/src/ghost.ts')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
