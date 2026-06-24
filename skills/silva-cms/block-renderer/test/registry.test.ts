import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BlockRegistry, UnknownBlockError, type ContentBlock } from '../src/index.js';

// Render to STRINGS, so the engine is testable with zero React/DOM deps.
function stringRegistry(opts = {}) {
  return new BlockRegistry<string>(opts)
    .registerMany({
      paragraph: (b) => `<p>${b.text ?? ''}</p>`,
      heading: (b) => `<h${b.props?.level ?? 2}>${b.text ?? ''}</h${b.props?.level ?? 2}>`,
      list: (_b, { renderChildren }) => `<ul>${renderChildren().join('')}</ul>`,
      'list-item': (b) => `<li>${b.text ?? ''}</li>`,
    });
}

const sample: ContentBlock[] = [
  { kind: 'heading', text: 'Title', props: { level: 1 } },
  { kind: 'paragraph', text: 'Hello world' },
  { kind: 'list', children: [{ kind: 'list-item', text: 'a' }, { kind: 'list-item', text: 'b' }] },
];

test('renders standard blocks and recurses into children', () => {
  const html = stringRegistry().render(sample, undefined).join('');
  assert.equal(html, '<h1>Title</h1><p>Hello world</p><ul><li>a</li><li>b</li></ul>');
});

test('custom kinds register and override', () => {
  const reg = stringRegistry().register('campaign-card', (b) => `[campaign:${b.props?.id}]`);
  const out = reg.render([{ kind: 'campaign-card', props: { id: 42 } }], undefined).join('');
  assert.equal(out, '[campaign:42]');
  assert.equal(reg.has('campaign-card'), true);
  assert.ok(reg.kinds().includes('paragraph'));
});

test('unknown kind uses placeholder by default-config', () => {
  const reg = stringRegistry({ placeholder: (kind) => `<!--unknown:${kind}-->` });
  const out = reg.render([{ kind: 'mystery' }], undefined).join('');
  assert.equal(out, '<!--unknown:mystery-->');
});

test('strict mode throws UnknownBlockError on unknown kind', () => {
  const reg = stringRegistry({ strict: true });
  assert.throws(
    () => reg.render([{ kind: 'mystery' }], undefined),
    (e: UnknownBlockError) => e instanceof UnknownBlockError && e.code === 'BLOCK_KIND_UNKNOWN',
  );
});

test('fallback renderer wins over placeholder', () => {
  const reg = stringRegistry({
    fallback: (b) => `<span data-kind="${b.kind}"/>`,
    placeholder: () => 'should-not-be-used',
  });
  assert.equal(reg.render([{ kind: 'x' }], undefined).join(''), '<span data-kind="x"/>');
});

test('context flows to renderers; keys are stable', () => {
  const reg = new BlockRegistry<string, { prefix: string }>().register(
    'paragraph',
    (b, { context, key }) => `${context.prefix}:${key}:${b.text}`,
  );
  const out = reg.render([{ kind: 'paragraph', text: 'a' }, { kind: 'paragraph', text: 'b' }], { prefix: 'P' });
  assert.deepEqual(out, ['P:root.0:a', 'P:root.1:b']);
});

test('empty / undefined block arrays render to nothing', () => {
  const reg = stringRegistry();
  assert.deepEqual(reg.render(undefined, undefined), []);
  assert.deepEqual(reg.render([], undefined), []);
});
