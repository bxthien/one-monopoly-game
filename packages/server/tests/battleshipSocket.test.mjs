import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { io as createClient } from 'socket.io-client';
import { AIRCRAFT_TYPES, SHOT_STYLES } from '@one-games/battleship-shared';
import { setupSocketServer } from '../dist/socketServer.js';
import { registerBattleshipSocket } from '../dist/battleship/socketNamespace.js';

const FLEET_A = [
  { id: 'ONE_INNOVATION', origin: { row: 0, col: 0 }, orientation: 'H' },
  { id: 'ONE_APUS', origin: { row: 1, col: 0 }, orientation: 'H' },
  { id: 'FEEDER_VESSEL', origin: { row: 2, col: 0 }, orientation: 'H' },
  { id: 'BUNKER_BARGE', origin: { row: 3, col: 0 }, orientation: 'H' },
  { id: 'PILOT_BOAT', origin: { row: 4, col: 0 }, orientation: 'H' },
];

const FLEET_B = [
  { id: 'ONE_INNOVATION', origin: { row: 5, col: 0 }, orientation: 'H' },
  { id: 'ONE_APUS', origin: { row: 6, col: 0 }, orientation: 'H' },
  { id: 'FEEDER_VESSEL', origin: { row: 7, col: 0 }, orientation: 'H' },
  { id: 'BUNKER_BARGE', origin: { row: 8, col: 0 }, orientation: 'H' },
  { id: 'PILOT_BOAT', origin: { row: 9, col: 0 }, orientation: 'H' },
];

function emitAck(socket, event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });
}

function waitForEvent(socket, event, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for ${event}`));
    }, 4000);
    const handler = (data) => {
      if (predicate(data)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(data);
      }
    };
    socket.on(event, handler);
  });
}

async function startTestServer() {
  const httpServer = http.createServer();
  const { io } = setupSocketServer(httpServer);
  const { roomManager } = registerBattleshipSocket(io);
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();
  return {
    baseUrl: `http://127.0.0.1:${port}/battleship`,
    close: () =>
      new Promise((resolve) => {
        roomManager.disposeAll();
        io.close(() => httpServer.close(resolve));
      }),
  };
}

test('creates room, joins second player, hides enemy ships, and supports reconnect + mutual rematch', async () => {
  const server = await startTestServer();
  const c1 = createClient(server.baseUrl, { transports: ['websocket'] });
  const c2 = createClient(server.baseUrl, { transports: ['websocket'] });

  try {
    await Promise.all([
      waitForEvent(c1, 'connect'),
      waitForEvent(c2, 'connect'),
    ]);

    const createRes = await emitAck(c1, 'room:create', { playerName: 'Alice', crew: 'brine' });
    assert.equal(createRes.success, true);
    const roomId = createRes.roomId;
    const p1Token = createRes.sessionToken;

    const joinRes = await emitAck(c2, 'room:join', { roomId, playerName: 'Bob' });
    assert.equal(joinRes.success, true);
    assert.deepEqual(joinRes.room.players.map(p => p.crew), ['brine', 'kitt']);

    const p1InitPromise = waitForEvent(c1, 'game:init');
    const p2InitPromise = waitForEvent(c2, 'game:init');
    const startRes = await emitAck(c1, 'room:start', { roomId });
    assert.equal(startRes.success, true);

    const [p1Init, p2Init] = await Promise.all([p1InitPromise, p2InitPromise]);
    assert.equal(p1Init.state.phase, 'PLACEMENT');
    assert.equal(p2Init.state.phase, 'PLACEMENT');
    const rosters = p1Init.state.players.map(player => player.shipNames);
    const names = rosters.flatMap(Object.values);
    assert.equal(new Set(names).size, 10);
    assert.deepEqual(p2Init.state.players.map(player => player.shipNames), rosters);

    const battleStarted = waitForEvent(c1, 'game:update', (d) => d.state.phase === 'BATTLE');
    await emitAck(c1, 'game:place_fleet', { roomId, ships: FLEET_A });
    await emitAck(c2, 'game:place_fleet', { roomId, ships: FLEET_B });
    const update1 = await battleStarted;
    assert.deepEqual(update1.state.players.map(player => player.shipNames), rosters);

    // Hidden state check: Alice must NOT see Bob's ships
    assert.equal(update1.state.players[0].ships.length, 5);
    assert.equal(update1.state.players[1].ships.length, 0);
    assert.equal(update1.state.players[1].enemyFleetSummary.length, 5);

    // Reconnect test for Alice
    c1.disconnect();
    const c1Reconnect = createClient(server.baseUrl, { transports: ['websocket'] });
    await waitForEvent(c1Reconnect, 'connect');
    const reJoin = await emitAck(c1Reconnect, 'room:join', {
      roomId,
      playerName: 'Alice',
      sessionToken: p1Token,
    });
    assert.equal(reJoin.success, true);
    assert.equal(reJoin.room.players[0].crew, 'brine');
    assert.equal(reJoin.state.phase, 'BATTLE');
    assert.deepEqual(reJoin.state.players.map(player => player.shipNames), rosters);
    assert.equal(reJoin.state.players[1].ships.length, 0);

    // Mutual rematch after surrender
    const endPromise = waitForEvent(c1Reconnect, 'game:update', (d) => d.state.phase === 'GAME_OVER');
    await emitAck(c2, 'game:surrender', { roomId });
    const ended = await endPromise;
    assert.equal(ended.state.winReason, 'SURRENDER');
    assert.equal(ended.state.players[1].ships.length, 5); // revealed at GAME_OVER

    const vote1State = waitForEvent(c2, 'room:state', (r) => r.rematchVotes.length === 1);
    await emitAck(c1Reconnect, 'game:rematch', { roomId });
    await vote1State;

    const rematchInit = waitForEvent(c1Reconnect, 'game:init', (d) => d.state.phase === 'PLACEMENT');
    await emitAck(c2, 'game:rematch', { roomId });
    const nextMatch = await rematchInit;
    const nextNames = nextMatch.state.players.flatMap(player => Object.values(player.shipNames));
    assert.equal(new Set([...names, ...nextNames]).size, 20);

    c1Reconnect.disconnect();
  } finally {
    c1.disconnect();
    c2.disconnect();
    await server.close();
  }
});

