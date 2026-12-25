import { LINES, POS, START, type Line, type Lineup, type Player, type RawPlayer, type State } from './types';

export const r1 = (n: number) => Math.round(n * 10) / 10;
export const sgn = (n: number) => (n > 0 ? '+' : '') + r1(n);

/** Points a player is expected to gain (or lose) in a year at this age. */
export const grow = (a: number) =>
  a <= 19 ? 7 : a <= 20 ? 6 : a <= 21 ? 5 : a <= 22 ? 4 : a <= 23 ? 3 : a <= 24 ? 1.5 : a <= 27 ? 0 : a <= 29 ? -1 : a <= 30 ? -2.5 : a <= 31 ? -3.5 : a <= 32 ? -5 : -7;

const DISC: Record<State['mode'], number[]> = {
  contend: [1, 0.4, 0.2],
  lean: [1, 0.55, 0.35],
  balanced: [1, 0.7, 0.5],
  rebuild: [0.6, 0.9, 0.9]
};

export function toPlayers(raw: RawPlayer[]): Player[] {
  return raw.map(x => ({
    ...x,
    id: x.id ?? x.n + '|' + x.c,
    name: x.n,
    pos: String(x.p).split('/') as Player['pos'],
    my: 0, proj: 0, y: [0, 0, 0], kv: 0, rv: 0, kr: null, score: 0, dr: 0, risk: 0, riskWhy: [], brk: 0, brkWhy: [],
    early: 0, out: false, rl: false, cbaUp: false, kiUp: false, sleeper: false, hype: false
  }));
}

export interface Parts { form: number | null; w: number; fb: number; prior: number | null; age: number; cba: number; ki: number; tags: number; total: number }
/** The pieces of our own projection, before the league-site blend and gut calls. */
export function ourParts(p: Player): Parts {
  if (p.c === 'TAS') return { form: null, w: 0, fb: 0, prior: null, age: 0, cba: 0, ki: 0, tags: 0, total: 0 };
  const g = p.g || 0;
  const form = g > 0 ? 0.5 * (p.av ?? p.pj) + 0.3 * (p.l5 ?? p.av ?? p.pj) + 0.2 * (p.l3 ?? p.av ?? p.pj) : null;
  const w = Math.min(g, 14) / 14;
  const prior = p.a25 != null ? (p.a24 != null ? 0.75 * p.a25 + 0.25 * p.a24 : p.a25) : null;
  const fb = prior != null && (p.cg ?? 0) >= 10 ? 0.6 * p.pj + 0.4 * prior : p.pj;
  const age = grow(p.a) * 0.6;
  const cba = !p.old && p.cba6 != null && p.cba != null && p.pos.includes('MID') ? Math.max(-4, Math.min(5, (p.cba6 - p.cba) * 0.12)) : 0;
  const ki = !p.old && p.ki6 != null && p.ki != null && p.pos.includes('DEF') ? Math.max(-3, Math.min(4, (p.ki6 - p.ki) * 1.5)) : 0;
  let tags = 0;
  if (p.dt && !(g > 0)) {
    const t = p.dt;
    tags = (t.includes('Early Impact') ? 3 : 0) + (t.includes('Senior Experience') ? 1.5 : 0) + (t.includes('Ball Magnet') ? 1.5 : 0) - (t.includes('Injury') ? 3 : 0);
  }
  const total = Math.max(0, w * (form ?? 0) + (1 - w) * fb + age + cba + ki + tags);
  return { form, w, fb, prior, age, cba, ki, tags, total };
}

/** How up-and-down a player is, 0 (steady, secure role) to 1. Built from 2026 games, the swing from 2025,
 *  a late-season drop in form and a fall in centre bounces. */
export function steadiness(p: Player): { risk: number; why: string[] } {
  const why: string[] = []; let r = 0;
  const g = p.g ?? 0, cg = p.cg ?? 0;
  // Rookies (under 20 career games) carry risk unless their scoring is already strong.
  if (cg < 20) { r += p.proj >= 78 ? 0.1 : p.proj >= 70 ? 0.25 : 0.45; why.push(!cg ? 'draftee: no AFL games yet' : `only ${cg} career games`); }
  else if (g < 15) { r += ((15 - g) / 15) * 0.4; why.push(`only ${g} games in 2026`); }
  // A drop from 2025 counts in full; a rise counts half (could be a new role that sticks).
  if (p.av && p.a25) { const d = p.av - p.a25; if (Math.abs(d) >= 6) why.push(`averaged ${p.a25} in 2025, ${p.av} in 2026`); r += Math.min(0.35, Math.abs(d) / 50) * (d > 0 ? 0.5 : 1); }
  if (p.av && p.l5 && p.av - p.l5 >= 5) { r += Math.min(0.2, (p.av - p.l5) / 40); why.push(`last 5 games ${p.l5}, below his ${p.av} average`); }
  if (p.cba != null && p.cba6 != null && p.cba - p.cba6 >= 5) { r += Math.min(0.25, (p.cba - p.cba6) / 30); why.push(`centre bounces down from ${p.cba}% to ${p.cba6}% late in the year`); }
  if (p.tog != null && p.tog < 72 && cg) { r += 0.1; why.push(`low time on ground (${p.tog}%)`); }
  return { risk: Math.round(Math.min(1, r) * 100) / 100, why };
}

