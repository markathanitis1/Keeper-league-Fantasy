import type { Ctx } from './league';
import { r1 } from './model';
import { LINES, POS, START, type Line, type Player, type Pos } from './types';

const PREF: Pos[] = ['FWD', 'DEF', 'RUC', 'MID'];
const winMode = (c: Ctx) => c.S.mode === 'contend' || c.S.mode === 'lean';

/* ---------------- draft recommendations ---------------- */
export interface Rec { p: Player; fills: Pos | null; gone: boolean | null }
export function recommend(c: Ctx, forTeam: string, n = 4): { recs: Rec[]; avgAge: number; note: string } {
  const lu = c.teamLineup(forTeam), open = lu.open, away = forTeam === c.S.me ? c.nextMine() : null;
  const need = (p: Player) => (p.pos.some(x => open[x] > 0) ? 0.8 : open.UTL > 0 ? 1 : 1.2);
  const r0 = c.roster(forTeam), avgAge = c.age(r0), win = winMode(c);
  const ageFit = (p: Player) => avgAge < 24.8 && win ? (p.a >= 24 && p.a <= 30 && p.proj >= 78 ? 0.85 : p.a <= 21 ? 1.1 : 1) : avgAge > 26.8 ? (p.a <= 24 ? 0.85 : p.a >= 30 ? 1.15 : 1) : 1;
  const pool = c.avail().filter(p => p.c !== 'TAS' || c.S.mode === 'rebuild');
  const list = pool.map(p => ({ p, s: p.score * need(p) * ageFit(p) })).sort((a, b) => a.s - b.s).slice(0, n);
  const recs = list.map(({ p }) => {
    const ahead = away ? pool.filter(x => x.score < p.score).length : 0;
    return { p, fills: (p.pos.find(x => open[x] > 0) as Pos) || null, gone: away ? ahead < away : null };
  });
  const note = avgAge < 24.8 && win ? 'Young list: proven 24–30-year-olds who score now get a boost.' : avgAge > 26.8 ? 'Older list: younger players get a boost.' : 'Ranked by the blended draft rank, nudged toward open lineup spots.';
  return { recs, avgAge, note };
}

/* ---------------- mock draft ---------------- */
export interface SimPick { k: number; t: string; p?: Player }
export interface SimTeam { open: Record<Line, number>; left: number; age: number; style: 'win' | 'build' | 'bal'; got: Player[] }
export interface Sim { out: SimPick[]; st: Record<string, SimTeam> }

const simCache = new WeakMap<Ctx, Sim>();
export function simulate(c: Ctx): Sim {
  const hit = simCache.get(c);
  if (hit) return hit;
  const S = c.S, n0 = S.draft.length, taken = new Set<string>();
  const pool = c.avail().filter(p => p.c !== 'TAS').sort((a, b) => a.score - b.score);
  const st: Record<string, SimTeam> = {};
  for (const t of c.TEAMS) {
    const r = c.roster(t), lu = c.teamLineup(t), age = c.age(r);
    const style: SimTeam['style'] = t === S.me ? (winMode(c) && age < 24.8 ? 'win' : S.mode === 'rebuild' ? 'build' : 'bal') : age >= 26 ? 'win' : age < 24.5 ? 'build' : 'bal';
    st[t] = { open: { ...lu.open }, left: c.spots(t), age, style, got: [] };
  }
  const out: SimPick[] = [];
  for (let k = n0; k < S.order.length; k++) {
    const t = S.order[k], T = st[t];
    if (!T) continue;
    if (T.left <= 0) { out.push({ k, t }); continue; }
    let best: Player | null = null, bs = Infinity, seen = 0;
    for (const p of pool) {
      if (taken.has(p.id)) continue;
      if (++seen > 45) break;
      let f = p.pos.some(x => T.open[x] > 0) ? 0.8 : T.open.UTL > 0 ? 1 : 1.2;
      if (p.early) f *= p.early === 2 ? 0.4 : 0.68;
      if (T.style === 'win' && p.a >= 24 && p.a <= 30 && p.proj >= 78) f *= 0.85;
      if (T.style === 'build' && p.a <= 21) f *= 0.85;
      const sc = p.score * f;
      if (sc < bs) { bs = sc; best = p; }
    }
    if (!best) { out.push({ k, t }); continue; }
    taken.add(best.id); T.left--; T.got.push(best);
    const x: Line | null = PREF.find(x => best!.pos.includes(x) && T.open[x] > 0) || (T.open.UTL > 0 ? 'UTL' : null);
    if (x) T.open[x]--;
    out.push({ k, t, p: best });
  }
  const sim = { out, st };
  simCache.set(c, sim);
  return sim;
}

