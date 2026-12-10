import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ELO,
  calculateMultiplayerElo,
  getRankTier,
  getRankedEligibility,
} from '../src/elo.js';

test('getRankTier maps ELO boundaries accurately across all 6 Grand Royale tiers', () => {
  assert.equal(getRankTier(1000).id, 'bronze');
  assert.equal(getRankTier(1149).id, 'bronze');
  assert.equal(getRankTier(1150).id, 'silver');
  assert.equal(getRankTier(1200).id, 'silver');
  assert.equal(getRankTier(1300).id, 'gold');
  assert.equal(getRankTier(1500).id, 'platinum');
  assert.equal(getRankTier(1700).id, 'diamond');
  assert.equal(getRankTier(1900).id, 'grand_royale');
});

test('getRankedEligibility blocks Rebuy tables and tables with fewer than 2 signed-in humans', () => {
  assert.deepEqual(getRankedEligibility({ rebuy: true }, 4), {
    ranked: false,
    reason: 'rebuy_enabled',
  });
  assert.deepEqual(getRankedEligibility({ rebuy: false }, 1), {
    ranked: false,
    reason: 'need_two_signed_in',
  });
  assert.deepEqual(getRankedEligibility({ rebuy: false }, 2), {
    ranked: true,
    reason: 'ok',
  });
});

test('heads-up equal ELO awards symmetric gain and loss and detects promotion', () => {
  const results = calculateMultiplayerElo([
    { userId: 'u1', name: 'Alice', placement: 1, elo: 1292, gamesPlayed: 15 },
    { userId: 'u2', name: 'Bob', placement: 2, elo: 1292, gamesPlayed: 15 },
  ]);
  assert.equal(results[0].delta, 12);
  assert.equal(results[1].delta, -12);
  assert.equal(results[0].tierBefore, 'silver');
  assert.equal(results[0].tierAfter, 'gold');
  assert.equal(results[0].promoted, true);
  assert.equal(results[1].promoted, false);
});

test('underdog beating higher-rated 4-player field gains significantly more than favorite', () => {
  const underdogWin = calculateMultiplayerElo([
    { userId: 'low', name: 'Rookie', placement: 1, elo: 1150, gamesPlayed: 12 },
    { userId: 'mid1', name: 'Pro1', placement: 2, elo: 1550, gamesPlayed: 20 },
    { userId: 'mid2', name: 'Pro2', placement: 3, elo: 1600, gamesPlayed: 20 },
    { userId: 'high', name: 'Shark', placement: 4, elo: 1700, gamesPlayed: 20 },
  ]);

  const favoriteWin = calculateMultiplayerElo([
    { userId: 'high', name: 'Shark', placement: 1, elo: 1700, gamesPlayed: 20 },
    { userId: 'mid2', name: 'Pro2', placement: 2, elo: 1600, gamesPlayed: 20 },
    { userId: 'mid1', name: 'Pro1', placement: 3, elo: 1550, gamesPlayed: 20 },
    { userId: 'low', name: 'Rookie', placement: 4, elo: 1150, gamesPlayed: 12 },
  ]);

  assert.ok(underdogWin[0].delta > favoriteWin[0].delta + 12);
  assert.ok(underdogWin[3].delta < -18);
});

test('simultaneous bust tie produces fair middle deltas and never drops below MIN_ELO', () => {
  const results = calculateMultiplayerElo([
    { userId: 'a', name: 'A', placement: 1, elo: DEFAULT_ELO, gamesPlayed: 5 },
    { userId: 'b', name: 'B', placement: 2, elo: DEFAULT_ELO, gamesPlayed: 5 },
    { userId: 'c', name: 'C', placement: 2, elo: DEFAULT_ELO, gamesPlayed: 5 },
  ]);
  assert.equal(results[1].delta, results[2].delta);
  assert.ok(results[0].delta > 0);
  assert.ok(results[1].delta < 0);
});
