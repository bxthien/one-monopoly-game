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

test('Poker supports late auth:identify and Host Finish & Settle ELO after 3 hands', async () => {
  const tmpFile = path.join(os.tmpdir(), `poker-elo-finish-${Date.now()}.json`);
  const eloStore = createPokerEloStore(null, tmpFile);
  const mockUsers = {
    'tok-a': { id: 'u-a', google: true, email: 'a@x.com', displayName: 'Alice', avatarUrl: null },
    'tok-b': { id: 'u-b', google: true, email: 'b@x.com', displayName: 'Bob', avatarUrl: null },
  };
  const auth = {
    enabled: true,
    client: null,
    verifyToken: async (tok) => mockUsers[tok] ?? null,
  };

  const httpServer = http.createServer();
  const io = new Server(httpServer);
  const dispose = registerPokerSocket(io, () => true, { auth, eloStore });
  await new Promise((r) => httpServer.listen(0, '127.0.0.1', r));
  const { port } = httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}/poker`;

  // s1 connects with token, s2 connects WITHOUT token (simulating late Supabase session load)
  const s1 = clientIo(baseUrl, { transports: ['websocket'], auth: { accessToken: 'tok-a' } });
  const s2 = clientIo(baseUrl, { transports: ['websocket'] });

  try {
    await Promise.all([
      new Promise((r) => s1.once('connect', r)),
      new Promise((r) => s2.once('connect', r)),
    ]);

    const created = await emitAck(s1, {
      cmd: 'create',
      name: 'Alice',
      options: { stack: 2500, blind: 50, timer: 0, seats: 2, rebuy: false },
    });
    assert.equal(created.ok, true);

    const unrankedWait = waitForTable(s1, (v) => v.members.length === 2);
    const joined = await emitAck(s2, { cmd: 'join', code: created.code, name: 'Guest' });
    assert.equal(joined.ok, true);
    const unrankedLobby = await unrankedWait;
    assert.equal(unrankedLobby.ranked, false);

    // Bob's Google token finishes loading -> emits auth:identify -> room flips to Ranked!
    const rankedWait = waitForTable(s1, (v) => v.ranked === true && v.members[1].name === 'Bob');
    s2.emit('auth:identify', { accessToken: 'tok-b' });
    const rankedLobby = await rankedWait;
    assert.equal(rankedLobby.ranked, true);

    await emitAck(s2, { cmd: 'ready' });

    let latest = null;
    s1.on('table', (v) => {
      latest = v;
    });

    const hand1Wait = waitForTable(s1, (v) => v.state?.hand === 1 && v.state.phase === 'preflop');
    assert.equal((await emitAck(s1, { cmd: 'start' })).ok, true);
    await hand1Wait;

    // Fold 3 hands so both players still have chips, verifying finish guard at hand 1 & settle at hand 3
    for (let h = 1; h <= 3; h++) {
      const showdownWait = waitForTable(s1, (v) => v.state?.hand === h && v.state.phase === 'showdown');
      const actorSocket = latest.state.actor === 0 ? s1 : s2;
      assert.equal((await emitAck(actorSocket, { cmd: 'action', data: { type: 'fold' } })).ok, true);
      await showdownWait;

      if (h < 3) {
        const earlyFinish = await emitAck(s1, { cmd: 'finish' });
        assert.equal(earlyFinish.ok, false);
        const nextWait = waitForTable(s1, (v) => v.state?.hand === h + 1 && v.state.phase === 'preflop');
        assert.equal((await emitAck(s1, { cmd: 'next' })).ok, true);
        await nextWait;
      }
    }

    // At hand 3 showdown, host clicks Finish & Settle ELO!
    const settledWait = waitForTable(
      s1,
      (v) => Array.isArray(v.eloSummary) && v.eloSummary.length === 2,
      5000,
    );
    const finishRes = await emitAck(s1, { cmd: 'finish' });
    assert.equal(finishRes.ok, true);

    const settledView = await settledWait;
    assert.equal(settledView.eloSummary.length, 2);
    assert.equal(settledView.eloSummary[0].placement, 1);
    assert.ok(settledView.eloSummary[0].delta > 0);
    assert.ok(settledView.eloSummary[1].delta < 0);
  } finally {
    s1.disconnect();
    s2.disconnect();
    dispose();
    io.close();
    httpServer.close();
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('Poker rapid emoji spam and room chat broadcast + history', async () => {
  const httpServer = http.createServer();
  const io = new Server(httpServer);
  const dispose = registerPokerSocket(io, () => true);
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();
  const url = `http://127.0.0.1:${port}/poker`;

  const s1 = clientIo(url, { transports: ['websocket'] });
  const s2 = clientIo(url, { transports: ['websocket'] });
  const s3 = clientIo(url, { transports: ['websocket'] });

  try {
    await Promise.all([
      new Promise((r) => s1.once('connect', r)),
      new Promise((r) => s2.once('connect', r)),
      new Promise((r) => s3.once('connect', r)),
    ]);

    const c1 = await emitAck(s1, { cmd: 'create', name: 'Alice', options: { seats: 4 } });
    assert.equal(c1.ok, true);
    const j2 = await emitAck(s2, { cmd: 'join', name: 'Bob', code: c1.code });
    assert.equal(j2.ok, true);

    // Rapid emoji spam (130ms apart) should all come through
    const receivedReactions = [];
    s2.on('reaction', (r) => receivedReactions.push(r));
    for (const emoji of ['🔥', '😂', '💀']) {
      await emitAck(s1, { cmd: 'reaction', data: emoji });
      await new Promise((r) => setTimeout(r, 130));
    }
    assert.equal(receivedReactions.length, 3);
    assert.deepEqual(
      receivedReactions.map((r) => r.text),
      ['🔥', '😂', '💀'],
    );
    assert.equal(new Set(receivedReactions.map((r) => r.id)).size, 3);

    // Chat message broadcast & sanitization
    const chatReceived = new Promise((resolve) => s2.once('chat', resolve));
    await emitAck(s1, { cmd: 'chat', data: '  Nhanh đi anh ơi!\n⏳  ' });
    const msg = await chatReceived;
    assert.equal(msg.seat, 0);
    assert.equal(msg.name, 'Alice');
    assert.equal(msg.text, 'Nhanh đi anh ơi! ⏳');

    // Late joiner receives chat:history
    const historyWait = new Promise((resolve) => s3.once('chat:history', resolve));
    const j3 = await emitAck(s3, { cmd: 'join', name: 'Charlie', code: c1.code });
    assert.equal(j3.ok, true);
    const history = await historyWait;
    assert.equal(history.length, 1);
    assert.equal(history[0].text, 'Nhanh đi anh ơi! ⏳');

    // Throwing items at another player broadcasts { from, to, item } and blocks self-throws
    const receivedThrows = [];
    s2.on('throw', (ev) => receivedThrows.push(ev));
    await emitAck(s1, { cmd: 'throw', data: { to: 0, item: 'tomato' } }); // self-throw ignored
    await emitAck(s1, { cmd: 'throw', data: { to: 1, item: 'tomato' } });
    await new Promise((r) => setTimeout(r, 170));
    await emitAck(s1, { cmd: 'throw', data: { to: 1, item: 'bow' } });
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(receivedThrows.length, 2);
    assert.deepEqual(
      receivedThrows.map((e) => ({ from: e.from, to: e.to, item: e.item })),
      [
        { from: 0, to: 1, item: 'tomato' },
        { from: 0, to: 1, item: 'bow' },
      ],
    );
  } finally {
    s1.disconnect();
    s2.disconnect();
    s3.disconnect();
    dispose();
    io.close();
    httpServer.close();
  }
});