/** Keeper value (and typical projection) of the player expected at each remaining pick. */
const pvCache = new WeakMap<Ctx, { v: number[]; w: number[] }>();
export function pickValue(c: Ctx) {
  const hit = pvCache.get(c);
  if (hit) return hit;
  const fa = c.avail().filter(p => p.c !== 'TAS').sort((a, b) => a.score - b.score);
  const kv = fa.map(p => Math.max(0, p.kv)), pj = fa.map(p => p.proj);
  const v: number[] = [], w: number[] = [];
  let prev = Infinity;
  for (let n = 0; n < Math.max(c.S.order.length, 1); n++) {
    const a = Math.max(0, n - 4), b = Math.min(kv.length, n + 5);
    let s = 0, q = 0;
    for (let i = a; i < b; i++) { s += kv[i]; q += pj[i]; }
    const x = Math.min(prev, b > a ? s / (b - a) : 0);
    prev = x; v.push(r1(x)); w.push(b > a ? r1(q / (b - a)) : 0);
  }
  const res = { v, w };
  pvCache.set(c, res);
  return res;
}
export const pickWorth = (c: Ctx, k: number) => pickValue(c).v[k - c.S.draft.length] ?? 0;
export const pickProj = (c: Ctx, k: number) => pickValue(c).w[k - c.S.draft.length] ?? 0;

export function roundValues(c: Ctx) {
  const n0 = c.S.draft.length, R = Math.ceil(c.S.order.length / 12), rows: { round: number; hi: number; lo: number; proj: number }[] = [];
  for (let i = 0; i < R; i++) {
    const ks = [...Array(12)].map((_, j) => i * 12 + j).filter(k => k >= n0 && k < c.S.order.length);
    if (!ks.length) continue;
    rows.push({ round: i + 1, hi: pickWorth(c, ks[0]), lo: pickWorth(c, ks[ks.length - 1]), proj: pickProj(c, ks[0]) });
  }
  return rows;
}

export function hauls(c: Ctx) {
  const { st } = simulate(c), n0 = c.S.draft.length;
  return c.TEAMS.map(t => {
    const ks = c.S.order.map((x, k) => [x, k] as const).filter(([x, k]) => x === t && k >= n0).map(([, k]) => k), sp = c.spots(t);
    const use = ks.slice(0, sp), spare = ks.slice(sp);
    const b0 = c.teamLineup(t).total, b1 = c.lineup(c.roster(t).concat(st[t]?.got || [])).total;
    return { t, usable: use.reduce((s, k) => s + pickWorth(c, k), 0), spare: spare.reduce((s, k) => s + pickWorth(c, k), 0), now: b0, after: b1 };
  }).sort((a, b) => b.usable - a.usable);
}

/* ---------------- scouting ---------------- */
export const ord = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

