import type { Ctx } from './league';
import { range } from './insight';
import { r1 } from './model';
import { LINES, type Loop, type Player, type Pos } from './types';

/** Kick-off windows for entering a round by hand. */
export const GAME_SLOTS = ['Thu night', 'Fri night', 'Sat early', 'Sat afternoon', 'Sat twilight', 'Sat night', 'Sun early', 'Sun afternoon', 'Sun twilight', 'Mon'];
export const BYE = -1;
const GAP = 165 * 60 * 1000;
export const CLUBS = ['ADE', 'BL', 'CAR', 'COL', 'ESS', 'FRE', 'GEE', 'GC', 'GWS', 'HAW', 'MEL', 'NM', 'PA', 'RIC', 'STK', 'SYD', 'WCE', 'WB'];

export interface Kick { k: number | null; label: string }
const SLOT_TIME: [number, string][] = [[0, '19:30'], [1, '19:30'], [2, '12:00'], [2, '14:00'], [2, '16:30'], [2, '19:30'], [3, '12:00'], [3, '14:00'], [3, '16:30'], [4, '15:20']];
/** A hand-picked kick-off window as a time in the round's week (Thursday-based), so it sorts with fixture times. */
function slotTime(c: Ctx, round: number, i: number) {
  const first = (c.fixture[round] || []).map(g => g[2]).filter(Boolean).sort()[0];
  const d = first ? new Date(first) : new Date(Date.UTC(2027, 0, 7 + round * 7));
  const thu = new Date(d); thu.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const [off, hm] = SLOT_TIME[i], [h, m] = hm.split(':').map(Number);
  return Date.UTC(thu.getUTCFullYear(), thu.getUTCMonth(), thu.getUTCDate() + off, h - 10, m);
}
/** When each club plays in a round: your own times win, then the loaded fixture. */
export function roundTimes(c: Ctx, round: number): Record<string, Kick> {
  const out: Record<string, Kick> = {}, man = c.S.fix[round] || {}, games = c.fixture[round] || [];
  for (const cl of CLUBS) out[cl] = games.length ? { k: BYE, label: 'Bye' } : { k: null, label: 'Not set' };
  for (const [h, a, iso, lab] of games) {
    const k: Kick = iso ? { k: Date.parse(iso), label: lab || new Date(iso).toLocaleDateString('en-AU', { weekday: 'short' }) } : { k: null, label: 'Time TBC' };
    out[h] = k; out[a] = k;
  }
  for (const cl of CLUBS) {
    const v = man[cl];
    if (v == null) continue;
    out[cl] = v === BYE ? { k: BYE, label: 'Bye' } : { k: slotTime(c, round, v), label: GAME_SLOTS[v] };
  }
  return out;
}

export const hasTimes = (c: Ctx, round: number) => Object.values(roundTimes(c, round)).some(x => x.k != null && x.k !== BYE);

export function plays(c: Ctx, round: number, p: Player, times = roundTimes(c, round)) {
  if (p.c === 'TAS' || p.out) return false;
  if ((c.S.dnp[round] || []).includes(p.id)) return false;
  return times[p.c]?.k !== BYE;
}

/* Normal-curve helpers for "how often does he beat this score". */
const phi = (z: number) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
const Phi = (z: number) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
/** Spread of a player's weekly scores, from his likely range: volatile players get a wider spread. */
export const spread = (p: Player) => { const r = range(p); return Math.max(10, (r.hi - r.lo) / 1.6 + 8); };
/** Points gained on average by keeping the early score when it beats the threshold, else using the late player. */
export const loopGain = (mu: number, sd: number, t: number) => { const d = (mu - t) / sd; return (mu - t) * Phi(d) + sd * phi(d); };
export const beatChance = (mu: number, sd: number, t: number) => 1 - Phi((t - mu) / sd);

export interface RoundPlan { sel: Record<string, string>; loops: Loop[]; total: number; expected: number; out: Player[]; unknown: boolean }

/** Best 22 of the players who play this round, then the emergency loopholes worth running. */
export function roundPlan(c: Ctx, round: number): RoundPlan {
  const times = roundTimes(c, round), k = (p: Player) => times[p.c]?.k ?? null;
  const list = c.roster(c.S.me).filter(c.active);
  const avail = list.filter(p => plays(c, round, p, times)), out = list.filter(p => !plays(c, round, p, times));
  const lu = c.lineup(avail), sel: Record<string, string> = {};
  LINES.forEach(x => lu.on[x].forEach((p, i) => (sel[x + i] = p.id)));
  const used = new Set(Object.values(sel)), loops: Loop[] = [];
  const unknown = !hasTimes(c, round);

  if (!unknown) {
    // Every (emergency, starter) pair where the emergency plays first; best gains first.
    const cands: Loop[] = [];
    for (const x of ['DEF', 'MID', 'RUC', 'FWD'] as Pos[]) {
      const starters = lu.on[x];
      for (const e of avail.filter(p => !used.has(p.id) && p.pos.includes(x))) {
        const ke = k(e);
        if (ke == null) continue;
        for (const l of starters) {
          const kl = k(l);
          // His game must be over before the later player's game starts (about 2h45m).
          if (kl == null || kl - ke < GAP) continue;
          const g = loopGain(e.proj, spread(e), l.proj);
          if (g >= 1.5) cands.push({ slot: x + starters.indexOf(l), pos: x, e: e.id, l: l.id, t: r1(l.proj), gain: r1(g), round });
        }
      }
    }
    cands.sort((a, b) => b.gain - a.gain);
    const usedE = new Set<string>(), usedPos = new Set<Pos>(), usedL = new Set<string>();
    for (const cd of cands) {
      if (usedE.has(cd.e) || usedPos.has(cd.pos) || usedL.has(cd.l)) continue;
      loops.push(cd); usedE.add(cd.e); usedPos.add(cd.pos); usedL.add(cd.l);
    }
    for (const lp of loops) { delete sel[lp.slot]; sel['E-' + lp.pos] = lp.e; used.add(lp.e); }
  }
  // Remaining emergency spots: best who play, for injury cover.
  (['RUC', 'FWD', 'DEF', 'MID'] as Pos[]).forEach(x => {
    if (sel['E-' + x]) return;
    const p = avail.filter(p => !used.has(p.id) && !loops.some(l => l.l === p.id) && p.pos.includes(x)).sort((a, b) => b.proj - a.proj)[0];
    if (p) { sel['E-' + x] = p.id; used.add(p.id); }
  });
  const expected = r1(lu.total + loops.reduce((s, l) => s + l.gain, 0));
  return { sel, loops, total: lu.total, expected, out, unknown };
}
