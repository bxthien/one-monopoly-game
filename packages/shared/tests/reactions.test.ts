import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getReactionItem,
  getReactionWireKey,
  isValidReaction,
  PINNED_REACTION_ITEMS,
  REACTION_CATEGORIES,
  REACTION_ITEMS,
} from '../src/reactions.js';

describe('shared reactions registry', () => {
  it('defines unique ids, valid categories, and 4-language labels for every reaction', () => {
    const categoryIds = new Set(REACTION_CATEGORIES.map((c) => c.id));
    const seenIds = new Set<string>();

    assert.ok(REACTION_ITEMS.length >= 24, 'expected expanded reaction catalog');

    for (const item of REACTION_ITEMS) {
      assert.ok(!seenIds.has(item.id), `duplicate reaction id: ${item.id}`);
      seenIds.add(item.id);
      assert.ok(categoryIds.has(item.category), `unknown category: ${item.category}`);
      assert.ok(item.value.length > 0, `empty value for ${item.id}`);

      for (const lang of ['en', 'vi', 'ko', 'zh'] as const) {
        assert.ok(
          item.label[lang] && item.label[lang].trim().length > 0,
          `missing ${lang} label for ${item.id}`
        );
      }
    }
  });

  it('pins the 6 default quick-bar reactions', () => {
    assert.equal(PINNED_REACTION_ITEMS.length, 6);
    assert.deepEqual(
      PINNED_REACTION_ITEMS.map((item) => item.value),
      ['🚢', '📦', '🛟', '💸', '👏', '🔥']
    );
  });

  it('resolves reactions by both semantic id and raw emoji wire value', () => {
    assert.equal(isValidReaction('🛟'), true);
    assert.equal(isValidReaction('lifebuoy'), true);
    assert.equal(isValidReaction('🚀'), true);
    assert.equal(isValidReaction('rocket'), true);
    assert.equal(isValidReaction(''), false);
    assert.equal(isValidReaction('not-a-reaction'), false);

    const rocket = getReactionItem('rocket');
    assert.ok(rocket);
    assert.equal(getReactionWireKey(rocket), '🚀');
    assert.equal(getReactionItem('🚀')?.id, 'rocket');
  });
});
