import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAdminAuthenticator, parseAdminEmails } from '../dist/admin/adminAuth.js';
import { HallOfFameService } from '../dist/hallOfFame.js';

test('createAdminAuthenticator supports both Admin Key and Google ADMIN_EMAILS safely', async () => {
  const adminEmails = parseAdminEmails('Boss@Example.com, ops@one-line.com, invalid-entry');
  assert.equal(adminEmails.size, 2);

  const auth = createAdminAuthenticator({
    adminKey: 'super-secret-key',
    adminEmails,
    authService: {
      verifyToken: async (tok) => {
        if (tok === 'tok-boss') {
          return { id: 'u1', google: true, email: 'boss@example.com', displayName: 'Boss', avatarUrl: null };
        }
        if (tok === 'tok-guest') {
          return { id: 'u2', google: true, email: 'guest@example.com', displayName: 'Guest', avatarUrl: null };
        }
        return null;
      },
    },
  });

  // 1. Wrong key rejected
  const badKey = await auth.authenticate({ 'x-admin-key': 'wrong' });
  assert.equal(badKey.authorized, false);

  // 2. Valid Admin Key accepted
  const okKey = await auth.authenticate({ 'x-admin-key': 'super-secret-key' });
  assert.equal(okKey.authorized, true);
  assert.equal(okKey.method, 'key');

  // 3. Authorized Google Admin email accepted (case-insensitive)
  const okGoogle = await auth.authenticate({ authorization: 'Bearer tok-boss' });
  assert.equal(okGoogle.authorized, true);
  assert.equal(okGoogle.method, 'google');
  assert.equal(okGoogle.identity, 'boss@example.com');

  // 4. Non-admin Google email rejected
  const nonAdmin = await auth.authenticate({ authorization: 'Bearer tok-guest' });
  assert.equal(nonAdmin.authorized, false);
});

test('HallOfFameService adminListRatings, adminUpdateRating, reset, and adminDeleteRating', async () => {
  const tmpHall = path.join(os.tmpdir(), `adm-hof-${Date.now()}.json`);
  const tmpPoker = path.join(os.tmpdir(), `adm-poker-${Date.now()}.json`);
  const hall = new HallOfFameService(null, tmpHall, tmpPoker);

  try {
    await hall.recordMultiplayerElo('manifest', [
      { userId: 'u1', name: 'Captain A', avatarUrl: null, placement: 1 },
      { userId: 'u2', name: 'Captain B', avatarUrl: null, placement: 2 },
    ]);
    await hall.submitSoloScore(
      { id: 'u1', google: true, email: 'a@x.com', displayName: 'Captain A', avatarUrl: null },
      'fleet-merge',
      6400,
    );

    const all = await hall.adminListRatings('all', '');
    assert.equal(all.length, 3);

    const onlyManifest = await hall.adminListRatings('manifest', 'Captain A');
    assert.equal(onlyManifest.length, 1);

    // Edit ELO
    await hall.adminUpdateRating('u1', 'manifest', { elo: 1850 });
    const updated = await hall.adminListRatings('manifest', 'Captain A');
    assert.equal(updated[0].elo, 1850);
    assert.equal(updated[0].tier, 'diamond');

    // Edit Solo score
    await hall.adminUpdateRating('u1', 'fleet-merge', { bestScore: 12000 });
    const updatedSolo = await hall.adminListRatings('fleet-merge', 'Captain A');
    assert.equal(updatedSolo[0].bestScore, 12000);

    // Reset rating
    await hall.adminUpdateRating('u1', 'manifest', { reset: true });
    const afterReset = await hall.adminListRatings('manifest', 'Captain A');
    assert.equal(afterReset.length, 0); // gamesPlayed === 0 excluded from active list

    // Delete rating
    await hall.adminDeleteRating('u2', 'manifest');
    const afterDel = await hall.adminListRatings('manifest', '');
    assert.equal(afterDel.length, 0);
  } finally {
    if (fs.existsSync(tmpHall)) fs.unlinkSync(tmpHall);
    if (fs.existsSync(tmpPoker)) fs.unlinkSync(tmpPoker);
  }
});
