import type { Ctx } from './league';
import { ourParts, r1 } from './model';
import { simulate } from './analysis';
import { KEEP_MAX, LINES, POS, type Line, type Player, type Pos } from './types';

/* ---------- why this number ---------- */
export interface Step { label: string; v: number; kind: 'base' | 'add' | 'total' }
export function explain(c: Ctx, p: Player): { steps: Step[]; note: string } {
  if (p.c === 'TAS') return { steps: [{ label: '2027 projection', v: 0, kind: 'total' }], note: 'Tasmania play their first season in 2028, so 2027 is 0. Keeper value counts 2028–29.' };
  const S = c.S, ws = S.site / 100, x = ourParts(p), g = S.gut[p.id], st: Step[] = [];
  let note = '';
  if (x.form != null && x.w >= 1) st.push({ label: `2026 form (season ${p.av}, last 5 ${p.l5 ?? '–'}, last 3 ${p.l3 ?? '–'})`, v: x.form, kind: 'base' });
  else if (x.form != null) {
    st.push({ label: `2026 form, ${p.g} games (counts ${Math.round(x.w * 100)}%)`, v: x.w * x.form, kind: 'base' });
    st.push({ label: x.prior != null && (p.cg ?? 0) >= 10 ? 'Earlier seasons and site projection fill the gap' : 'League site projection fills the gap', v: (1 - x.w) * x.fb, kind: 'add' });
  } else st.push({ label: p.dp ? 'Draftee starting point (league site)' : x.prior != null && (p.cg ?? 0) >= 10 ? 'No 2026 games: earlier seasons and site projection' : 'No 2026 games: league site projection', v: x.fb, kind: 'base' });
  if (x.age) st.push({ label: `Age ${p.a}: ${x.age > 0 ? 'still improving' : 'past his peak'}`, v: x.age, kind: 'add' });
  if (x.cba) st.push({ label: `Centre bounces ${Math.round(p.cba!)}% → ${Math.round(p.cba6!)}% last 6`, v: x.cba, kind: 'add' });
  if (x.ki) st.push({ label: `Kick-ins ${p.ki} → ${p.ki6} last 6`, v: x.ki, kind: 'add' });
  if (x.tags) st.push({ label: 'Draft profile (' + (p.dt || []).filter(t => ['Early Impact', 'Senior Experience', 'Ball Magnet', 'Injury'].includes(t)).join(', ') + ')', v: x.tags, kind: 'add' });
  let ours = x.total;
  if (g?.temp && p.av && x.form != null) {
    const cut = -x.cba - x.w * (x.form - (0.5 * p.av + 0.5 * (p.l10 ?? p.av)));
    st.push({ label: `Your call: late spike won’t last (judged on season ${p.av} and last 10 ${p.l10 ?? p.av}, no bounce bonus)`, v: cut, kind: 'add' });
    ours += cut;
  }
  st.push({ label: 'Our projection', v: ours, kind: 'total' });
  const blend = ws * p.pj + (1 - ws) * ours - ours;
  if (Math.abs(blend) >= 0.05) st.push({ label: `Blend with league site (${p.pj}) at ${S.site}% trust`, v: blend, kind: 'add' });
  if (g?.adj) st.push({ label: 'Your call' + (g.note ? `: ${g.note}` : ''), v: g.adj, kind: 'add' });
  if (p.out) { note = 'You marked him out for 2027, so this year counts 0. 2028–29 still count for keeper value.'; st.push({ label: 'Out for 2027', v: -(ws * p.pj + (1 - ws) * ours + (g?.adj || 0)), kind: 'add' }); }
  st.push({ label: '2027 projection', v: p.proj, kind: 'total' });
  return { steps: st.map(s => ({ ...s, v: r1(s.v) })), note };
}

/* ---------- floor and ceiling ---------- */
export interface Range { lo: number; hi: number; label: 'Safe' | 'Steady' | 'Volatile' | 'Lottery'; why: string }
export function range(p: Player): Range {
  if (p.proj <= 0) return { lo: 0, hi: 0, label: 'Lottery', why: 'Projects 0 this year.' };
  const vals = [p.av, p.l5, p.l3, p.l10, p.h1, p.h2, p.a25].filter((v): v is number => v != null && v > 0);
  const m = vals.reduce((s, v) => s + v, 0) / (vals.length || 1);
  const sd = vals.length > 2 ? Math.sqrt(vals.reduce((s, v) => s + (v - m) ** 2, 0) / vals.length) : 0;
  const g = p.g ?? 0, rookie = !g && !(p.cg ?? 0);
  let down = Math.max(4, sd * 0.9 + (g < 10 ? 5 : 0) + (rookie ? 8 : 0) + (p.a >= 30 ? 3 : 0));
  let up = Math.max(4, sd * 0.9 + (g < 10 ? 4 : 0) + (rookie ? 10 : 0) + (p.a <= 22 ? 5 : p.a <= 24 ? 2 : 0) + (p.cbaUp || p.kiUp ? 3 : 0));
  down = Math.min(down, p.proj);
  const width = down + up;
  const label = rookie ? 'Lottery' : width <= 12 ? 'Safe' : width <= 20 ? 'Steady' : width <= 30 ? 'Volatile' : 'Lottery';
  const why = rookie ? 'No AFL games yet: wide range either way.' : [sd > 8 ? 'scores swung a lot across 2024–26' : sd < 4 && vals.length > 3 ? 'very consistent across 2024–26' : '', g < 10 ? `only ${g} games in 2026` : '', p.a <= 22 ? 'young, so more upside' : '', p.a >= 30 ? 'age adds downside' : '', p.cbaUp || p.kiUp ? 'role is growing' : ''].filter(Boolean).join(', ');
  return { lo: r1(p.proj - down), hi: r1(p.proj + up), label, why: why ? why[0].toUpperCase() + why.slice(1) + '.' : 'Typical range for his scoring history.' };
}

