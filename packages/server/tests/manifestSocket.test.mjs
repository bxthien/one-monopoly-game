import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { join as pathJoin } from 'node:path';
import { tmpdir } from 'node:os';
import { HallOfFameService } from '../dist/hallOfFame.js';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import { registerManifestSocket } from '../dist/manifest/socketNamespace.js';
test(
  'private hands, room ownership, reconnect, rematch votes and ranked settlement',
  { timeout: 30000 },
  async (t) => {
    const http = createServer(),
      io = new Server(http),
      sockets = [],
      views = [],
      settled = [];
    let enabled = true;
    const dir = mkdtempSync(pathJoin(tmpdir(), 'manifest-rank-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const hall = new HallOfFameService(
      null,
      pathJoin(dir, 'hall.json'),
      pathJoin(dir, 'poker.json'),
    );
    const dispose = registerManifestSocket(io, {
      isEnabled: () => enabled,
      auth: {
        verifyToken: async (token) => ({
          id: token,
          google: true,
          displayName: token,
          avatarUrl: null,
        }),
      },
      hallOfFame: {
        getHallOfFame: hall.getHallOfFame.bind(hall),
        recordMultiplayerElo: async (game, participants) => {
          settled.push({ game, participants });
          return hall.recordMultiplayerElo(game, participants);
        },
      },
    });
    await new Promise((r) => http.listen(0, '127.0.0.1', r));
    t.after(async () => {
      sockets.forEach((s) => s.disconnect());
      await io.close();
      dispose();
    });
    async function client(i, id) {
      const s = connect(
        'http://127.0.0.1:' + http.address().port + '/manifest',
        {
          auth: { accessToken: id },
          transports: ['websocket'],
          autoConnect: false,
          forceNew: true,
        },
      );
      sockets.push(s);
      s.on('table', (v) => (views[i] = v));
      const p = once(s, 'connect');
      s.connect();
      await p;
      return s;
    }
    async function req(s, cmd, data = {}) {
      return s.timeout(2500).emitWithAck('request', { cmd, ...data });
    }
    const wait = async (predicate) => {
      for (let i = 0; i < 400; i++) {
        if (predicate()) return;
        await new Promise((r) => setTimeout(r, 5));
      }
      assert.fail('no update');
    };
    const a = await client(0, 'Alice');
    let b = await client(1, 'Bob');
    enabled = false;
    assert(!(await req(a, 'create')).ok);
    enabled = true;
    const host = await req(a, 'create', { rules: { timer: 0 } });
    assert.match(host.code, /^[A-Z]{6}$/);
    const join = await req(b, 'join', { code: host.code });
    assert(join.ok);
    assert(!(await req(b, 'start')).ok);
    await req(a, 'bot', { data: 'admiral' });
    await req(a, 'remove', { data: 2 });
    await req(a, 'start');
    await wait(() => views[1]?.game);
    for (const v of views) {
      assert.equal(v.game.hand.length, 7);
      assert.equal(v.game.counts.length, 2);
      for (const k of ['stock', 'seed', 'hands', 'challenged'])
        assert(!(k in v.game));
      assert(!JSON.stringify(v).includes(host.token));
    }
    b.disconnect();
    b = await client(1, 'Bob');
    assert((await req(b, 'join', { code: host.code, token: join.token })).ok);
    for (let round = 0; round < 2; round++) {
      for (let n = 0; views[0].game.phase === 'play'; n++) {
        assert(n < 1700);
        const actor = views[0].game.turn,
          g = views[actor].game;
        const move = g.openingWild
          ? { type: 'lane', color: 'teal' }
          : g.playable.length
            ? {
                type: 'play',
                card: g.playable[0],
                color: 'magenta',
                target: 1 - actor,
              }
            : { type: g.drawn ? 'pass' : 'draw' };
        const out = await req([a, b][actor], 'move', {
          data: { match: views[actor].match, revision: g.revision, move },
        });
        assert(out.ok, JSON.stringify(out));
        await wait(() => views.every((v) => v.game.revision > g.revision));
      }
      assert.equal(settled.length, 1);
      if (!round) {
        await wait(() => Array.isArray(views[0].eloResults) && views[0].eloResults.length === 2);
        const winnerDelta = views[0].eloResults.find((e) => e.placement === 1);
        const loserDelta = views[0].eloResults.find((e) => e.placement === 2);
        assert.ok(winnerDelta && winnerDelta.delta > 0 && winnerDelta.eloAfter > 1200);
        assert.ok(loserDelta && loserDelta.delta < 0 && loserDelta.eloAfter < 1200);
        assert.equal(views[0].members[winnerDelta.seat].elo, winnerDelta.eloAfter);
      }
      const ranks = await hall.getHallOfFame('manifest');
      assert.equal(ranks.totalRankedPlayers, 2);
      assert(ranks.entries.every((p) => p.gamesPlayed === 1));
      if (!round) {
        assert.deepEqual(settled[0].participants.map((p) => p.userId).sort(), [
          'Alice',
          'Bob',
        ]);
        assert.equal(settled[0].game, 'manifest');
        b.emit('auth:identify', { accessToken: 'Alice' });
        await wait(() => views[0].members[1].name === 'Alice');
        await req(a, 'vote');
        assert.equal(views[0].game.phase, 'finished');
        await req(b, 'vote');
        await wait(() => views.every((v) => v.match === 2));
        assert.equal(views[0].eloResults, null);
      }
    }
  },
);
