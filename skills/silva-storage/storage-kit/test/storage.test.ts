import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BaseStorageAdapter, InMemoryStorageAdapter, StorageError } from '../src/index.js';

const bytes = (s: string): Uint8Array => new TextEncoder().encode(s);

test('put/get/exists/delete round-trip', async () => {
  const s = new InMemoryStorageAdapter();
  const file = await s.put('a/b.txt', bytes('hello'), { contentType: 'text/plain' });
  assert.equal(file.size, 5);
  assert.equal(file.isPublic, false);
  assert.equal(await s.exists('a/b.txt'), true);

  const obj = await s.get('a/b.txt');
  assert.equal(new TextDecoder().decode(obj?.bytes), 'hello');

  await s.delete('a/b.txt');
  assert.equal(await s.exists('a/b.txt'), false);
  assert.equal(await s.get('a/b.txt'), null);
});

test('public objects get a stable url; private need signing', async () => {
  const s = new InMemoryStorageAdapter({ baseUrl: 'https://cdn.example.com/bucket' });
  const pub = await s.put('logo.png', bytes('x'), { isPublic: true });
  assert.equal(pub.publicUrl, 'https://cdn.example.com/bucket/logo.png');

  const priv = await s.put('secret.pdf', bytes('y'));
  assert.equal(priv.publicUrl, undefined);
  const signed = await s.getSignedUrl('secret.pdf', 1000);
  assert.match(signed.url, /sig=test/);
  assert.ok(new Date(signed.expiresAt).getTime() > Date.now());
});

test('signing a missing object throws NOT_FOUND', async () => {
  const s = new InMemoryStorageAdapter();
  await assert.rejects(s.getSignedUrl('nope'), (e: StorageError) => e.code === 'STORAGE_NOT_FOUND');
});

test('list filters by prefix', async () => {
  const s = new InMemoryStorageAdapter();
  await s.put('cms/a.png', bytes('1'), {});
  await s.put('cms/b.png', bytes('2'), {});
  await s.put('docs/c.pdf', bytes('3'), {});
  assert.deepEqual((await s.list('cms/')).sort(), ['cms/a.png', 'cms/b.png']);
});

test('optional methods throw NOT_IMPLEMENTED on a bare Base subclass', async () => {
  class Bare extends BaseStorageAdapter {
    readonly name = 'bare';
    readonly capabilities = { signedUrls: false, publicBuckets: false, multipart: false };
    async put(): Promise<never> { throw new Error('n/a'); }
    async get(): Promise<null> { return null; }
    async delete(): Promise<void> {}
    async exists(): Promise<boolean> { return false; }
  }
  await assert.rejects(new Bare().getSignedUrl('k'), (e: StorageError) => e.code === 'STORAGE_NOT_IMPLEMENTED');
});
