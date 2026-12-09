import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import { registerPokerSocket } from '../dist/poker/socketNamespace.js';
test(
  'private seats, reconnect, all-in runout and conservation across a complete network hand',
  { timeout: 15000 },
  async (t) => {
    const http = createServer(),
      io = new Server(http),
      dispose = registerPokerSocket(io, () => true);
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
    const clients = [],
      view = [];
    t.after(async () => {
      clients.forEach((s) => s.disconnect());
      await io.close();
      dispose();
    });
    async function client(index) {
      const s = connect('http://127.0.0.1:' + http.address().port + '/poker', {
        autoConnect: false,
        forceNew: true,
        transports: ['websocket'],
      });
      clients.push(s);
      s.on('table', (v) => (view[index] = v));
      const ready = once(s, 'connect');
      s.connect();
      await ready;
      return s;
    }
    const req = (s, cmd, params = {}) =>
      s.timeout(1500).emitWithAck('request', { cmd, ...params });
    const wait = async (fn) => {
      for (let i = 0; i < 600; i++) {
        if (fn()) return;
        await new Promise((r) => setTimeout(r, 15));
      }
      assert.fail('table update timed out');
    };
    const a = await client(0),
      b = await client(1);
    const room = await req(a, 'create', {
      name: 'Alice',
      options: { rebuy: true },
    });
    assert.match(room.code, /^[A-Z]{6}$/);
    const guest = await req(b, 'join', { code: room.code, name: 'Bob' });
    await req(b, 'ready');
    await req(a, 'start');
    await wait(() => view[1]?.state);
    for (const v of view) {
      assert.equal(v.state.seats[v.seat].holeCards.length, 2);
      assert.equal(v.state.seats[1 - v.seat].holeCards, null);
      assert(!('deck' in v.state));
      assert(!JSON.stringify(v).includes(guest.token));
    }
    b.disconnect();
    const second = await client(1);
    assert(
      (await req(second, 'join', { code: room.code, token: guest.token })).ok,
    );
    assert.equal(
      (await req(second, 'action', { data: { type: 'allin' } })).ok,
      false,
    );
    await req(a, 'action', { data: { type: 'allin' } });
    await req(second, 'action', { data: { type: 'call' } });
    await wait(() => view[1].state.allInRunout);
    assert(view[0].state.seats.every((p) => p.holeCards.length === 2));
    await wait(() => view[1].state.phase === 'showdown');
    assert.equal(
      view[1].state.seats.reduce((sum, p) => sum + p.chips, 0),
      5000,
    );
    await req(a, 'next');
    await wait(() => view[1].state.hand === 2);
    await req(second, 'action', { data: { type: 'fold' } });
    await wait(() => view[0].state.phase === 'showdown');
    assert.equal(view[0].state.seats[1].holeCards, null);
  },
);