/* ---------- position percentiles ---------- */
export interface Pct { k: string; label: string; v: number; raw: string }
export function percentiles(c: Ctx, p: Player): { pos: Pos; rows: Pct[]; pool: number } {
  const pos = (p.pos.includes('FWD') ? 'FWD' : p.pos[0]) as Pos;
  const pool = c.P.filter(q => q.pos.includes(pos) && q.proj >= 45 && q.c !== 'TAS');
  const rank = (f: (q: Player) => number | null | undefined, v: number | null | undefined) => {
    if (v == null) return -1;
    const xs = pool.map(f).filter((x): x is number => x != null);
    return Math.round((xs.filter(x => x < v).length / (xs.length || 1)) * 100);
  };
  const dur = (q: Player) => (q.g == null ? null : (Math.min(q.g, 23) / 23) * 0.6 + ((q.tog ?? 70) / 100) * 0.4);
  const role = pos === 'DEF' ? (q: Player) => q.ki6 ?? q.ki ?? null : pos === 'FWD' ? (q: Player) => q.tog ?? null : (q: Player) => q.cba6 ?? q.cba ?? null;
  const roleName = pos === 'DEF' ? 'Kick-ins' : pos === 'FWD' ? 'Time on ground' : 'Centre bounces';
  const roleRaw = pos === 'DEF' ? `${p.ki6 ?? p.ki ?? '–'} a game` : pos === 'FWD' ? `${p.tog ?? '–'}%` : `${p.cba6 ?? p.cba ?? '–'}%`;
  const rows: Pct[] = [
    { k: 'proj', label: '2027 scoring', v: rank(q => q.proj, p.proj), raw: String(p.proj) },
    { k: 'form', label: 'Recent form', v: rank(q => q.l5 ?? q.av, p.l5 ?? p.av), raw: String(p.l5 ?? p.av ?? '–') },
    { k: 'dur', label: 'Durability', v: rank(dur, dur(p)), raw: p.g != null ? `${p.g} games, ${p.tog ?? '–'}% TOG` : '–' },
    { k: 'role', label: roleName, v: rank(role, role(p)), raw: roleRaw },
    { k: 'kv', label: 'Keeper value', v: rank(q => q.kv, p.kv), raw: String(p.kv) },
    { k: 'age', label: 'Youth', v: rank(q => -q.a, -p.a), raw: `${p.a} years` }
  ];
  return { pos, rows, pool: pool.length };
}

/* ---------- when he'll go ---------- */
export function predictedPick(c: Ctx, p: Player): { k: number; t: string } | null {
  const o = simulate(c).out.find(x => x.p?.id === p.id);
  return o ? { k: o.k, t: o.t } : null;
}
/** Players the mock has taken by other teams before my next pick. */
export function goneBeforeMine(c: Ctx): { next: number | null; gone: Set<string> } {
  const { out } = simulate(c), gone = new Set<string>();
  const first = out.find(o => o.t === c.S.me);
  if (!first) return { next: null, gone };
  for (const o of out) { if (o.k >= first.k) break; if (o.p) gone.add(o.p.id); }
  return { next: first.k, gone };
}

/* ---------- rank among players still available ---------- */
const arCache = new WeakMap<Ctx, Record<string, number>>();
export function availRank(c: Ctx, p: Player): number | null {
  let m = arCache.get(c);
  if (!m) { m = {}; [...c.avail()].sort((a, b) => a.score - b.score).forEach((q, i) => (m![q.id] = i + 1)); arCache.set(c, m); }
  return m[p.id] ?? null;
}

