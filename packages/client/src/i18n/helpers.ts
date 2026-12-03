import {
  BOARD_SIDES,
  BOARD_TILES,
  FREIGHT_RIVALS,
  LOOP_GROUPS_CONFIG,
  type FreightRivalStyle,
  type GameCard,
  type LoopGroup,
  type SecretMissionCard,
} from '@one-monopoly/shared';
import { getLocale, type CardId, type Language, type MissionId, type PortCode } from './locales/index.js';

export function localizeFreightRival(style: FreightRivalStyle, lang: Language): {
  name: string;
  shortName: string;
  description: string;
  emoji: string;
} {
  const loc = getLocale(lang).rivals[style];
  return { ...loc, emoji: FREIGHT_RIVALS[style].emoji };
}

export function localizeBotName(name: string, lang: Language | boolean): string {
  const code: Language = typeof lang === 'boolean' ? (lang ? 'vi' : 'en') : lang;
  if (code === 'vi') return name;
  const bots = getLocale(code).bots;
  return name
    .replace('AI Thuyền Phó', bots.firstMate)
    .replace('AI Hải Trình', bots.navigator)
    .replace('AI Đại Dương', bots.commodore)
    .replace('Đội vỏ rỗng', bots.emptyFleet)
    .replace('Hãng tàu ven biển', bots.coastalCarrier);
}

export function localizeGroupName(group: LoopGroup, lang: Language): string {
  return getLocale(lang).groups[group] ?? LOOP_GROUPS_CONFIG[group].name;
}

export function localizeSideName(sideIndex: number, lang: Language): string {
  const key = String(sideIndex) as '1' | '2' | '3' | '4';
  const loc = getLocale(lang).sides[key];
  if (loc) return loc;
  const side = BOARD_SIDES.find((s) => s.id === sideIndex);
  return side?.name ?? `Side ${sideIndex}`;
}

export function localizeTileName(tileId: number, lang: Language): string {
  const tile = BOARD_TILES[tileId];
  if (!tile) return `#${tileId}`;
  const loc = getLocale(lang);
  if (tile.code in loc.ports) {
    return loc.ports[tile.code as PortCode].name;
  }
  if (tile.code in loc.specialTiles) {
    return loc.specialTiles[tile.code];
  }
  return lang === 'vi' ? (tile.nameVi ?? tile.name) : tile.name;
}

export function localizeCard(card: GameCard, lang: Language): { title: string; description: string } {
  const entry = getLocale(lang).cards[card.id as CardId];
  if (entry) return entry;
  return {
    title: lang === 'vi' && card.titleVi ? card.titleVi : card.title,
    description: lang === 'vi' && card.descriptionVi ? card.descriptionVi : card.description,
  };
}

export function localizeMission(mission: SecretMissionCard, lang: Language): { title: string; description: string } {
  const entry = getLocale(lang).missions.items[mission.id as MissionId];
  if (entry) return entry;
  return {
    title: lang === 'vi' && mission.titleVi ? mission.titleVi : mission.title,
    description: lang === 'vi' && mission.descriptionVi ? mission.descriptionVi : mission.description,
  };
}

export function localizeMissionObjective(key: string, fallbackLabel: string, lang: Language): string {
  const objectives = getLocale(lang).missions.objectives;
  if (key === 'innovation') return objectives.innovation;
  if (key === 'green-fleet') return objectives['green-fleet'];
  return fallbackLabel;
}

export function localizeTradeRestriction(reason: string, lang: Language): string {
  return getLocale(lang).tradeRestrictions[reason] ?? reason;
}

export function localizeServerReason(reason: string, lang: Language): string {
  const map = getLocale(lang).serverReasons;
  if (reason in map) return map[reason];
  // Handle dynamic tile/rent reasons from shared engine (e.g. "Phí cảng Tokyo..." or tile names)
  for (const [key, translated] of Object.entries(map)) {
    if (reason.includes(key)) {
      return reason.replace(key, translated);
    }
  }
  return reason;
}
