import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { CAPTURE_STYLES, chooseBotMove, legalMoves } from '@one-games/harbor-race-shared';
import { Server } from 'socket.io';
import { io as connectSocket } from 'socket.io-client';
import { registerHarborRaceSocket } from '../dist/harbor-race/socketNamespace.js';

function nextEvent(socket, event, matches = () => true) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off(event, receive);
      reject(new Error(`Timed out waiting for ${event}`));
    }, 3000);

    function receive(value) {
      if (!matches(value)) return;
      clearTimeout(timeout);
      socket.off(event, receive);
      resolve(value);
    }
    socket.on(event, receive);
  });
}

async function fixture(t, options) {
  const http = createServer();
  const io = new Server(http);
  const { roomManager } = registerHarborRaceSocket(io, options);
  const clients = [];
  t.after(async () => {
    clients.forEach((client) => client.disconnect());
    roomManager.disposeAll();
    await io.close();
  });
  await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${http.address().port}/harbor-race`;

  return {
    roomManager,
    async connect() {
      const socket = connectSocket(base, { transports: ['websocket'], forceNew: true, reconnection: false });
      clients.push(socket);
      await nextEvent(socket, 'connect');
      return socket;
    },
  };
}

function command(socket, name, data = {}) {
  return socket.timeout(2000).emitWithAck(name, data);
}

async function expectOk(socket, name, data) {
  const response = await command(socket, name, data);
  assert.equal(response.success, true, JSON.stringify(response));
  return response;
}

async function expectFailure(socket, name, data, code) {
  const response = await command(socket, name, data);
  assert.equal(response.success, false);
  assert.equal(response.code, code);
}

test('invites fill two to four seats with private credentials and only the host changes lobby rules', async (t) => {
  let enabled = false;
  const server = await fixture(t, { isEnabled: () => enabled });
  const [host, guest, third, fourth, outsider] = await Promise.all(Array.from({ length: 5 }, () => server.connect()));
  let outsiderUpdates = 0;
  outsider.on('room:state', () => { outsiderUpdates += 1; });
  await expectFailure(host, 'room:create', {}, 'GAME_DISABLED');
  enabled = true;
  await expectFailure(host, 'room:create', { seatCount: 5 }, 'INVALID_SEAT_COUNT');
  const created = await expectOk(host, 'room:create', {
    playerName: '  Port Captain  ',
    seatCount: 4,
    knockoutStyle: 'kraken',
    options: { mode: 'quick' },
  });
  const { roomId, playerId, sessionToken } = created;
  assert.match(roomId, /^[A-Z2-9]{6}$/);
  assert.equal(created.room.players[0].name, 'Port Captain');
  assert.equal(created.room.players[0].knockoutStyle, 'kraken');
  assert.equal(created.room.deadlineAt, null);
  assert.deepEqual(created.room.options, {
    mode: 'quick',
    diceCount: 1,
    finish: 'exact',
    launchRule: 'one-six',
    boardEvents: false,
    knockoutBonus: true,
  });
  assert.ok(!JSON.stringify(created.room).includes(sessionToken));
  await expectFailure(host, 'room:start', { roomId }, 'NOT_ENOUGH_PLAYERS');
  await expectFailure(host, 'room:create', {}, 'ALREADY_SEATED');
  await expectFailure(guest, 'room:join', { roomId, sessionToken: 'forged' }, 'INVALID_SESSION');

  enabled = false;
  await expectFailure(guest, 'room:join', { roomId }, 'GAME_DISABLED');
  enabled = true;
  const joined = await expectOk(guest, 'room:join', { roomId: ` ${roomId.toLowerCase()} `, playerName: 'Guest' });
  assert.notEqual(joined.playerId, playerId);
  assert.notEqual(joined.sessionToken, sessionToken);
  assert.equal(joined.room.players[1].seat, 1);
  assert.ok(!JSON.stringify(joined.room).includes(joined.sessionToken));
  await expectFailure(guest, 'room:start', { roomId }, 'HOST_ONLY');
  await expectFailure(guest, 'room:options', { roomId, options: { diceCount: 2 } }, 'HOST_ONLY');
  await expectFailure(host, 'room:options', { roomId, options: { diceCount: 99 } }, 'INVALID_OPTIONS');
  await expectOk(host, 'room:options', { roomId, options: { diceCount: 2, finish: 'bounce' } });
  await expectOk(host, 'room:add_bot', { roomId });
  const thirdJoin = await expectOk(third, 'room:join', { roomId, playerName: 'Third' });
  assert.equal(thirdJoin.room.players.filter((player) => player.isBot).length, 1);
  await expectFailure(fourth, 'room:join', { roomId }, 'ROOM_FULL');
  await expectOk(host, 'room:remove_bot', { roomId });
  const fourthJoin = await expectOk(fourth, 'room:join', { roomId, playerName: 'Fourth' });
  assert.deepEqual(fourthJoin.room.players.map((player) => player.seat), [0, 1, 2, 3]);
  await expectFailure(outsider, 'game:roll', { roomId }, 'UNAUTHORIZED');

  const started = nextEvent(guest, 'room:state', (room) => room.round === 1);
  await expectOk(host, 'room:start', { roomId });
  const round = await started;
  assert.equal(round.state.phase, 'roll');
  assert.equal(round.state.players.length, 4);
  assert.deepEqual(round.state.options, {
    mode: 'quick',
    diceCount: 2,
    finish: 'bounce',
    launchRule: 'one-six',
    boardEvents: false,
    knockoutBonus: true,
  });
  assert.ok(round.deadlineAt > Date.now());
  await expectFailure(outsider, 'room:join', { roomId }, 'ALREADY_STARTED');
  await expectFailure(host, 'room:options', { roomId, options: { mode: 'classic' } }, 'ALREADY_STARTED');
  assert.equal(outsiderUpdates, 0);
});

test('rejoining restores the same seat, replaces the old socket and restricts chat to seated captains', async (t) => {
  let enabled = true;
  const server = await fixture(t, { isEnabled: () => enabled });
  const [host, guest, reconnect, outsider] = await Promise.all(Array.from({ length: 4 }, () => server.connect()));
  const { roomId, playerId, sessionToken } = await expectOk(host, 'room:create', { playerName: 'Captain' });
  await expectOk(guest, 'room:join', { roomId });
  await expectOk(host, 'room:start', { roomId });

  enabled = false;
  const replaced = nextEvent(host, 'room:replaced');
  const restored = await expectOk(reconnect, 'room:join', { roomId, playerName: 'Supplied by new device', sessionToken });
  assert.deepEqual(await replaced, { roomId });
  assert.equal(restored.reconnected, true);
  assert.equal(restored.playerId, playerId);
  assert.equal(restored.room.players.find((player) => player.id === playerId).name, 'Captain');
  assert.equal(restored.room.state.phase, 'roll');
  await expectFailure(host, 'game:roll', { roomId }, 'UNAUTHORIZED');
  await expectFailure(outsider, 'game:quick_chat', { roomId, messageId: 'gg' }, 'UNAUTHORIZED');
  await expectFailure(reconnect, 'game:quick_chat', { roomId, messageId: 'custom text' }, 'INVALID_PRESET');
  const chat = nextEvent(guest, 'game:quick_chat');
  await expectOk(reconnect, 'game:quick_chat', { roomId, messageId: 'gg', playerId: 'forged' });
  const phrase = await chat;
  assert.equal(phrase.messageId, 'gg');
  assert.equal(phrase.playerId, playerId);
  assert.equal(phrase.playerName, 'Captain');
  await expectFailure(reconnect, 'game:reaction', { roomId, emoji: '⚓' }, 'SOCIAL_COOLDOWN');
  const reaction = nextEvent(reconnect, 'game:reaction');
  await expectOk(guest, 'game:reaction', { roomId, emoji: '⚓' });
  assert.equal((await reaction).emoji, '⚓');

  const offline = nextEvent(guest, 'room:state', (room) => room.players.some((player) => player.id === playerId && !player.isOnline));
  reconnect.disconnect();
  await offline;
  const rejoined = await expectOk(host, 'room:join', { roomId, sessionToken });
  assert.equal(rejoined.playerId, playerId);
  assert.ok(rejoined.room.players.find((player) => player.id === playerId).isOnline);
});

test('turn deadlines are server-owned across roll and move, and bots and expired humans play legal decisions', async (t) => {
  const server = await fixture(t, { turnMs: 700, botDelayMs: 10, rollDice: () => [6] });
  const host = await server.connect();
  const { roomId, playerId } = await expectOk(host, 'room:create', { seatCount: 2 });
  await expectOk(host, 'room:add_bot', { roomId });

  const started = nextEvent(host, 'room:state', (room) => room.round === 1);
  await expectOk(host, 'room:start', { roomId });
  const initial = await started;
  await expectFailure(host, 'game:roll', { roomId, revision: -1 }, 'STALE_ACTION');
  const rolled = nextEvent(host, 'room:state', (room) => room.state?.phase === 'move');
  await expectOk(host, 'game:roll', { roomId, revision: initial.state.revision, dice: [1] });
  const afterRoll = await rolled;
  assert.deepEqual(afterRoll.state.dice, [6]);
  assert.equal(afterRoll.deadlineAt, initial.deadlineAt);
  await expectFailure(host, 'game:move', { roomId, moveId: 'made-up', revision: afterRoll.state.revision }, 'INVALID_MOVE');

  const autoMove = await nextEvent(host, 'room:state', (room) => room.events.some((event) => event.type === 'launch' && event.playerId === playerId));
  assert.ok(autoMove.state.revision > afterRoll.state.revision);
  assert.ok(autoMove.deadlineAt > initial.deadlineAt);
  const botMoves = nextEvent(host, 'room:state', (room) => room.events.some((event) => event.type === 'launch' && event.playerId !== playerId));

  let active = autoMove;
  for (let decisions = 0; decisions < 8 && active.state.players[active.state.activeIndex].id === playerId; decisions += 1) {
    const next = nextEvent(host, 'room:state', (room) => room.state.revision > active.state.revision);
    const roll = active.state.phase === 'roll';
    const moveId = roll ? undefined : legalMoves(active.state)[0].id;
    await expectOk(host, roll ? 'game:roll' : 'game:move', { roomId, revision: active.state.revision, moveId });
    active = await next;
  }

  const botMove = await botMoves;
  assert.ok(botMove.state.revision > autoMove.state.revision);
  assert.equal(botMove.state.players.find((player) => player.id !== playerId).isBot, true);
});

test('a departing active captain loses the seat credential and a bot continues the race', async (t) => {
  const server = await fixture(t, { botDelayMs: 8, rejoinMs: 100, rollDice: () => [6] });
  const [host, guest, replacement, spectator] = await Promise.all(Array.from({ length: 4 }, () => server.connect()));
  const { roomId, playerId, sessionToken } = await expectOk(host, 'room:create');
  const second = await expectOk(guest, 'room:join', { roomId });
  await expectOk(host, 'room:start', { roomId });

  const updates = nextEvent(guest, 'room:state', (room) => room.events.some((event) => event.type === 'roll' && event.playerId === playerId));
  await expectOk(host, 'room:leave', { roomId });
  await expectFailure(replacement, 'room:join', { roomId, sessionToken }, 'INVALID_SESSION');
  const continued = await updates;
  assert.equal(continued.hostId, second.playerId);
  assert.equal(continued.players.find((player) => player.id === playerId).isBot, true);
  assert.equal(continued.state.players.find((player) => player.id === playerId).isBot, true);

  guest.disconnect();
  for (let attempt = 0; attempt < 30 && server.roomManager.snapshot(roomId); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  assert.equal(server.roomManager.snapshot(roomId), undefined);
  await expectFailure(spectator, 'room:join', { roomId, sessionToken: second.sessionToken }, 'ROOM_NOT_FOUND');
});

test('a complete two-captain game applies per-seat knockout styles and rematches after both vote', async (t) => {
  let seed = 145;
  const server = await fixture(t, {
    rollDice: (count) => Array.from({ length: count }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return 1 + ((seed >>> 16) % 6);
    }),
  });
  const [host, guest] = await Promise.all([server.connect(), server.connect()]);
  const first = await expectOk(host, 'room:create', { seatCount: 2, options: { mode: 'quick', diceCount: 2 } });
  const { roomId } = first;
  const second = await expectOk(guest, 'room:join', { roomId });
  await expectOk(host, 'room:set_style', { roomId, knockoutStyle: 'crane' });
  await expectOk(guest, 'room:set_style', { roomId, knockoutStyle: 'random' });
  const byId = new Map([[first.playerId, host], [second.playerId, guest]]);

  let latest;
  host.on('room:state', (room) => { latest = room; });
  await expectOk(host, 'room:start', { roomId });
  await expectFailure(host, 'game:rematch', { roomId }, 'ROUND_IN_PROGRESS');

  const knockouts = [];
  for (let turns = 0; latest.state.phase !== 'finished' && turns < 700; turns += 1) {
    const { state } = latest;
    const socket = byId.get(state.players[state.activeIndex].id);
    const after = nextEvent(host, 'room:state', (room) => room.state.revision > state.revision);
    if (state.phase === 'roll') await expectOk(socket, 'game:roll', { roomId, revision: state.revision });
    else await expectOk(socket, 'game:move', { roomId, moveId: chooseBotMove(state).id, revision: state.revision });
    for (const event of (await after).events) {
      if (event.type === 'capture') knockouts.push(event);
    }
  }

  assert.equal(latest.state.phase, 'finished');
  assert.ok(byId.has(latest.state.winnerId));
  assert.equal(latest.deadlineAt, null);
  assert.ok(knockouts.length > 0, 'at least one knockout occurred in the match');
  for (const event of knockouts) {
    if (event.playerId === first.playerId) assert.equal(event.style, 'crane');
    else assert.ok(CAPTURE_STYLES.includes(event.style));
  }

  await expectOk(host, 'game:rematch', { roomId });
  assert.deepEqual(latest.rematchVotes, [first.playerId]);
  const rematch = nextEvent(host, 'room:state', (room) => room.round === 2);
  await expectOk(guest, 'game:rematch', { roomId });
  const replay = await rematch;
  assert.deepEqual(replay.rematchVotes, []);
  assert.equal(replay.state.revision, 0);
  assert.equal(replay.state.winnerId, null);
  assert.deepEqual(replay.players.map((player) => player.knockoutStyle), ['crane', 'random']);
  await expectFailure(byId.get(replay.state.players[replay.state.activeIndex].id), 'game:roll', {
    roomId, revision: replay.state.revision, round: 1,
  }, 'STALE_ACTION');
});