/** Breakout signs for players in their first four seasons: scoring rising on 2025, a stronger second half,
 *  hot recent form, a growing role (centre bounces or kick-ins), and a site projection above his average. */
export function breakout(p: Player): { score: number; why: string[] } {
  const s = p.s ?? 0, cg = p.cg ?? 0;
  if (!(s >= 1 && s <= 4) || cg < 15 || p.a > 25 || !p.av) return { score: 0, why: [] };
  const why: string[] = []; let k = 0;
  if (p.a25 && p.av - p.a25 >= 5) { k += Math.min(30, (p.av - p.a25) * 1.5); why.push(`up from ${p.a25} in 2025 to ${p.av}`); }
  if (p.h1 && p.h2 && p.h2 - p.h1 >= 4) { k += Math.min(20, (p.h2 - p.h1) * 1.5); why.push(`second half ${p.h2} vs first half ${p.h1}`); }
  const hot = Math.max(p.l5 ?? 0, p.l10 ?? 0);
  if (hot - p.av >= 4) { k += Math.min(15, (hot - p.av) * 1.5); why.push(`recent form ${hot}, above his ${p.av} average`); }
  if (p.cbaUp || (p.cba != null && p.cba6 != null && p.cba6 - p.cba >= 8)) { k += 20; why.push(`centre bounces up to ${p.cba6}%`); }
  if (p.kiUp) { k += 15; why.push(`kick-ins up to ${p.ki6} a game`); }
  if (p.pj - p.av >= 4) { k += 10; why.push(`league site projects ${p.pj}`); }
  if ((p.g ?? 0) >= 15) k += 5;
  return { score: Math.round(Math.min(100, k)), why };
}

/** Worth flagging: clear breakout signs and already scoring enough to matter. */
export const isBreakout = (p: Player) => p.brk >= 30 && p.proj >= 55;

/** Projections, keeper value and draft score for every player. Mutates the players. */
export function model(P: Player[], S: State) {
  const ws = S.site / 100, disc = DISC[S.mode];
  for (const p of P) {
    const gut = S.gut[p.id], parts = ourParts(p);
    // "Spike won't last": drop the centre-bounce bonus and judge form on season and last-10 average, not the hot last 5/3.
    const my = gut?.temp && p.av && parts.form != null ? parts.total - parts.cba - parts.w * (parts.form - (0.5 * p.av + 0.5 * (p.l10 ?? p.av))) : parts.total;
    const gA = gut?.adj || 0, out = !!gut?.out;
    p.my = r1(Math.max(0, my + gA));
    p.proj = p.c === 'TAS' ? 0 : r1(Math.max(0, ws * p.pj + (1 - ws) * my + gA));
    p.early = gut?.early || 0;
    // Injured for 2027: zero this year, but 2028-29 still count at his normal level.
    const base = out ? r1(Math.max(0, (1 - ws) * my + ws * Math.max(p.pj, my) + gA)) : p.proj;
    p.y = [out ? 0 : p.proj, base + grow(p.a + 1), base + grow(p.a + 1) + grow(p.a + 2)];
    p.out = out;
    if (out) { p.proj = 0; p.my = 0; }
    p.rl = (p.s ?? 9) <= 2 && (p.cg ?? 99) <= 25;
    p.cbaUp = !gut?.temp && p.cba6 != null && p.cba != null && p.cba6 - p.cba >= 10 && p.cba6 >= 35;
    p.kiUp = p.ki6 != null && p.ki != null && p.ki6 - p.ki >= 1.5 && p.ki6 >= 3;
  }
  const repl: Record<string, number> = {};
  for (const x of POS) {
    const l = P.filter(p => p.pos.includes(x)).map(p => p.proj).sort((a, b) => b - a);
    repl[x] = l[Math.min(12 * START[x], l.length) - 1] ?? 0;
  }
  for (const p of P) {
    const v = p.y.map(y => Math.max(-15, Math.max(...p.pos.map(x => y - repl[x]))));
    p.kv = r1(v.reduce((s, x, i) => s + x * disc[i], 0));
  }
  [...P].sort((a, b) => b.kv - a.kv).forEach((p, i) => (p.rv = i + 1));
  for (const p of P) {
    p.kr = p.kb == null ? null : S.mode === 'contend' ? p.kc! : S.mode === 'rebuild' ? p.kx! : S.mode === 'lean' ? Math.round((p.kb + p.kc!) / 2) : p.kb;
    const re = p.er ?? 450, rc = p.cr ?? 800, rk = p.kr, wk = rk == null ? 0 : S.wk || 0;
    // Players the personal list doesn't rank keep their score from the other three sources.
    p.score = Math.exp((S.wv * Math.log(p.rv) + S.we * Math.log(re) + S.wc * Math.log(rc) + (wk ? wk * Math.log(rk!) : 0)) / ((S.wv + S.we + S.wc + wk) || 1));
    if (p.pos.includes('FWD')) p.score *= 0.9;
    if (p.pos.length > 1) p.score *= 0.93;
    const st = steadiness(p); p.risk = st.risk; p.riskWhy = st.why;
    const bk = breakout(p); p.brk = S.gut[p.id]?.temp ? 0 : bk.score; p.brkWhy = bk.why;
    if (S.gut[p.id]?.temp) { p.risk = Math.min(1, p.risk + 0.3); p.riskWhy = ['your call: his late role or form spike won’t last', ...p.riskWhy]; }
    // Stability preference: up-and-down players slide down the board (up to +60% on score at 100%).
    p.score *= 1 + ((S.stab ?? 0) / 100) * 0.6 * p.risk;
    const cons = rk == null ? Math.sqrt(re * rc) : Math.cbrt(re * rc * rk);
    p.sleeper = p.rv < 220 && cons / p.rv > 1.8;
    p.hype = cons < 160 && p.rv / cons > 1.8;
  }
  [...P].sort((a, b) => a.score - b.score).forEach((p, i) => (p.dr = i + 1));
}

