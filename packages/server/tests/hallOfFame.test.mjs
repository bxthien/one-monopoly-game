import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  HallOfFameService,
  computeAchievementBadges,
  soloScoreToTier,
} from '../dist/hallOfFame.js';

test('soloScoreToTier and computeAchievementBadges award all 6 signature badges accurately', () => {
  assert.equal(soloScoreToTier('fleet-merge', 1500), 'bronze');
  assert.equal(soloScoreToTier('fleet-merge', 8000), 'platinum');
  assert.equal(soloScoreToTier('fleet-merge', 25000), 'grand_royale');

  const badges = computeAchievementBadges({
    rank: 1,
    gamesPlayed: 12,
    wins: 9,
    streak: 4,
    peakElo: 1620,
    bestScore: 0,
    gamesActive: 3,
    gameId: 'poker',
  });
  assert.deepEqual(badges, [
    'champion',
    'hot_streak',
    'veteran',
    'sharpshooter',
    'high_roller',
    'grand_admiral',
  ]);
});

test('HallOfFameService persists solo high scores, ranks per game, and aggregates Overall prestige', async () => {
  const tmpHall = path.join(os.tmpdir(), `hof-test-${Date.now()}.json`);
  const tmpPoker = path.join(os.tmpdir(), `hof-poker-${Date.now()}.json`);

  // Seed a Poker player in local poker store so cross-game aggregation merges it
  fs.writeFileSync(
    tmpPoker,
    JSON.stringify({
      profiles: {
        u1: {
          userId: 'u1',
          displayName: 'Alice',
          avatarUrl: null,
          elo: 1520,
          peakElo: 1540,
          gamesPlayed: 10,
          wins: 7,
          podiums: 8,
          streak: 3,
          tier: 'platinum',
        },
      },
      matches: [],
    }),
  );

  const service = new HallOfFameService(null, tmpHall, tmpPoker);
  try {
    const alice = { id: 'u1', email: 'a@x.com', displayName: 'Alice', avatarUrl: null };
    const bob = { id: 'u2', email: 'b@x.com', displayName: 'Bob', avatarUrl: null };

    const s1 = await service.submitSoloScore(alice, 'fleet-merge', 9200);
    assert.equal(s1.bestScore, 9200);
    assert.equal(s1.tier, 'platinum');
    assert.equal(s1.isNewBest, true);

    const s2 = await service.submitSoloScore(bob, 'fleet-merge', 14500);
    assert.equal(s2.bestScore, 14500);
    assert.equal(s2.tier, 'diamond');

    // Per-game Fleet Merge leaderboard: Bob #1, Alice #2
    const fm = await service.getHallOfFame('fleet-merge', 10, 'u1');
    assert.equal(fm.metricMode, 'score');
    assert.equal(fm.entries.length, 2);
    assert.equal(fm.entries[0].displayName, 'Bob');
    assert.ok(fm.entries[0].badges.includes('champion'));
    assert.ok(fm.entries[0].badges.includes('high_roller'));
    assert.equal(fm.me?.rank, 2);
    assert.ok(fm.me?.badges.includes('grand_admiral'));

    // Overall Hall of Fame: Alice leads Prestige (active in 2 games + high ELO + wins!)
    const all = await service.getHallOfFame('all', 10, 'u1');
    assert.equal(all.metricMode, 'prestige');
    assert.equal(all.entries[0].displayName, 'Alice');
    assert.equal(all.entries[0].gamesActive, 2);
    assert.ok(all.entries[0].badges.includes('grand_admiral'));
    assert.ok(all.entries[0].badges.includes('veteran'));
  } finally {
    if (fs.existsSync(tmpHall)) fs.unlinkSync(tmpHall);
    if (fs.existsSync(tmpPoker)) fs.unlinkSync(tmpPoker);
  }
});