export interface Scout {
  t: string; rank: number; total: number; kv: number; age: number; players: number;
  lineRank: Record<Pos, number>; strong: Pos[]; weak: Pos[]; holes: { line: Line; n: number }[];
  stars: Player[]; young: Player[]; targets: { k: number; p: Player }[]; capRank: number;
  stance: string; picks: number; spots: number; angle: string[];
}
export function scouting(c: Ctx): Scout[] {
  const { out, st } = simulate(c), n0 = c.S.draft.length;
  const data = c.TEAMS.map(t => { const r = c.roster(t), lu = c.teamLineup(t); return { t, r, lu, kv: r.reduce((s, p) => s + Math.max(0, p.kv), 0), age: c.age(r) }; }).sort((a, b) => b.lu.total - a.lu.total);
  const ls = (d: (typeof data)[0], x: Pos) => { const on = d.lu.on[x].map(p => p.proj); while (on.length < START[x]) on.push(55); return on.reduce((a, b) => a + b, 0) / on.length; };
  const rk: Record<string, Record<Pos, number>> = {};
  for (const x of POS) [...data].sort((a, b) => ls(b, x) - ls(a, x)).forEach((d, i) => { (rk[d.t] ||= {} as Record<Pos, number>)[x] = i + 1; });
  const cap = c.TEAMS.map(t => ({ t, v: c.S.order.map((x, k) => [x, k] as const).filter(([x, k]) => x === t && k >= n0).slice(0, c.spots(t)).reduce((s, [, k]) => s + pickWorth(c, k), 0) })).sort((a, b) => b.v - a.v);
  const capRank: Record<string, number> = {};
  cap.forEach((x, i) => (capRank[x.t] = i + 1));
  const me = c.S.me, meD = data.find(d => d.t === me);
  const myGive = meD ? meD.r.filter(p => c.active(p) && c.S.flag[p.id] !== 'keep') : [];
  return data.map((d, i) => {
    const R = rk[d.t], srt = [...POS].sort((a, b) => R[a] - R[b]);
    const strong = POS.filter(x => R[x] <= 3), weak = POS.filter(x => R[x] >= 9);
    if (!strong.length) strong.push(srt[0]);
    if (!weak.length) weak.push(srt[3]);
    const holes = LINES.filter(x => d.lu.open[x] > 0).map(x => ({ line: x, n: d.lu.open[x] }));
    const style = st[d.t]?.style;
    const stance = d.t === me ? 'Your list' : style === 'win' ? 'Older list chasing a flag: expect proven scorers' : style === 'build' ? 'Young list building: expect teenagers and draftees' : 'Mixed list: best available, leaning to need';
    const pl = c.picksLeft(d.t), sp = c.spots(d.t);
    const angle: string[] = [];
    if (d.t !== me && meD) {
      const myWeak = POS.filter(x => rk[me][x] >= 7);
      const theyHave = d.r.filter(p => c.active(p) && c.S.flag[p.id] !== 'keep' && p.pos.some(x => myWeak.includes(x)) && !d.lu.on[p.pos.find(x => myWeak.includes(x))!]?.slice(0, 2).includes(p)).sort((a, b) => b.proj - a.proj).slice(0, 2);
      const iCanOffer = myGive.filter(p => p.pos.some(x => weak.includes(x) || d.lu.open[x] > 0)).sort((a, b) => Number(c.S.flag[b.id] === 'sell') - Number(c.S.flag[a.id] === 'sell') || b.proj - a.proj).slice(0, 3);
      if (iCanOffer.length) angle.push(`They need ${[...weak, ...LINES.filter(x => d.lu.open[x] > 0 && !weak.includes(x as Pos))].join('/') || 'depth'}: you could offer ${iCanOffer.map(p => `${p.name} (${p.p}, ${p.proj})`).join(', ')}.`);
      if (theyHave.length) angle.push(`They have ${theyHave.map(p => `${p.name} (${p.p}, ${p.proj}, KV ${p.kv})`).join(', ')} at your weaker lines.`);
      if (pl > sp) angle.push(`They hold ${pl - sp} more pick${pl - sp > 1 ? 's' : ''} than spots, so they may sell picks.`);
      if (pl < sp) angle.push(`They're ${sp - pl} pick${sp - pl > 1 ? 's' : ''} short of filling their list, so a spare pick of yours has value to them.`);
    }
    return {
      t: d.t, rank: i + 1, total: d.lu.total, kv: d.kv, age: d.age, players: d.r.length,
      lineRank: R, strong, weak, holes,
      stars: d.r.filter(c.active).sort((a, b) => b.proj - a.proj).slice(0, 3),
      young: d.r.filter(p => p.a <= 22).sort((a, b) => b.kv - a.kv).slice(0, 2),
      targets: out.filter(o => o.t === d.t && o.p).slice(0, 4).map(o => ({ k: o.k, p: o.p! })),
      capRank: capRank[d.t], stance, picks: pl, spots: sp, angle
    };
  });
}

/* ---------------- trades ---------------- */
export function evalTrade(c: Ctx, outIds: string[], inIds: string[]) {
  const me = c.S.me, ins = inIds.map(id => c.byId[id]).filter(Boolean), outs = outIds.map(id => c.byId[id]).filter(Boolean);
  // While picks remain, judge against each list after the predicted draft, as the trade ideas are.
  const pre = c.S.order.length > c.S.draft.length;
  const st = pre ? simulate(c).st : {};
  const R = (t: string) => c.roster(t).concat(st[t]?.got || []);
  const mine = R(me), b = c.lineup(mine).total, a = c.lineup(mine.filter(p => !outIds.includes(p.id)).concat(ins)).total;
  const kvIn = ins.reduce((s, p) => s + p.kv, 0), kvOut = outs.reduce((s, p) => s + p.kv, 0), d = a - b, dk = kvIn - kvOut;
  const others = [...new Set(ins.map(c.owner).filter(Boolean))];
  const their = others.map(t => { const r = R(t), bb = c.lineup(r).total, aa = c.lineup(r.filter(p => !inIds.includes(p.id)).concat(outs)).total; return { t, d: aa - bb, kv: -dk }; });
  const verdict = d >= 3 && dk >= -5 ? 'Win now and later' : d >= 3 ? 'Wins this year, costs you later' : dk >= 8 && d > -3 ? 'Long-term win' : d > -1 && dk > -3 ? 'Line ball' : 'You lose this one';
  const tone: 'good' | 'bad' | 'even' = d + dk / 4 >= 1 ? 'good' : d + dk / 4 <= -1 ? 'bad' : 'even';
  return { ins, outs, d, dk, their, verdict, tone, pre, untouchable: outs.filter(p => c.S.flag[p.id] === 'keep') };
}

