import raw from './network.json' with { type: 'json' };
import balance from './balance.json' with { type: 'json' };
export const rates = balance;
export const regions = ['VN', 'CN', 'EU', 'US'] as const;
export type Region = (typeof regions)[number];
export type Mode = 'Truck' | 'Rail' | 'Vessel' | 'Barge';
export type Kind =
  | 'Depot'
  | 'Warehouse'
  | 'RailStation'
  | 'Seaport'
  | 'BorderGate';
export interface MapNode {
  id: string;
  name: string;
  kind: Kind;
  region: Region;
  x: number;
  y: number;
  short: string;
}
export interface Edge {
  origin: string;
  target: string;
  mode: Mode;
  minutes: number;
  rate: number;
  cost: number;
}
export interface Contract {
  id: string;
  region: Region;
  origin: string;
  destination: string;
  freight: number;
  cargo: string;
  routes: string[][];
}
export const nodes = raw.nodes as MapNode[],
  edges = raw.edges as Edge[],
  contracts = raw.contracts as Contract[];
export const places = Object.fromEntries(nodes.map((n) => [n.id, n])) as Record<
  string,
  MapNode
>;
const links = new Map(edges.map((e) => [e.origin + '/' + e.target, e]));
export function edge(a: string, b: string) {
  const e = links.get(a + '/' + b);
  if (!e) throw Error('Missing corridor ' + a + '/' + b);
  return e;
}
export function depots(warehouse: string) {
  return edges
    .filter((e) => e.origin === warehouse && places[e.target].kind === 'Depot')
    .map((e) => places[e.target]);
}
export function routeEdges(path: string[]) {
  return path.slice(1).map((id, i) => edge(path[i], id));
}
export function shortest(from: string, to: string) {
  const queue = [{ path: [from], time: 0 }],
    seen = new Set<string>();
  while (queue.length) {
    queue.sort((a, b) => a.time - b.time);
    const { path, time } = queue.shift()!,
      id = path.at(-1)!;
    if (id === to) return path;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const e of edges)
      if (e.origin === id && !seen.has(e.target))
        queue.push({ path: [...path, e.target], time: time + e.minutes });
  }
  throw Error('No recovery route');
}