test('HallOfFameService.recordMultiplayerElo updates Battleship, Harbor Race, Monopoly ELO and blocks self-farming', async () => {
  const tmpHall = path.join(os.tmpdir(), `hof-elo-${Date.now()}.json`);
  const tmpPoker = path.join(os.tmpdir(), `hof-elo-poker-${Date.now()}.json`);
  const service = new HallOfFameService(null, tmpHall, tmpPoker);

  try {
    // Same Google account in 2 seats must be ignored (no ELO farming)
    const blocked = await service.recordMultiplayerElo('battleship', [
      { userId: 'u1', name: 'Alice', avatarUrl: null, placement: 1 },
      { userId: 'u1', name: 'Alice Alt', avatarUrl: null, placement: 2 },
    ]);
    assert.deepEqual(blocked, []);

    // 2-player Battleship ranked match
    const bsResults = await service.recordMultiplayerElo('battleship', [
      { userId: 'u1', name: 'Alice', avatarUrl: null, placement: 1 },
      { userId: 'u2', name: 'Bob', avatarUrl: null, placement: 2 },
    ]);
    assert.equal(bsResults.length, 2);
    assert.ok(bsResults[0].delta > 0 && bsResults[0].eloAfter > 1200);
    assert.ok(bsResults[1].delta < 0 && bsResults[1].eloAfter < 1200);

    // 3-player Harbor Race ranked match
    const hrResults = await service.recordMultiplayerElo('harbor-race', [
      { userId: 'u2', name: 'Bob', avatarUrl: null, placement: 1 },
      { userId: 'u3', name: 'Charlie', avatarUrl: null, placement: 2 },
      { userId: 'u1', name: 'Alice', avatarUrl: null, placement: 3 },
    ]);
    assert.equal(hrResults.length, 3);
    assert.ok(hrResults[0].eloAfter > 1200);
    assert.ok(hrResults[2].eloAfter < 1200);

    // 2-player Monopoly ranked match
    const monoResults = await service.recordMultiplayerElo('monopoly', [
      { userId: 'u1', name: 'Alice', avatarUrl: null, placement: 1 },
      { userId: 'u3', name: 'Charlie', avatarUrl: null, placement: 2 },
    ]);
    assert.equal(monoResults.length, 2);
    assert.ok(monoResults[0].eloAfter > 1200);

    const bsBoard = await service.getHallOfFame('battleship', 10, 'u1');
    assert.equal(bsBoard.metricMode, 'elo');
    assert.equal(bsBoard.entries[0].displayName, 'Alice');
    assert.equal(bsBoard.entries[0].wins, 1);

    const hrBoard = await service.getHallOfFame('harbor-race', 10, 'u2');
    assert.equal(hrBoard.entries[0].displayName, 'Bob');

    const monoBoard = await service.getHallOfFame('monopoly', 10, 'u1');
    assert.equal(monoBoard.entries[0].displayName, 'Alice');

    // Alice played 3 distinct games → Grand Admiral badge unlocked
    const overall = await service.getHallOfFame('all', 10, 'u1');
    const aliceEntry = overall.entries.find((e) => e.userId === 'u1');
    assert.ok(aliceEntry);
    assert.equal(aliceEntry.gamesActive, 3);
    assert.ok(aliceEntry.badges.includes('grand_admiral'));
  } finally {
    if (fs.existsSync(tmpHall)) fs.unlinkSync(tmpHall);
    if (fs.existsSync(tmpPoker)) fs.unlinkSync(tmpPoker);
  }
});