export interface Idea { outs: Player[]; ins: Player[]; t: string; g: number; dk: number; their: number; score: number; pickOf: Record<string, number> }
export function fairTrades(c: Ctx): Idea[] {
  const me = c.S.me;
  if (!me) return [];
  const { out, st } = simulate(c), R = (t: string) => c.roster(t).concat(st[t]?.got || []);
  const mine = R(me), base = c.lineup(mine).total;
  const pk: Record<string, number> = {};
  out.forEach(o => { if (o.p) pk[o.p.id] = o.k; });
  const give = mine.filter(p => c.active(p) && c.S.flag[p.id] !== 'keep'), starters = c.lineup(mine);
  const minAt = (x: Line) => (starters.on[x].length < START[x] ? 0 : Math.min(...starters.on[x].map(p => p.proj)));
  const targets = c.P.filter(p => c.owner(p) && c.owner(p) !== me && c.active(p) && p.pos.some(x => p.proj > minAt(x) + 2)).sort((a, b) => b.proj - a.proj).slice(0, 120);
  const res: Idea[] = [];
  const evalDeal = (outs: Player[], ins: Player[]) => {
    const g = c.lineup(mine.filter(p => !outs.includes(p)).concat(ins)).total - base;
    if (g < 1.5) return;
    const t = c.owner(ins[0]), their = R(t), tb = c.lineup(their).total, ta = c.lineup(their.filter(p => !ins.includes(p)).concat(outs)).total;
    const kOut = outs.reduce((s, p) => s + p.kv, 0), kIn = ins.reduce((s, p) => s + p.kv, 0);
    if (kOut < kIn * 0.9 - 2 || kOut > kIn * 1.5 + 6) return;
    if (ta - tb < -12 && kOut < kIn + 4) return;
    res.push({ outs, ins, t, g, dk: kIn - kOut, their: ta - tb, score: g + (kIn - kOut) * 0.3 + Math.min(0, ta - tb) * 0.15, pickOf: pk });
  };
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(8, Math.abs(b) * 0.35);
  for (const o of targets) for (const p of give) if (near(o.kv, p.kv)) evalDeal([p], [o]);
  const bait = give.filter(p => c.S.flag[p.id] === 'sell' || p.id in pk).concat(give.filter(p => !c.S.flag[p.id] && !(p.id in pk)).sort((a, b) => a.kv - b.kv).slice(0, 4)).slice(0, 16);
  for (let i = 0; i < bait.length; i++) for (let j = i + 1; j < bait.length; j++) {
    const k = bait[i].kv + bait[j].kv;
    targets.filter(o => Math.abs(o.kv - k) <= Math.max(8, k * 0.3)).slice(0, 25).forEach(o => evalDeal([bait[i], bait[j]], [o]));
  }
  res.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  return res.filter(d => { const key = d.ins[0].id; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 10);
}

/* ---------------- buy & sell ---------------- */
export interface MarketItem { p: Player; fig: string; why: string; side: 'in' | 'out' }
export function market(c: Ctx): { title: string; sub: string; items: MarketItem[] }[] {
  const me = c.S.me;
  if (!me) return [];
  const all = c.roster(me), mine = all.filter(p => c.S.flag[p.id] !== 'keep'), others = c.P.filter(p => c.owner(p) && c.owner(p) !== me);
  const open = c.teamLineup(me).open, fills = (p: Player) => p.pos.some(x => open[x] > 0);
  const sg = (n: number) => (n > 0 ? '+' : '') + r1(n);
  return [
    { title: 'Even swaps for your trade bait', sub: 'For each player marked Trade at evens: players with similar keeper value who score more in 2027. Forwards and open spots first.',
      items: all.filter(p => c.S.flag[p.id] === 'sell').flatMap(s => others.filter(o => c.S.flag[o.id] !== 'keep' && Math.abs(o.kv - s.kv) <= Math.max(6, Math.abs(s.kv) * 0.25) && o.proj > s.proj).sort((a, b) => ((b.pos.includes('FWD') ? 15 : fills(b) ? 5 : 0) + b.proj) - ((a.pos.includes('FWD') ? 15 : fills(a) ? 5 : 0) + a.proj)).slice(0, 2).map(o => ({ p: o, fig: sg(o.proj - s.proj), why: `Swap for ${s.name} (KV ${s.kv} vs ${o.kv}), ${o.p}`, side: 'in' as const }))) },
    { title: 'Rising roles', sub: 'Centre bounce share jumped late in 2026. Points usually follow.',
      items: others.filter(p => p.cbaUp).sort((a, b) => (b.cba6! - b.cba!) - (a.cba6! - a.cba!)).slice(0, 8).map(p => ({ p, fig: `${Math.round(p.cba6!)}%`, why: `CBA ${Math.round(p.cba!)}% for the season, ${Math.round(p.cba6!)}% in his last 6`, side: 'in' as const })) },
    { title: 'Young keepers to buy', sub: 'Under 25 on other teams, best keeper value first.',
      items: others.filter(p => p.a <= 24).sort((a, b) => b.kv - a.kv).slice(0, 8).map(p => ({ p, fig: 'KV ' + p.kv, why: `2027 proj ${p.proj}, age ${p.a}`, side: 'in' as const })) },
    { title: 'Sell before they decline', sub: 'Your players 29 and over. Contenders will pay for them.',
      items: mine.filter(p => p.a >= 29).sort((a, b) => b.proj - a.proj).map(p => ({ p, fig: String(p.proj), why: `Age ${p.a}; projected ${r1(p.y[2])} by 2029`, side: 'out' as const })) },
    { title: 'Sell high', sub: 'The site projects them well above our numbers. Their trade value is high now.',
      items: mine.filter(p => p.pj - p.my >= 3).sort((a, b) => (b.pj - b.my) - (a.pj - a.my)).map(p => ({ p, fig: sg(p.pj - p.my), why: `Site ${p.pj} vs ours ${p.my}`, side: 'out' as const })) },
    { title: 'Weakest keepers', sub: 'Lowest keeper value on your list: first to go if you need a spot.',
      items: [...mine].sort((a, b) => a.kv - b.kv).slice(0, 6).map(p => ({ p, fig: 'KV ' + p.kv, why: `2027 proj ${p.proj}, age ${p.a}`, side: 'out' as const })) }
  ];
}

/* ---------------- cross-check of the four rankings ---------------- */
export type Src = 'ours' | 'exp' | 'com' | 'per';
export interface XRow { p: Player; r: Record<Src, number | null>; m: number; u: number; lo: number; hi: number }
export function crossCheck(c: Ctx) {
  const A = c.avail().filter(p => p.c !== 'TAS');
  const src: Record<Src, (p: Player) => number | null | undefined> = { ours: p => p.rv, exp: p => p.er, com: p => p.cr, per: p => p.kr };
  const R = {} as Record<Src, Record<string, number>>;
  (Object.keys(src) as Src[]).forEach(k => {
    const f = src[k];
    R[k] = {};
    A.filter(p => f(p) != null).sort((a, b) => f(a)! - f(b)!).forEach((p, i) => (R[k][p.id] = i + 1));
  });
  const rk = (k: Src, p: Player) => R[k][p.id] ?? null;
  const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor((b.length - 1) / 2)]; };
  const D: XRow[] = A.map(p => {
    const o = (['exp', 'com', 'per'] as Src[]).map(k => rk(k, p)).filter((x): x is number => x != null);
    return { p, r: { ours: rk('ours', p), exp: rk('exp', p), com: rk('com', p), per: rk('per', p) }, m: o.length ? med(o) : 0, u: rk('ours', p) ?? 0, lo: Math.min(...o), hi: Math.max(...o), n: o.length };
  }).filter(x => (x as unknown as { n: number }).n >= 2 && x.u);
  return {
    consensus: D.filter(x => x.hi <= 60 && x.u <= 60).sort((a, b) => a.m + a.u - (b.m + b.u)).slice(0, 12),
    theyLove: D.filter(x => x.m <= 120 && x.u > x.m * 1.8).sort((a, b) => b.u / b.m - a.u / a.m).slice(0, 10),
    weLove: D.filter(x => x.u <= 120 && x.m > x.u * 1.8).sort((a, b) => b.m / b.u - a.m / a.u).slice(0, 10),
    split: D.filter(x => x.lo <= 60 && x.hi >= x.lo * 3 && x.hi - x.lo >= 40).sort((a, b) => b.hi / b.lo - a.hi / a.lo).slice(0, 10),
    posDiff: A.filter(p => p.kpos && p.kpos !== p.p).sort((a, b) => a.dr - b.dr).slice(0, 12)
  };
}