/** Tie-breaks so dual-position players fill FWD first, then DEF, RUC, MID; UTL last. */
const EPS: Record<Line, number> = { FWD: -0.003, DEF: -0.002, RUC: -0.001, MID: 0, UTL: 0.004 };

/** Best legal 22: min-cost flow from players to line slots. */
export function solve(list: Player[]): Record<Line, Player[]> {
  const T = LINES, n = list.length, N = n + T.length + 2, src = n + T.length, snk = src + 1;
  type E = { v: number; c: number; w: number; r: number };
  const G: E[][] = Array.from({ length: N }, () => []);
  const add = (u: number, v: number, c: number, w: number) => {
    G[u].push({ v, c, w, r: G[v].length });
    G[v].push({ v: u, c: 0, w: -w, r: G[u].length - 1 });
  };
  list.forEach((p, i) => {
    add(src, i, 1, -p.proj);
    T.forEach((x, j) => { if (x === 'UTL' || p.pos.includes(x as never)) add(i, n + j, 1, EPS[x]); });
  });
  T.forEach((x, j) => add(n + j, snk, START[x], 0));
  for (let it = 0; it < 40; it++) {
    const d = Array(N).fill(Infinity), pv: ([number, number] | null)[] = Array(N).fill(null);
    d[src] = 0;
    for (let k = 0; k < N; k++) {
      let ch = false;
      for (let u = 0; u < N; u++) {
        if (d[u] === Infinity) continue;
        const gu = G[u];
        for (let ei = 0; ei < gu.length; ei++) {
          const e = gu[ei];
          if (e.c > 0 && d[u] + e.w < d[e.v] - 1e-9) { d[e.v] = d[u] + e.w; pv[e.v] = [u, ei]; ch = true; }
        }
      }
      if (!ch) break;
    }
    if (d[snk] >= -1e-9) break;
    let v = snk;
    while (v !== src) { const [u, ei] = pv[v]!; const e = G[u][ei]; e.c--; G[v][e.r].c++; v = u; }
  }
  const on: Record<Line, Player[]> = { DEF: [], MID: [], RUC: [], FWD: [], UTL: [] };
  list.forEach((p, i) => {
    const e = G[i].find(e => e.v >= n && e.v < n + T.length && e.c === 0);
    if (e) on[T[e.v - n]].push(p);
  });
  LINES.forEach(x => on[x].sort((a, b) => b.proj - a.proj));
  return on;
}

export function makeLineup(list: Player[], active: (p: Player) => boolean): Lineup {
  const act = list.filter(active);
  const on = solve(act), ids = new Set(LINES.flatMap(x => on[x]).map(p => p.id));
  const bench = act.filter(p => !ids.has(p.id)).sort((a, b) => b.proj - a.proj);
  const open = {} as Record<Line, number>;
  LINES.forEach(x => (open[x] = START[x] - on[x].length));
  return { on, bench, open, total: r1(LINES.reduce((s, x) => s + on[x].reduce((t, p) => t + p.proj, 0), 0)) };
}
