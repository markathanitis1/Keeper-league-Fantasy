import { makeLineup, model, toPlayers } from './model';
import { applyImports } from './imports';
import { LIST, type Imports, type LeagueFile, type Lineup, type Player, type State } from './types';

export interface Ctx {
  S: State;
  P: Player[];
  byId: Record<string, Player>;
  TEAMS: string[];
  coach: Record<string, string>;
  importStat: ReturnType<typeof applyImports>['stat'];
  owner: (p: Player) => string;
  active: (p: Player) => boolean;
  roster: (t: string) => Player[];
  prim: (t: string) => Player[];
  rookie: (t: string) => Player | undefined;
  spots: (t: string) => number;
  picksLeft: (t: string) => number;
  myPicks: () => number[];
  avail: () => Player[];
  lineup: (list: Player[]) => Lineup;
  teamLineup: (t: string) => Lineup;
  tn: (t: string) => string;
  clockTeam: (override?: string) => string;
  nextMine: () => number | null;
  age: (list: Player[]) => number;
  fixture: NonNullable<LeagueFile['fixture']>;
}

export function buildCtx(S: State, league: LeagueFile, imp: Imports): Ctx {
  const { list, stat } = applyImports(league.players, imp);
  const P = toPlayers(list);
  model(P, S);
  const byId: Record<string, Player> = {};
  P.forEach(p => (byId[p.id] = p));
  const owner = (p: Player) => (p.id in S.own ? S.own[p.id] : p.o || '');
  const TEAMS = [...new Set(P.map(owner).filter(Boolean))].sort();
  const active = (p: Player) => !p.rk || !!S.promo[p.id];
  const rosterCache = new Map<string, Player[]>();
  const roster = (t: string) => { let r = rosterCache.get(t); if (!r) { r = P.filter(p => owner(p) === t); rosterCache.set(t, r); } return r; };
  const prim = (t: string) => roster(t).filter(active);
  const rookie = (t: string) => roster(t).find(p => !active(p));
  const spots = (t: string) => Math.max(0, LIST - prim(t).length) + (rookie(t) ? 0 : 1);
  const picksLeft = (t: string) => S.order.slice(S.draft.length).filter(x => x === t).length;
  const myPicks = () => S.order.map((t, i) => [t, i] as const).filter(([t, i]) => t === S.me && i >= S.draft.length).map(([, i]) => i + 1);
  let availCache: Player[] | null = null;
  const avail = () => (availCache ||= P.filter(p => !owner(p)));
  const lineup = (l: Player[]) => makeLineup(l, active);
  const luCache = new Map<string, Lineup>();
  const teamLineup = (t: string) => { let l = luCache.get(t); if (!l) { l = lineup(roster(t)); luCache.set(t, l); } return l; };
  const coach = league.coach || {};
  const tn = (t: string) => (coach[t] ? `${t} (${coach[t]})` : t);
  const singleRound = () => new Set(S.order).size === S.order.length;
  const teamAt = (k: number) => {
    const o = S.order;
    if (singleRound()) { const r = Math.floor(k / o.length), i = k % o.length; return o[S.snake && r % 2 ? o.length - 1 - i : i]; }
    return o[k];
  };
  const clockTeam = (override?: string) => {
    if (!S.order.length) return override || S.me || TEAMS[0];
    return teamAt(S.draft.length) || override || S.me;
  };
  const nextMine = () => {
    const n = S.draft.length;
    if (!S.order.length || !S.me) return null;
    for (let k = n; k < n + 400; k++) { const t = teamAt(k); if (!t) return null; if (t === S.me) return k - n; }
    return null;
  };
  const age = (l: Player[]) => l.reduce((s, p) => s + p.a, 0) / (l.length || 1);
  return { fixture: league.fixture || {}, S, P, byId, TEAMS, coach, importStat: stat, owner, active, roster, prim, rookie, spots, picksLeft, myPicks, avail, lineup, teamLineup, tn, clockTeam, nextMine, age };
}
