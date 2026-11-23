import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

test('local script and stylesheet release tokens match their content', () => {
  const root = new URL('../', import.meta.url);
  const html = readFileSync(new URL('index.html', root), 'utf8');
  const assets = [...html.matchAll(/(?:src|href)="([^"?:]+\.(?:js|css))\?v=release-([a-f0-9]{12})"/g)];
  assert.ok(assets.length > 0, 'the page references local release assets');
  for (const [, path, token] of assets) {
    const expected = createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex').slice(0, 12);
    assert.equal(token, expected, path);
  }
});
