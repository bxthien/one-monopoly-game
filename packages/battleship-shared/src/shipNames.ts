import { SHIP_IDS, type ShipId } from './types.js';

export type ShipNames = Partial<Record<ShipId, string>>;

const VESSEL_NAMES = [
  'Amber Sound', 'Blue Heron', 'Brass Bell', 'Cloudbreak', 'Coral Wren', 'Dawn Petrel',
  'Deepwater', 'Driftwood', 'Evening Star', 'Fair Weather', 'Far Horizon', 'Foam Crest',
  'Gannet', 'Glass Harbor', 'Gulf Lantern', 'Harbor Finch', 'High Tide', 'Iron Shoal',
  'Jade Meridian', 'Juniper', 'Keelbird', 'Marigold', 'Moonwake', 'North Current',
  'Ocean Lark', 'Pale Dolphin', 'Pearl Diver', 'Quiet Sound', 'Red Kestrel', 'Reef Runner',
  'Saltwind', 'Sea Holly', 'Sea Lantern', 'Silver Gull', 'Snow Petrel', 'South Cape',
  'Starling', 'Sundial', 'Tern', 'Westward',
] as const;

/** Draw both rosters from one pool, independently of placement and ship coordinates. */
export function generateShipNames(
  previous: ReadonlyArray<ShipNames | undefined> = [],
  rng: () => number = Math.random
): [ShipNames, ShipNames] {
  const used = new Set(previous.flatMap(roster => Object.values(roster ?? {})));
  const pool = VESSEL_NAMES.filter(name => !used.has(name));
  // Two prior five-ship rosters normally leave thirty fresh names. An older
  // caller supplying a longer archive may require some names to be reused.
  if (pool.length < 2 * SHIP_IDS.length) pool.push(...VESSEL_NAMES.filter(name => used.has(name)));
  const drawFleet = (): ShipNames => {
    const names: ShipNames = {};
    for (const id of SHIP_IDS) {
      const index = Math.floor(rng() * pool.length);
      names[id] = pool.splice(index, 1)[0];
    }
    return names;
  };
  return [drawFleet(), drawFleet()];
}
