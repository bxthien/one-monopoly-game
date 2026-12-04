import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { GameConfigStore } from '../dist/gameConfig.js';

test('GameConfigStore defaults all games to enabled and persists toggles', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'one-games-cfg-'));
  const filePath = path.join(tmpDir, 'games.json');

  const store = new GameConfigStore(['monopoly', 'battleship'], filePath);
  assert.equal(store.isEnabled('monopoly'), true);
  assert.equal(store.isEnabled('battleship'), true);

  store.setEnabled('battleship', false);
  assert.equal(store.isEnabled('battleship'), false);
  assert.equal(store.isEnabled('monopoly'), true);

  // Reload from disk to verify persistence
  const reloaded = new GameConfigStore(['monopoly', 'battleship'], filePath);
  assert.equal(reloaded.isEnabled('battleship'), false);
  assert.equal(reloaded.isEnabled('monopoly'), true);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('GameConfigStore rejects unknown game ids', () => {
  const store = new GameConfigStore(['monopoly', 'battleship']);
  assert.throws(() => store.setEnabled('unknown', false), /Unknown game/);
});
