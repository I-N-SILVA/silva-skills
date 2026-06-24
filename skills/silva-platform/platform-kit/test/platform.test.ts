import assert from 'node:assert/strict';
import { test, beforeEach } from 'node:test';

import {
  BaseDomainService,
  Core,
  InMemoryRepository,
  NotFoundError,
  PackageLogger,
  ServiceRegistry,
  ValidationError,
  getBoolEnv,
  getNumEnv,
  hasEnv,
  redact,
  requireEnv,
  type LogRecord,
  type Repository,
} from '../src/index.js';

interface Widget {
  id: string;
  name: string;
}

class WidgetService extends BaseDomainService<Widget> {
  protected readonly repository: Repository<Widget>;
  protected readonly eventPrefix = 'widget';
  readonly events: string[] = [];
  constructor() {
    super();
    this.repository = new InMemoryRepository<Widget>();
  }
  protected override async beforeCreate(input: Widget): Promise<Widget> {
    if (!input.name) throw new ValidationError('name required', 'VALIDATION_FAILED');
    return input;
  }
  protected override emit(event: string): void {
    this.events.push(event);
  }
}

beforeEach(() => Core.reset());

test('config helpers parse env correctly', () => {
  process.env.FLAG_ON = 'YES';
  process.env.COUNT = '42';
  assert.equal(getBoolEnv('FLAG_ON'), true);
  assert.equal(getBoolEnv('MISSING', false), false);
  assert.equal(getNumEnv('COUNT'), 42);
  assert.equal(getNumEnv('MISSING', 7), 7);
  assert.equal(hasEnv('FLAG_ON', 'COUNT'), true);
  assert.equal(hasEnv('FLAG_ON', 'NOPE'), false);
  assert.throws(() => requireEnv('DEFINITELY_MISSING'));
});

test('logger redacts sensitive keys and emits structured records', () => {
  const records: LogRecord[] = [];
  const log = new PackageLogger({ scope: 'test', transport: (r) => records.push(r), minLevel: 'debug' });
  log.info('login', { email: 'a@b.com', password: 'hunter2', nested: { token: 'abc' } });
  assert.equal(records.length, 1);
  assert.equal(records[0]?.scope, 'test');
  const meta = records[0] as unknown as { password: string; nested: { token: string }; email: string };
  assert.equal(meta.password, '[REDACTED]');
  assert.equal(meta.nested.token, '[REDACTED]');
  assert.equal(meta.email, 'a@b.com');
});

test('redact handles circular references without throwing', () => {
  const obj: Record<string, unknown> = { a: 1 };
  obj.self = obj;
  const safe = redact(obj, ['secret']) as Record<string, unknown>;
  assert.equal(safe.self, '[Circular]');
});

test('ServiceRegistry resolves sync + async, throws on missing', () => {
  ServiceRegistry.clear();
  ServiceRegistry.register('sync', () => ({ v: 1 }));
  ServiceRegistry.registerAsync('async', async () => ({ v: 2 }));
  assert.deepEqual(ServiceRegistry.get('sync'), { v: 1 });
  assert.throws(() => ServiceRegistry.get('async')); // async needs getAsync
  assert.throws(() => ServiceRegistry.get('ghost'));
});

test('Core.initialize registers services; resolve via Core.get', () => {
  Core.initialize({ services: [{ key: 'widgets', factory: () => new WidgetService() }] });
  const a = Core.get<WidgetService>('widgets');
  const b = Core.get<WidgetService>('widgets');
  assert.equal(a, b); // singleton
});

test('BaseDomainService CRUD + lifecycle hooks + events', async () => {
  const svc = new WidgetService();
  const created = await svc.create({ id: 'w1', name: 'Gear' });
  assert.equal(created.name, 'Gear');
  assert.deepEqual(await svc.getById('w1'), created);
  await svc.patch('w1', { name: 'Cog' });
  assert.equal((await svc.getById('w1')).name, 'Cog');
  await svc.delete('w1');
  assert.deepEqual(svc.events, ['widget:created', 'widget:updated', 'widget:deleted']);
});

test('BaseDomainService throws NotFoundError + validation gate', async () => {
  const svc = new WidgetService();
  await assert.rejects(svc.getById('nope'), (e: NotFoundError) => e.code === 'NOT_FOUND');
  await assert.rejects(svc.create({ id: 'x', name: '' }), (e: ValidationError) => e instanceof ValidationError);
});

test('Core.cache works out of the box with TTL', () => {
  Core.initialize();
  Core.cache.set('k', 99, 10_000);
  assert.equal(Core.cache.get<number>('k'), 99);
  Core.cache.set('expired', 1, -1);
  assert.equal(Core.cache.get('expired'), undefined);
});