test('both captains receive the selected shot style, with classic defaults for older senders', async () => {
  const server = await startTestServer();
  const clients = [0, 1].map(() => createClient(server.baseUrl, { transports: ['websocket'] }));
  try {
    await Promise.all(clients.map(client => waitForEvent(client, 'connect')));
    const { roomId } = await emitAck(clients[0], 'room:create', { playerName: 'Alice' });
    await emitAck(clients[1], 'room:join', { roomId, playerName: 'Bob' });
    await emitAck(clients[0], 'room:start', { roomId });
    await emitAck(clients[0], 'game:place_fleet', { roomId, ships: FLEET_A });
    await emitAck(clients[1], 'game:place_fleet', { roomId, ships: FLEET_B });

    // Shots at the right edge miss both test fleets, so each seat can send.
    const requests = [
      { shotStyle: 'tsunami', aircraft: 'mig-21', expected: 'tsunami' },
      { shotStyle: 'orca', expected: 'orca' },
      { shotStyle: { unknown: true }, expected: 'missile' },
      { expected: 'missile' },
      { shotStyle: 'random', expected: 'random' },
      { shotStyle: 'megalodon', expected: 'megalodon' },
      { shotStyle: 'octopus', expected: 'octopus' },
      { shotStyle: 'pirate', aircraft: 'su-30', expected: 'pirate' },
      { shotStyle: 'animals', expected: 'missile' },
      ...AIRCRAFT_TYPES.map(aircraft => ({ shotStyle: 'plane', aircraft, expected: 'plane' })),
      { shotStyle: 'plane', aircraft: 'auto', expected: 'plane' },
      { shotStyle: 'plane', expected: 'plane' },
      { shotStyle: 'plane', aircraft: { unknown: true }, expected: 'plane' },
    ];
    for (const [index, { expected, ...request }] of requests.entries()) {
      const packets = clients.map(client => waitForEvent(client, 'game:update',
        packet => packet.events.some(event => event.type === 'SHOT_FIRED')
      ));
      const ack = await emitAck(clients[index % 2], 'game:fire', {
        roomId, row: Math.floor(index / 2), col: 9, ...request,
      });
      assert.equal(ack.success, true);
      const [first, second] = await Promise.all(packets);
      assert.deepEqual(first.events, second.events);
      const event = first.events.find(event => event.type === 'SHOT_FIRED');
      if (expected === 'random') assert.ok(SHOT_STYLES.includes(event.shotStyle));
      else assert.equal(event.shotStyle, expected);
      if (event.shotStyle === 'plane') {
        assert.ok(AIRCRAFT_TYPES.includes(event.aircraft));
        if (AIRCRAFT_TYPES.includes(request.aircraft)) assert.equal(event.aircraft, request.aircraft);
      } else {
        assert.ok(!('aircraft' in event));
      }
      assert.equal(event.shooterId, first.state.players[index % 2].id);
      assert.equal(event.outcome, 'miss');
      for (const [seat, packet] of [first, second].entries()) {
        assert.equal(packet.state.players[1 - seat].ships.length, 0);
        assert.ok(!('shotStyle' in packet.state.lastShot));
        assert.ok(!('aircraft' in packet.state.lastShot));
      }
    }
  } finally {
    clients.forEach(client => client.disconnect());
    await server.close();
  }
});

