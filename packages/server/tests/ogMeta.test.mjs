import test from 'node:test';
import assert from 'node:assert/strict';
import {
  injectShareMeta,
  resolveRequestOrigin,
  resolveShareMeta,
} from '../dist/ogMeta.js';

test('resolveRequestOrigin honors reverse-proxy x-forwarded-proto and x-forwarded-host', () => {
  const origin = resolveRequestOrigin({
    'x-forwarded-proto': 'https, http',
    'x-forwarded-host': 'games.one-line.example',
    host: '127.0.0.1:3000',
  });
  assert.equal(origin, 'https://games.one-line.example');
});

test('resolveShareMeta selects game-specific 1200x630 JPEG image and room invite title', () => {
  const meta = resolveShareMeta('/harbor-race?room=ab12cd', 'https://play.example.com');
  assert.equal(meta.imageUrl, 'https://play.example.com/images/og/harbor-race.jpg');
  assert.equal(meta.url, 'https://play.example.com/harbor-race?room=ab12cd');
  assert.match(meta.title, /AB12CD/);
  assert.match(meta.title, /Harbor Race/);
});

test('resolveShareMeta maps root /?room=XYZ to Monopoly OG image and escapes XSS cleanly', () => {
  const meta = resolveShareMeta('/?room=wxyz"><script>', 'https://play.example.com');
  assert.equal(meta.imageUrl, 'https://play.example.com/images/og/monopoly.jpg');
  assert.ok(!meta.title.includes('<script>'));

  const template = `<!doctype html><html><head><title>Old</title><!-- OG_META_START --><!-- OG_META_END --></head><body></body></html>`;
  const rendered = injectShareMeta(template, meta);
  assert.ok(rendered.includes('property="og:image" content="https://play.example.com/images/og/monopoly.jpg"'));
  assert.ok(rendered.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(!rendered.includes('<script>'));
});

test('resolveShareMeta returns hub OG image for / and dedicated images for all 6 games', () => {
  const paths = [
    ['/', '/images/og/hub.jpg'],
    ['/monopoly', '/images/og/monopoly.jpg'],
    ['/battleship', '/images/og/battleship.jpg'],
    ['/harbor-race', '/images/og/harbor-race.jpg'],
    ['/harbor-stack', '/images/og/harbor-stack.jpg'],
    ['/fleet-merge', '/images/og/fleet-merge.jpg'],
    ['/cargo-balance', '/images/og/cargo-balance.jpg'],
  ];
  for (const [p, expectedImg] of paths) {
    const meta = resolveShareMeta(p, 'https://play.example.com');
    assert.equal(meta.imageUrl, `https://play.example.com${expectedImg}`);
  }
});
