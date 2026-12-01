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
