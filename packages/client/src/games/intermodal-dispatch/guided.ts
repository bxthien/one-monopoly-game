import {
  contracts,
  edge,
  places,
  rates,
  regions,
  type Contract,
} from './network.js';

export const guidedSlot = 'one.intermodal-dispatch.guided.v1';
export const stages = ['pickup', 'haul', 'return', 'delivered'] as const;
export type Stage = (typeof stages)[number];
export interface Journey {
  version: 1;
  contract: string;
  stage: Stage;
  completed: number;
  earnings: number;
  linked: boolean;
}
export const firstTrip = (): Journey => ({
  version: 1,
  contract: 'central',
  stage: 'pickup',
  completed: 0,
  earnings: 0,
  linked: false,
});
export const tripContract = (s: Journey) =>
  contracts.find((c) => c.id === s.contract)!;
export const city = (id: string) => places[id].name.replace(/ DC$/, '');
export const carrier = (c: Contract) =>
  edge(c.routes[0][0], c.routes[0][1]).mode;
export const tripReward = (s: Journey) =>
  tripContract(s).freight + (s.linked ? rates.reuseBonus : 0);
export const regionLevel = (completed: number) =>
  rates.unlockAt.filter((n) => n <= completed).length - 1;
export function restoreJourney(raw: string | null): Journey {
  if (raw) {
    try {
      const s = JSON.parse(raw) as Journey;
      if (
        s?.version === 1 &&
        stages.includes(s.stage) &&
        Number.isSafeInteger(s.completed) &&
        s.completed >= 0 &&
        Number.isSafeInteger(s.earnings) &&
        s.earnings >= 0 &&
        typeof s.linked === 'boolean' &&
        contracts.some(
          (c) =>
            c.id === s.contract &&
            regions.indexOf(c.region) <= regionLevel(s.completed),
        )
      )
        return s;
    } catch {
      /* Start a fresh guided trip if this browser's save is unreadable. */
    }
  }
  return firstTrip();
}
export function advanceTrip(s: Journey, expected: Stage): Journey {
  if (s.stage !== expected || expected === 'delivered') return s;
  const stage = stages[stages.indexOf(expected) + 1];
  return stage === 'delivered'
    ? {
        ...s,
        stage,
        completed: s.completed + 1,
        earnings: s.earnings + tripReward(s),
      }
    : { ...s, stage };
}
// The returned box can serve a compatible export from the same destination.
export function connects(previous: Contract, next: Contract) {
  return previous.destination === next.origin && previous.cargo === next.cargo;
}
export function nextRoutes(s: Journey): Contract[] {
  if (s.stage !== 'delivered') return [];
  const prev = tripContract(s),
    level = regionLevel(s.completed);
  const pool = contracts.filter(
    (c) => c.id !== prev.id && regions.indexOf(c.region) <= level,
  );
  const rotated = [
    ...pool.slice(s.completed % pool.length),
    ...pool.slice(0, s.completed % pool.length),
  ];
  const recentRegion = rotated.find((c) => c.region === regions[level]);
  const first =
    rotated.find((c) => connects(prev, c)) ??
    rotated.find((c) => c.origin === prev.destination) ??
    rotated[0];
  const other =
    recentRegion?.id !== first.id && level > 0
      ? recentRegion
      : (rotated.find(
          (c) => c.id !== first.id && c.destination !== first.destination,
        ) ?? rotated.find((c) => c.id !== first.id));
  return other ? [first, other] : [first];
}
export function chooseTrip(s: Journey, id: string): Journey {
  const c = nextRoutes(s).find((option) => option.id === id);
  return c
    ? {
        ...s,
        contract: id,
        stage: 'pickup',
        linked: connects(tripContract(s), c),
      }
    : s;
}