test('Battleship socket automatically settles ranked ELO when two Google-authenticated players finish a match', async () => {
  const { createServer } = await import('node:http');
  const { Server } = await import('socket.io');
  const { io: ioClient } = await import('socket.io-client');
  const { registerBattleshipSocket } = await import('../dist/battleship/socketNamespace.js');

  const tmpHall = path.join(os.tmpdir(), `hof-bs-sock-${Date.now()}.json`);
  const tmpPoker = path.join(os.tmpdir(), `hof-bs-poker-${Date.now()}.json`);
  const hallOfFame = new HallOfFameService(null, tmpHall, tmpPoker);

  const mockUsers = {
    'tok-alice': { id: 'u-alice', email: 'a@test.com', displayName: 'Admiral Alice', avatarUrl: null },
    'tok-bob': { id: 'u-bob', email: 'b@test.com', displayName: 'Captain Bob', avatarUrl: null },
  };
  const mockAuth = {
    enabled: true,
    client: null,
    verifyToken: async (tok) => mockUsers[tok] ?? null,
  };

  const httpServer = createServer();
  const io = new Server(httpServer);
  const { roomManager } = registerBattleshipSocket(io, { auth: mockAuth, hallOfFame });

  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();
  const url = `http://127.0.0.1:${port}/battleship`;

  const s1 = ioClient(url, { transports: ['websocket'], auth: { accessToken: 'tok-alice' } });
  const s2 = ioClient(url, { transports: ['websocket'], auth: { accessToken: 'tok-bob' } });

  try {
    await Promise.all([
      new Promise((res) => s1.once('connect', res)),
      new Promise((res) => s2.once('connect', res)),
    ]);

    const eloSettledPromise = new Promise((resolve) => {
      s1.once('elo:settled', resolve);
    });

    const created = await new Promise((res) =>
      s1.emit('room:create', { playerName: 'Admiral Alice' }, res),
    );
    assert.equal(created.success, true);

    const joined = await new Promise((res) =>
      s2.emit('room:join', { roomId: created.roomId, playerName: 'Captain Bob' }, res),
    );
    assert.equal(joined.success, true);

    const started = await new Promise((res) =>
      s1.emit('room:start', { roomId: created.roomId }, res),
    );
    assert.equal(started.success, true);

    // Bob surrenders → Alice wins and Battleship ELO settles automatically
    const surrendered = await new Promise((res) =>
      s2.emit('game:surrender', { roomId: created.roomId }, res),
    );
    assert.equal(surrendered.success, true);

    const settled = await eloSettledPromise;
    assert.equal(settled.gameId, 'battleship');
    assert.equal(settled.results.length, 2);
    assert.equal(settled.results[0].userId, 'u-alice');
    assert.ok(settled.results[0].eloAfter > 1200);
    assert.equal(settled.results[1].userId, 'u-bob');
    assert.ok(settled.results[1].eloAfter < 1200);

    const board = await hallOfFame.getHallOfFame('battleship', 10, 'u-alice');
    assert.equal(board.entries.length, 2);
    assert.equal(board.entries[0].displayName, 'Admiral Alice');
    assert.equal(board.entries[0].wins, 1);
  } finally {
    s1.disconnect();
    s2.disconnect();
    roomManager.disposeAll();
    await new Promise((resolve) => io.close(resolve));
    httpServer.close();
    if (fs.existsSync(tmpHall)) fs.unlinkSync(tmpHall);
    if (fs.existsSync(tmpPoker)) fs.unlinkSync(tmpPoker);
  }
});

