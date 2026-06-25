import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ADAPTER_ERROR_CODES,
  AdapterError,
  adapterNotImplemented,
  checkAdapterContract,
  createCircuitBreaker,
  createInstrumentedAdapter,
  createServiceFacade,
  resolveVersion,
  selectMapper,
  verifyBearerSecret,
  verifyHmacSignature,
} from '../src/index.js';

test('instrumented adapter fires lifecycle hooks and preserves return', async () => {
  const calls: string[] = [];
  class Svc {
    async greet(name: string): Promise<string> {
      return `hi ${name}`;
    }
  }
  const wrapped = createInstrumentedAdapter(new Svc(), {
    onRequest: (e) => calls.push(`req:${e.action}`),
    onResponse: (e) => calls.push(`res:${e.action}:${e.durationMs >= 0}`),
  });
  assert.equal(await wrapped.greet('ian'), 'hi ian');
  assert.deepEqual(calls, ['req:greet', 'res:greet:true']);
  assert.equal(wrapped.$has('greet'), true);
  assert.deepEqual(wrapped.$actions(), ['greet']);
});

test('circuit breaker opens after threshold then fails fast', async () => {
  const states: string[] = [];
  const breaker = createCircuitBreaker({
    provider: 'test',
    failureThreshold: 2,
    cooldownMs: 10_000,
    onCircuitChange: (e) => states.push(e.state),
  });
  const boom = async (): Promise<never> => {
    throw new Error('upstream down');
  };
  await assert.rejects(breaker.execute(boom));
  await assert.rejects(breaker.execute(boom));
  assert.equal(breaker.state, 'open');
  await assert.rejects(breaker.execute(boom), (err: AdapterError) => {
    return err.code === ADAPTER_ERROR_CODES.CIRCUIT_OPEN;
  });
  assert.ok(states.includes('open'));
});

test('version resolver rejects unknown and selectMapper dispatches', () => {
  assert.throws(
    () => resolveVersion({ requested: 'v9', allowed: ['v1'], actionName: 'x' }),
    (err: AdapterError) => err.code === ADAPTER_ERROR_CODES.VERSION_UNKNOWN,
  );
  const registry = { v1: (n: number): number => n * 2 };
  const map = selectMapper<typeof registry, number>(registry, 'v1', 'x');
  assert.equal(map(21), 42);
});

test('webhook signature verifiers throw (never silently false)', () => {
  const secret = 'shh';
  const body = '{"event":"publish"}';
  // Bearer happy path: no throw.
  verifyBearerSecret({ supplied: `Bearer ${secret}`, secret, provider: 'p' });
  assert.throws(
    () => verifyBearerSecret({ supplied: 'Bearer wrong', secret, provider: 'p' }),
    (err: AdapterError) => err.code === ADAPTER_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID,
  );
  assert.throws(() =>
    verifyHmacSignature({ supplied: 'sha256=deadbeef', body, secret, provider: 'p', prefix: 'sha256=' }),
  );
});

test('facade throws until resolver registered, then proxies', () => {
  const { facade, setResolver, isConfigured } = createServiceFacade<{ ping: () => string }>('demo');
  assert.equal(isConfigured(), false);
  assert.throws(() => facade.ping());
  setResolver(() => ({ ping: () => 'pong' }));
  assert.equal(isConfigured(), true);
  assert.equal(facade.ping(), 'pong');
});

test('checkAdapterContract passes a compliant adapter and flags a broken one', () => {
  const spec = {
    name: 'good',
    required: ['fetchById', 'list'],
    optional: ['create'],
    capabilities: ['realtime'],
  };

  class GoodAdapter {
    readonly name = 'good';
    readonly capabilities = { realtime: true };
    async fetchById(): Promise<null> { return null; }
    async list(): Promise<unknown[]> { return []; }
    async create(): Promise<never> { throw adapterNotImplemented(this.name, 'create'); } // optional stub is fine
  }
  const good = checkAdapterContract(new GoodAdapter(), spec);
  assert.deepEqual(good, { ok: true, issues: [] });

  class BrokenAdapter {
    readonly name = 'wrong';
    readonly capabilities = {};
    // required `list` missing entirely; wrong name; missing capability key
    async fetchById(): Promise<null> { return null; }
  }
  const broken = checkAdapterContract(new BrokenAdapter(), spec);
  assert.equal(broken.ok, false);
  assert.ok(broken.issues.some((i) => i.includes('name mismatch')));
  assert.ok(broken.issues.some((i) => i.includes("missing capability flag: 'realtime'")));
  assert.ok(broken.issues.some((i) => i.includes("required method missing: 'list'")));
});