/* ---------- tiers ---------- */
export interface Tier { n: number; top: number; bottom: number; players: Player[] }
export function tiers(c: Ctx, pos: Pos, max = 36): Tier[] {
  const list = c.avail().filter(p => p.pos.includes(pos) && p.proj > 0).sort((a, b) => b.proj - a.proj).slice(0, max);
  const out: Tier[] = [];
  for (const p of list) {
    const t = out[out.length - 1];
    if (!t || t.players[t.players.length - 1].proj - p.proj >= 1.5 || t.top - p.proj > 4) out.push({ n: out.length + 1, top: p.proj, bottom: p.proj, players: [p] });
    else { t.players.push(p); t.bottom = p.proj; }
  }
  return out;
}

/* ---------- my picks with alternatives ---------- */
export interface MyPick { k: number; p?: Player; alts: Player[] }
export function myPickPlan(c: Ctx): MyPick[] {
  const { out } = simulate(c), taken = new Set<string>(), res: MyPick[] = [];
  const pool = [...c.avail()].sort((a, b) => a.score - b.score);
  for (const o of out) {
    if (o.t === c.S.me) res.push({ k: o.k, p: o.p, alts: pool.filter(p => !taken.has(p.id) && p.id !== o.p?.id).slice(0, 3) });
    if (o.p) taken.add(o.p.id);
  }
  return res;
}

/* ---------- team windows ---------- */
export interface Window { t: string; y: number[]; age: number; age22: number; u23: number; o29: number; line: Record<Line, number> }
const winCache = new WeakMap<Ctx, Window[]>();
export function windows(c: Ctx): Window[] {
  const hit = winCache.get(c);
  if (hit) return hit;
  const { st } = simulate(c);
  const res = c.TEAMS.map(t => {
    const list = c.roster(t).concat(st[t]?.got || []);
    const y = [0, 1, 2].map(i => c.lineup(list.map(p => ({ ...p, proj: p.y[i] }))).total);
    const lu = c.lineup(list), on = LINES.flatMap(x => lu.on[x]);
    const line = {} as Record<Line, number>;
    LINES.forEach(x => (line[x] = lu.on[x].reduce((s, p) => s + p.proj, 0)));
    const act = list.filter(p => c.active(p));
    return { t, y: y.map(r1), age: r1(c.age(act)), age22: r1(c.age(on)), u23: act.filter(p => p.a <= 23).length, o29: act.filter(p => p.a >= 29).length, line };
  });
  winCache.set(c, res);
  return res;
}
export const POS4 = POS;

/* ---------- keeper line: only your best 17 carry over ---------- */
export interface KeeperLine { list: Player[]; cut: Player | null; rank: (p: Player) => number; makes: (p: Player) => boolean }
const klCache = new WeakMap<Ctx, Map<string, KeeperLine>>();
/** A team's likely keepers next year: its primary list (after the predicted draft) by keeper value. */
export function keeperLine(c: Ctx, team: string): KeeperLine {
  let m = klCache.get(c);
  if (!m) { m = new Map(); klCache.set(c, m); }
  const hit = m.get(team);
  if (hit) return hit;
  const pre = c.S.order.length > c.S.draft.length;
  const got = pre ? simulate(c).st[team]?.got || [] : [];
  const list = c.roster(team).filter(p => c.active(p)).concat(got.filter(p => c.active(p))).sort((a, b) => b.kv - a.kv);
  const cut = list[KEEP_MAX - 1] ?? null;
  const rank = (p: Player) => { const i = list.findIndex(q => q.id === p.id); return i >= 0 ? i + 1 : list.filter(q => q.kv > p.kv).length + 1; };
  const res: KeeperLine = { list, cut, rank, makes: p => rank(p) <= KEEP_MAX };
  m.set(team, res);
  return res;
}

/* ---------- take now or wait ---------- */
export interface WaitAdvice { now: boolean; pick: number; next: number; text: string; short: string }
/** Should Mark take this player at his next pick, or can he wait until the one after? From the mock draft. */
export function waitAdvice(c: Ctx, p: Player): WaitAdvice | null {
  if (!c.S.me || c.owner(p)) return null;
  const { out } = simulate(c);
  const mine = out.filter(o => o.t === c.S.me);
  if (mine.length < 2) return null;
  const cur = mine[0].k, nxt = mine[1].k;
  const hit = out.find(o => o.p?.id === p.id);
  const goneAt = hit && hit.t !== c.S.me ? hit.k : null;
  const pick = cur + 1, next = nxt + 1;
  if (goneAt != null && goneAt < cur) return { now: true, pick, next, short: `Likely gone before #${pick}`, text: `The mock has him gone at #${goneAt + 1}, before your #${pick}. Only yours if he slips.` };
  if (goneAt != null && goneAt < nxt) return { now: true, pick, next, short: `Take at #${pick}`, text: `Take him at #${pick}: the mock has him gone at #${goneAt + 1}, before your next pick (#${next}).` };
  return { now: false, pick, next, short: `Can wait to #${next}`, text: `He should still be there at #${next}, so you can use #${pick} on someone who won't last.` };
}
