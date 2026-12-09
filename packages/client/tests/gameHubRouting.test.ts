import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAppRoute } from '../src/routes.js';

test('resolveAppRoute returns hub for root path without watch param', () => {
  assert.deepEqual(resolveAppRoute('/', ''), { kind: 'hub' });
});

test('resolveAppRoute redirects legacy /?watch=... to /monopoly?watch=...', () => {
  assert.deepEqual(resolveAppRoute('/', '?watch=ABC123'), {
    kind: 'redirect',
    to: '/monopoly?watch=ABC123',
  });
});

test('a copied Monopoly room invite opens the lobby with its room code', () => {
  assert.deepEqual(resolveAppRoute('/', '?room=PORT42'), {
    kind: 'redirect',
    to: '/monopoly?room=PORT42',
  });
});

test('resolveAppRoute matches /monopoly, /battleship, and /admin routes', () => {
  assert.deepEqual(resolveAppRoute('/monopoly', '?watch=ABC123'), {
    kind: 'game',
    gameId: 'monopoly',
  });
  assert.deepEqual(resolveAppRoute('/battleship', '?room=XYZ789'), {
    kind: 'game',
    gameId: 'battleship',
  });
  assert.deepEqual(resolveAppRoute('/battleship/', ''), {
    kind: 'game',
    gameId: 'battleship',
  });
  assert.deepEqual(resolveAppRoute('/admin', ''), {
    kind: 'admin',
  });
});

test('Harbor Race room invites stay in the race namespace', () => {
  assert.deepEqual(resolveAppRoute('/harbor-race/', '?room=ABC123'), { kind: 'game', gameId: 'harbor-race' });
});

test('Cargo Balance opens directly and with a trailing slash', () => {
  for (const path of ['/cargo-balance', '/cargo-balance/']) {
    assert.deepEqual(resolveAppRoute(path, ''), { kind: 'game', gameId: 'cargo-balance' });
  }
});

test('resolveAppRoute falls back to hub for unknown paths', () => {
  assert.deepEqual(resolveAppRoute('/unknown', ''), { kind: 'hub' });
});
