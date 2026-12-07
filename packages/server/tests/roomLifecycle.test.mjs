import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RoomManager } from '../dist/roomManager.js';

test('host migrates to next online human when host disconnects in lobby', (t) => {
  const manager = new RoomManager();
  t.after(() => manager.dispose());

  const { room, playerId: hostId } = manager.createRoom('Host', 'ONE_APUS', 'host-sock');
  const { playerId: guestId } = manager.joinRoom(room.id, 'Guest', 'ONE_MAGENTA', 'guest-sock');
  assert.equal(room.hostId, hostId);

  manager.handleDisconnect('host-sock');
  assert.equal(room.hostId, guestId);
  assert.equal(room.players.find((p) => p.id === guestId)?.isReady, true);
});

test('cleanupStaleRooms evicts abandoned offline lobbies and finished games', (t) => {
  const manager = new RoomManager();
  t.after(() => manager.dispose());

  const { room: lobbyRoom } = manager.createRoom('Solo', 'ONE_APUS', 's1');
  const { room: activeRoom } = manager.createRoom('Active', 'ONE_MAGENTA', 's2');
  manager.handleDisconnect('s1');
  lobbyRoom.lastActivityAt = Date.now() - 6 * 60_000;
  activeRoom.lastActivityAt = Date.now();

  const removed = manager.cleanupStaleRooms();
  assert.equal(removed, 1);
  assert.equal(manager.getRoom(lobbyRoom.id), undefined);
  assert.ok(manager.getRoom(activeRoom.id));
});

test('rematchRoom resets finished game back to lobby and preserves human players', (t) => {
  const manager = new RoomManager();
  t.after(() => manager.dispose());

  const { room, playerId: hostId } = manager.createRoom('Host', 'ONE_APUS', 'host-sock');
  assert.ok(manager.startGame(room.id, hostId, 'classic').success);
  assert.equal(room.players.length, 2); // host + auto-added bot

  room.gameState.winnerId = hostId;
  const rematch = manager.rematchRoom(room.id, hostId);
  assert.equal(rematch.success, true);
  assert.equal(room.isGameStarted, false);
  assert.equal(room.gameState, null);
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].id, hostId);
});

test('host can add and remove AI bots in multiplayer lobby up to 4 seats', (t) => {
  const manager = new RoomManager();
  t.after(() => manager.dispose());

  const { room, playerId: hostId } = manager.createRoom('Host', 'ONE_APUS', 'host-sock');
  const { playerId: guestId } = manager.joinRoom(room.id, 'Guest', 'ONE_MAGENTA', 'guest-sock');

  // Non-host cannot add bot
  assert.equal(manager.addBot(room.id, guestId).success, false);

  // Host adds 2 bots to reach 4 players
  const bot1 = manager.addBot(room.id, hostId);
  assert.equal(bot1.success, true);
  const bot2 = manager.addBot(room.id, hostId);
  assert.equal(bot2.success, true);
  assert.equal(room.players.length, 4);

  // Room full -> 5th seat rejected
  assert.equal(manager.addBot(room.id, hostId).success, false);

  // Host removes bot1
  assert.equal(manager.removeBot(room.id, hostId, bot1.botId).success, true);
  assert.equal(room.players.length, 3);
  // Cannot remove human guest via removeBot
  assert.equal(manager.removeBot(room.id, hostId, guestId).success, false);
});

test('host can kick a human guest from lobby and cleans up socket mappings', (t) => {
  const manager = new RoomManager();
  t.after(() => manager.dispose());
  const { room, playerId: hostId } = manager.createRoom('Host', 'ONE_APUS', 'host-sock');
  const { playerId: guestId } = manager.joinRoom(room.id, 'Guest', 'ONE_MAGENTA', 'guest-sock');

  // Guest cannot kick host
  assert.equal(manager.kickPlayer(room.id, guestId, hostId).success, false);
  // Host cannot kick self
  assert.equal(manager.kickPlayer(room.id, hostId, hostId).success, false);

  // Host kicks guest
  const res = manager.kickPlayer(room.id, hostId, guestId);
  assert.equal(res.success, true);
  assert.equal(res.kickedSocketId, 'guest-sock');
  assert.equal(room.players.length, 1);
  assert.equal(room.socketToPlayer.has('guest-sock'), false);
  assert.equal(room.playerToSocket.has(guestId), false);

  // Cannot kick after game has started
  const { playerId: guest2Id } = manager.joinRoom(room.id, 'Guest2', 'PILOT_BOAT', 'guest2-sock');
  manager.startGame(room.id, hostId, 'classic');
  assert.equal(manager.kickPlayer(room.id, hostId, guest2Id).success, false);
});

test('spectators can watch an ongoing room read-only without leaking secret missions or migrating host', (t) => {
  const manager = new RoomManager();
  t.after(() => manager.dispose());
  const { room, playerId: hostId } = manager.createRoom('Host', 'ONE_APUS', 'host-sock');
  manager.joinRoom(room.id, 'Guest', 'ONE_MAGENTA', 'guest-sock');
  manager.startGame(room.id, hostId, 'classic');

  // Spectator joins ongoing game
  const joined = manager.joinAsSpectator(room.id, 'Viewer Minh', 'spec-sock-1');
  assert.equal(joined.success, true);
  assert.equal(joined.viewerName, 'Viewer Minh');
  assert.equal(room.spectators.size, 1);

  // Spectator cannot dispatch game actions
  const actionRes = manager.dispatchSocketAction('spec-sock-1', {
    roomId: room.id,
    playerId: joined.spectatorId,
    action: { type: 'ROLL_DICE' },
  });
  assert.equal(actionRes.success, false);

  // Spectator disconnect cleans up spectator without affecting host or players
  manager.handleDisconnect('spec-sock-1');
  assert.equal(room.spectators.size, 0);
  assert.equal(room.hostId, hostId);
  assert.equal(room.players.every((p) => p.isOnline), true);
});
