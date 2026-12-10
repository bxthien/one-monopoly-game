import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Server } from 'socket.io';
import { io as clientIo } from 'socket.io-client';
import { createSupabaseAuthService } from '../dist/auth/supabaseAuth.js';
import { createPokerEloStore } from '../dist/poker/eloStore.js';
import { registerPokerSocket } from '../dist/poker/socketNamespace.js';

function emitAck(socket, payload) {
  return new Promise((resolve) => socket.emit('request', payload, resolve));
}

function waitForTable(socket, predicate, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('table', onTable);
      reject(new Error('Timed out waiting for table state'));
    }, timeoutMs);
    const onTable = (view) => {
      if (predicate(view)) {
        clearTimeout(timer);
        socket.off('table', onTable);
        resolve(view);
      }
    };
    socket.on('table', onTable);
  });
}

test('ranked 2-player online Poker table blocks duplicate Google accounts and settles ELO on finish', async () => {
  const tmpFile = path.join(os.tmpdir(), `poker-elo-test-${Date.now()}.json`);
  const users = {
    'token-alice-12345678': {
      id: 'user-alice',
      email: 'alice@example.com',
      displayName: 'Alice',
      avatarUrl: 'https://example.com/a.png',
    },
    'token-bob-1234567890': {
      id: 'user-bob',
      email: 'bob@example.com',
      displayName: 'Bob',
      avatarUrl: 'https://example.com/b.png',
    },
  };

  const auth = createSupabaseAuthService({
    customVerifier: async (tok) => (tok && users[tok] ? users[tok] : null),
  });
  const eloStore = createPokerEloStore(null, tmpFile);

  const server = http.createServer();
  const io = new Server(server);
  const dispose = registerPokerSocket(io, () => true, { auth, eloStore });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}/poker`;

  const s1 = clientIo(url, { auth: { accessToken: 'token-alice-12345678' } });
  const s2 = clientIo(url, { auth: { accessToken: 'token-bob-1234567890' } });
  const sDup = clientIo(url, { auth: { accessToken: 'token-alice-12345678' } });

  try {
    await Promise.all([
      new Promise((r) => s1.once('connect', r)),
      new Promise((r) => s2.once('connect', r)),
      new Promise((r) => sDup.once('connect', r)),
    ]);

    const created = await emitAck(s1, {
      cmd: 'create',
      name: 'Alice',
      options: { stack: 1000, blind: 100, seats: 2, rebuy: false, timer: 0 },
    });
    assert.equal(created.ok, true);

    // Same Google account trying to join a second seat must be rejected
    const dupRes = await emitAck(sDup, {
      cmd: 'join',
      code: created.code,
      name: 'Alice Clone',
    });
    assert.equal(dupRes.ok, false);
    assert.equal(dupRes.error, 'duplicate_account');

    // Bob joins -> room becomes Ranked!
    const bobJoinWait = waitForTable(s1, (v) => v.members.length === 2);
    const joined = await emitAck(s2, {
      cmd: 'join',
      code: created.code,
      name: 'Bob',
    });
    assert.equal(joined.ok, true);
    const lobbyView = await bobJoinWait;
    assert.equal(lobbyView.ranked, true);
    assert.equal(lobbyView.members[0].elo, 1200);
    assert.equal(lobbyView.members[1].elo, 1200);

    await emitAck(s2, { cmd: 'ready' });

    // Start table and play all-in until a champion emerges and eloSummary settles
    let latestView = null;
    const onView = (v) => {
      latestView = v;
    };
    s1.on('table', onView);

    const eloSettledPromise = waitForTable(
      s1,
      (v) => Array.isArray(v.eloSummary) && v.eloSummary.length === 2,
      12000,
    );

    const started = await emitAck(s1, { cmd: 'start' });
    assert.equal(started.ok, true);

    // Drive hands to completion: every acting player goes all-in, host clicks next on split pots
    const driver = setInterval(async () => {
      const st = latestView?.state;
      if (!st || latestView?.eloSummary) return;
      if (st.phase === 'showdown') {
        if (st.seats.filter((p) => p.chips > 0).length > 1) {
          await emitAck(s1, { cmd: 'next' });
        }
        return;
      }
      if (!st.allInRunout) {
        const actorSocket = st.actor === 0 ? s1 : s2;
        await emitAck(actorSocket, { cmd: 'action', data: { type: 'allin' } });
      }
    }, 120);

    let finalView;
    try {
      finalView = await eloSettledPromise;
    } finally {
      clearInterval(driver);
    }

    assert.equal(finalView.eloSummary.length, 2);
    assert.equal(finalView.eloSummary[0].placement, 1);
    assert.equal(finalView.eloSummary[1].placement, 2);
    assert.ok(finalView.eloSummary[0].delta > 0);
    assert.ok(finalView.eloSummary[1].delta < 0);

    // Verify persistence in leaderboard & history
    const lb = await eloStore.getLeaderboard(10, 'user-alice');
    assert.equal(lb.entries.length, 2);
    assert.equal(lb.entries[0].gamesPlayed, 1);
    assert.equal(lb.entries[0].wins, 1);
    const hist = await eloStore.getPlayerHistory('user-alice', 5);
    assert.equal(hist.length, 1);
    assert.equal(hist[0].roomCode, created.code);
  } finally {
    s1.disconnect();
    s2.disconnect();
    sDup.disconnect();
    dispose();
    io.close();
    server.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});