test('Monthly seasons reset fresh to 1200 ELO / 0 score each month while All-Time keeps accumulating', async () => {
  const tmpHall = path.join(os.tmpdir(), `hof-monthly-${Date.now()}.json`);
  const tmpPoker = path.join(os.tmpdir(), `hof-monthly-poker-${Date.now()}.json`);
  const service = new HallOfFameService(null, tmpHall, tmpPoker);

  try {
    const alice = { id: 'u1', google: true, email: 'a@x.com', displayName: 'Alice', avatarUrl: null };
    const bob = { id: 'u2', google: true, email: 'b@x.com', displayName: 'Bob', avatarUrl: null };

    // November 2026: Alice wins Manifest + scores 9500 in Fleet Merge
    await service.recordMultiplayerElo(
      'manifest',
      [
        { userId: 'u1', name: 'Alice', avatarUrl: null, placement: 1 },
        { userId: 'u2', name: 'Bob', avatarUrl: null, placement: 2 },
      ],
      '2026-11',
    );
    await service.submitSoloScore(alice, 'fleet-merge', 9500, '2026-11');

    // December 2026: Bob wins Manifest (starts fresh from 1200 in 2026-12!) + scores 4200 in Fleet Merge
    await service.recordMultiplayerElo(
      'manifest',
      [
        { userId: 'u2', name: 'Bob', avatarUrl: null, placement: 1 },
        { userId: 'u1', name: 'Alice', avatarUrl: null, placement: 2 },
      ],
      '2026-12',
    );
    await service.submitSoloScore(bob, 'fleet-merge', 4200, '2026-12');

    // Check November archive
    const novManifest = await service.getHallOfFame('manifest', 10, 'u1', '2026-11');
    assert.equal(novManifest.season, '2026-11');
    assert.equal(novManifest.entries[0].displayName, 'Alice');
    assert.ok(novManifest.entries[0].elo > 1200);
    assert.equal(novManifest.entries[0].gamesPlayed, 1);

    // Check December season (independent reset — Bob is #1, Alice has 0 Fleet Merge in Dec)
    const decManifest = await service.getHallOfFame('manifest', 10, 'u2', '2026-12');
    assert.equal(decManifest.season, '2026-12');
    assert.equal(decManifest.entries[0].displayName, 'Bob');
    assert.ok(decManifest.entries[0].elo > 1200);
    assert.equal(decManifest.entries[0].gamesPlayed, 1);
    assert.ok(decManifest.availableSeasons.includes('2026-11'));
    assert.ok(decManifest.availableSeasons.includes('2026-12'));

    const decFleet = await service.getHallOfFame('fleet-merge', 10, 'u2', '2026-12');
    assert.equal(decFleet.entries.length, 1);
    assert.equal(decFleet.entries[0].displayName, 'Bob');
    assert.equal(decFleet.entries[0].bestScore, 4200);

    // Check All-Time: both matches accumulated (2 gamesPlayed each) and both Solo scores kept
    const allManifest = await service.getHallOfFame('manifest', 10, 'u1', 'all');
    assert.equal(allManifest.season, 'all');
    assert.equal(allManifest.entries.length, 2);
    assert.equal(allManifest.entries[0].gamesPlayed, 2);
    assert.equal(allManifest.entries[1].gamesPlayed, 2);

    const allFleet = await service.getHallOfFame('fleet-merge', 10, 'u1', 'all');
    assert.equal(allFleet.entries.length, 2);
    assert.equal(allFleet.entries[0].displayName, 'Alice');
    assert.equal(allFleet.entries[0].bestScore, 9500);

    // Player Search & Public Profile (viewing another player's profile + badge progress + recent match history)
    const searchBob = await service.searchPlayers('bo', 10);
    assert.equal(searchBob.length, 1);
    assert.equal(searchBob[0].userId, 'u2');

    const bobProfile = await service.getPlayerProfile('u2', 'u1');
    assert.ok(bobProfile);
    assert.equal(bobProfile.isSelf, false);
    assert.equal(bobProfile.profile.displayName, 'Bob');
    assert.equal(bobProfile.overall.gamesActive, 2);
    assert.ok(bobProfile.badgeProgress.length === 6);
    const grandAdmiral = bobProfile.badgeProgress.find((b) => b.id === 'grand_admiral');
    assert.equal(grandAdmiral?.earned, true);
    assert.ok(bobProfile.recentMatches.length >= 3); // 2 manifest matches + 1 fleet-merge run
  } finally {
    if (fs.existsSync(tmpHall)) fs.unlinkSync(tmpHall);
    if (fs.existsSync(tmpPoker)) fs.unlinkSync(tmpPoker);
  }
});
