import type { Ctx } from './league';
import { LINES, START, type Line, type Player } from './types';

export const SLOTS: string[] = [
  ...(['DEF', 'MID', 'RUC', 'FWD', 'UTL'] as Line[]).flatMap(x => Array.from({ length: START[x] }, (_, i) => x + i)),
  'E-DEF', 'E-MID', 'E-RUC', 'E-FWD'
];
export const slotPos = (k: string) => (k.startsWith('E-') ? k.slice(2) : k.replace(/\d+$/, '')) as Line;
export const isEmg = (k: string) => k.startsWith('E-');
export const canPlay = (p: Player, k: string) => { const x = slotPos(k); return x === 'UTL' || p.pos.includes(x as never); };

/** The optimal 22 plus the best emergency at each position. */
export function bestSel(c: Ctx) {
  const list = c.roster(c.S.me).filter(c.active), lu = c.lineup(list), sel: Record<string, string> = {};
  LINES.forEach(x => lu.on[x].forEach((p, i) => (sel[x + i] = p.id)));
  const used = new Set(Object.values(sel));
  (['RUC', 'FWD', 'DEF', 'MID'] as const).forEach(x => {
    const p = list.filter(p => !used.has(p.id) && p.pos.includes(x)).sort((a, b) => b.proj - a.proj)[0];
    if (p) { sel['E-' + x] = p.id; used.add(p.id); }
  });
  return { sel, total: lu.total };
}

/** The saved selection with anyone no longer eligible removed; the best lineup if nothing is saved. */
export function currentSel(c: Ctx): Record<string, string> {
  const mine = new Set(c.roster(c.S.me).filter(c.active).map(p => p.id));
  const sel: Record<string, string> = {};
  for (const [k, id] of Object.entries(c.S.sel)) {
    const p = c.byId[id];
    if (p && mine.has(id) && canPlay(p, k) && SLOTS.includes(k)) sel[k] = id;
  }
  return Object.keys(sel).length ? sel : bestSel(c).sel;
}

export function selTotal(c: Ctx, sel: Record<string, string>) {
  return SLOTS.filter(k => !isEmg(k)).reduce((s, k) => s + (c.byId[sel[k]]?.proj || 0), 0);
}
