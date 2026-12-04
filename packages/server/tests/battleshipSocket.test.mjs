import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { io as createClient } from 'socket.io-client';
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

    const battleStarted = waitForEvent(c1, 'game:update', (d) => d.state.phase === 'BATTLE');
    await emitAck(c1, 'game:place_fleet', { roomId, ships: FLEET_A });
    await emitAck(c2, 'game:place_fleet', { roomId, ships: FLEET_B });
    const update1 = await battleStarted;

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
    await rematchInit;

    c1Reconnect.disconnect();
  } finally {
    c1.disconnect();
    c2.disconnect();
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
    const { roomId } = await emitAck(c1, 'room:create', { playerName: 'Solo' });
    const addBotRes = await emitAck(c1, 'room:add_bot', { roomId, difficulty: 'captain' });
    assert.equal(addBotRes.success, true);

    const initP = waitForEvent(c1, 'game:init');
    await emitAck(c1, 'room:start', { roomId });
    await initP;

    const battleP = waitForEvent(c1, 'game:update', (d) => d.state.phase === 'BATTLE');
    await emitAck(c1, 'game:place_fleet', { roomId, ships: FLEET_A });
    await battleP;

    // Fire one shot; if miss, bot responds automatically
    const fireRes = await emitAck(c1, 'game:fire', { roomId, row: 0, col: 0 });
    assert.equal(fireRes.success, true);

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
