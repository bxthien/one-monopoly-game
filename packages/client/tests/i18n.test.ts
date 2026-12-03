import assert from 'node:assert/strict';
import test from 'node:test';
import { locales, SUPPORTED_LANGUAGES, type Language } from '../src/i18n/locales/index.js';
import { portGuide, localizePort } from '../src/components/ports/portGuide.js';
import { TOKEN_CONFIG, getTokenLocalized } from '../src/components/TokenBadge.js';
import { QUICK_CHAT_PRESETS } from '../src/hooks/useSocket.js';
import {
  BOARD_TILES,
  FREIGHT_RIVAL_STYLES,
  GAME_CARDS,
  LOOP_GROUPS_CONFIG,
  SECRET_MISSIONS,
  VESSEL_TOKENS,
  type LoopGroup,
} from '@one-monopoly/shared';
import {
  localizeBotName,
  localizeCard,
  localizeFreightRival,
  localizeGroupName,
  localizeMission,
  localizeSideName,
  localizeTileName,
} from '../src/i18n/helpers.js';

const LANG_CODES: readonly Language[] = SUPPORTED_LANGUAGES.map((entry) => entry.code);

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenKeys(value as Record<string, unknown>, fullKey));
    } else if (Array.isArray(value)) {
      result[fullKey] = `array(${value.length})`;
    } else {
      result[fullKey] = String(value);
    }
  }
  return result;
}

test('all 4 locale files (en, vi, ko, zh) have 100% identical keys and non-empty values', () => {
  assert.deepEqual([...LANG_CODES], ['en', 'vi', 'ko', 'zh']);
  const enFlat = flattenKeys(locales.en as unknown as Record<string, unknown>);
  const enKeys = Object.keys(enFlat).sort();
  assert.ok(enKeys.length > 200, 'Expected comprehensive unified locale dictionary');

  for (const lang of LANG_CODES) {
    const flat = flattenKeys(locales[lang] as unknown as Record<string, unknown>);
    const keys = Object.keys(flat).sort();
    assert.deepEqual(keys, enKeys, `Key mismatch in locales/${lang}.ts`);
    for (const key of keys) {
      assert.ok(flat[key].trim().length > 0, `Empty value for ${lang}.${key}`);
    }
  }
});

test('all 20 event cards and 5 secret missions are localized across all 4 languages', () => {
  assert.equal(GAME_CARDS.length, 20);
  assert.equal(SECRET_MISSIONS.length, 5);
  for (const lang of LANG_CODES) {
    for (const card of GAME_CARDS) {
      const loc = localizeCard(card, lang);
      assert.ok(loc.title.trim().length > 0, `Missing card title for ${card.id} in ${lang}`);
      assert.ok(loc.description.trim().length > 0, `Missing card desc for ${card.id} in ${lang}`);
    }
    for (const mission of SECRET_MISSIONS) {
      const loc = localizeMission(mission, lang);
      assert.ok(loc.title.trim().length > 0, `Missing mission title for ${mission.id} in ${lang}`);
      assert.ok(loc.description.trim().length > 0, `Missing mission desc for ${mission.id} in ${lang}`);
    }
  }
});

test('all 18 ports in portGuide have non-empty en/vi/ko/zh translations without duplicate Chinese 港 suffix', () => {
  const entries = Object.values(portGuide);
  assert.equal(entries.length, 18);
  for (const guide of entries) {
    for (const lang of LANG_CODES) {
      const loc = localizePort(guide, lang);
      assert.ok(loc.name.trim().length > 0, `Missing port name for ${guide.code} in ${lang}`);
      assert.ok(loc.country.trim().length > 0, `Missing port country for ${guide.code} in ${lang}`);
      assert.ok(loc.fact.trim().length > 0, `Missing port fact for ${guide.code} in ${lang}`);
      if (lang === 'zh') {
        assert.ok(!loc.name.endsWith('港'), `Chinese port name ${guide.code} should not end with 港: ${loc.name}`);
      }
    }
  }
});

test('all vessel tokens, rivals, quick chats, groups, sides, and tiles localize in all 4 languages', () => {
  assert.ok(QUICK_CHAT_PRESETS.length >= 6);
  for (const lang of LANG_CODES) {
    for (const token of VESSEL_TOKENS) {
      assert.ok(TOKEN_CONFIG[token]);
      const loc = getTokenLocalized(token, lang);
      assert.ok(loc.label.trim().length > 0);
      assert.ok(loc.shortName.trim().length > 0);
      assert.ok(loc.desc.trim().length > 0);
    }
    for (const style of FREIGHT_RIVAL_STYLES) {
      const rival = localizeFreightRival(style, lang);
      assert.ok(rival.name.trim().length > 0);
      assert.ok(rival.shortName.trim().length > 0);
      assert.ok(rival.description.trim().length > 0);
    }
    for (const preset of QUICK_CHAT_PRESETS) {
      assert.ok(preset[lang].trim().length > 0);
    }
    assert.ok(localizeBotName('AI Thuyền Phó', lang).trim().length > 0);
    for (const group of Object.keys(LOOP_GROUPS_CONFIG) as LoopGroup[]) {
      assert.ok(localizeGroupName(group, lang).trim().length > 0);
    }
    for (const side of [1, 2, 3, 4]) {
      assert.ok(localizeSideName(side, lang).trim().length > 0);
    }
    for (const tile of BOARD_TILES) {
      assert.ok(localizeTileName(tile.id, lang).trim().length > 0);
    }
  }
});
