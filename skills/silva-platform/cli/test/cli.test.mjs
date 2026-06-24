import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { names, generate, undo, planFor } from '../forge.mjs';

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
  assert.equal(planFor('feature', n).length, 4);
});

test('feature generation writes expected files with rendered content', () => {
  const dir = mkdtempSync(join(tmpdir(), 'forge-'));
  try {
    const written = generate('feature', 'campaign', { dir });
    assert.deepEqual(written.sort(), [
      'packages/core/src/domain/campaign/CampaignService.ts',
      'packages/core/src/domain/campaign/CampaignValidator.ts',
      'packages/core/tests/campaign.test.ts',
      'packages/types/src/campaign.ts',
    ].sort());

    const service = readFileSync(join(dir, 'packages/core/src/domain/campaign/CampaignService.ts'), 'utf8');
    assert.match(service, /export class CampaignService extends BaseDomainService<Campaign>/);
    assert.match(service, /CAMPAIGN_SERVICE_KEY = 'campaigns'/);
    assert.match(service, /eventPrefix = 'campaign'/);

    const type = readFileSync(join(dir, 'packages/types/src/campaign.ts'), 'utf8');
    assert.match(type, /export interface Campaign \{/);

    // No unreplaced placeholders anywhere.
    for (const f of written) {
      assert.doesNotMatch(readFileSync(join(dir, f), 'utf8'), /\{\{\w+\}\}/);
    }

    // Manifest written.
    assert.ok(existsSync(join(dir, '.forge-manifest.json')));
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