test('explicit room:leave mid-game triggers immediate SURRENDER', async () => {
  const server = await startTestServer();
  const c1 = createClient(server.baseUrl, { transports: ['websocket'] });
  const c2 = createClient(server.baseUrl, { transports: ['websocket'] });

  try {
    await Promise.all([waitForEvent(c1, 'connect'), waitForEvent(c2, 'connect')]);
    const { roomId } = await emitAck(c1, 'room:create', { playerName: 'Alice' });
    await emitAck(c2, 'room:join', { roomId, playerName: 'Bob' });
    await emitAck(c1, 'room:start', { roomId });
    await emitAck(c1, 'game:place_fleet', { roomId, ships: FLEET_A });
    await emitAck(c2, 'game:place_fleet', { roomId, ships: FLEET_B });

    const gameOverP1 = waitForEvent(c1, 'game:update', (d) => d.state.phase === 'GAME_OVER');
    await emitAck(c2, 'room:leave', { roomId });
    const over = await gameOverP1;
    assert.equal(over.state.winReason, 'SURRENDER');
    assert.equal(over.state.winnerId, over.state.players[0].id);
  } finally {
    c1.disconnect();
    c2.disconnect();
    await server.close();
  }
});

test('plays against Captain bot and supports instant bot rematch', async () => {
  const server = await startTestServer();
  const c1 = createClient(server.baseUrl, { transports: ['websocket'] });

  try {
    await waitForEvent(c1, 'connect');
    const { roomId, playerId } = await emitAck(c1, 'room:create', {
      playerName: 'Solo', settings: { bonusTurnOnHit: false },
    });
    const addBotRes = await emitAck(c1, 'room:add_bot', { roomId, difficulty: 'captain' });
    assert.equal(addBotRes.success, true);

    const initP = waitForEvent(c1, 'game:init');
    await emitAck(c1, 'room:start', { roomId });
    await initP;

    const battleP = waitForEvent(c1, 'game:update', (d) => d.state.phase === 'BATTLE');
    await emitAck(c1, 'game:place_fleet', { roomId, ships: FLEET_A });
    await battleP;

    const botCycle = ['plane', 'iceberg', 'tsunami', 'orca', 'megalodon', 'missile', 'octopus', 'pirate'];
    for (const [col, expectedStyle] of botCycle.entries()) {
      const botUpdate = waitForEvent(c1, 'game:update', packet =>
        packet.events.some(event => event.type === 'SHOT_FIRED' && event.shooterId !== playerId)
      );
      assert.equal((await emitAck(c1, 'game:fire', { roomId, row: 0, col })).success, true);
      const packet = await botUpdate;
      const shot = packet.events.find(event => event.type === 'SHOT_FIRED');
      assert.equal(shot.shotStyle, expectedStyle);
      if (expectedStyle === 'plane') assert.ok(AIRCRAFT_TYPES.includes(shot.aircraft));
      else assert.ok(!('aircraft' in shot));
    }

    // Surrender & instant rematch
    const overP = waitForEvent(c1, 'game:update', (d) => d.state.phase === 'GAME_OVER');
    await emitAck(c1, 'game:surrender', { roomId });
    await overP;

    const rematchP = waitForEvent(c1, 'game:init', (d) => d.state.phase === 'PLACEMENT');
    await emitAck(c1, 'game:rematch', { roomId });
    await rematchP;
  } finally {
    c1.disconnect();
    await server.close();
  }
});
