import type { Ctx } from '../engine/league';
import type { Player } from '../engine/types';
import { goneBeforeMine, predictedPick } from '../engine/insight';

export type Avail = { cls: 'ok' | 'risk' | 'gone' | 'taken'; text: string; k?: number };
/** Will he still be there at my next pick? */
export function availability(c: Ctx, p: Player): Avail {
  const o = c.owner(p);
  if (o) return { cls: 'taken', text: o === c.S.me ? 'On your list' : `Taken: ${o}` };
  const { next, gone } = goneBeforeMine(c), pp = predictedPick(c, p);
  if (next == null) return { cls: 'ok', text: 'Available' };
  if (gone.has(p.id)) return { cls: 'gone', text: `Likely gone before #${next + 1} (mock: #${pp!.k + 1})`, k: pp?.k };
  if (pp && pp.t === c.S.me) return { cls: 'ok', text: `Mock has you taking him at #${pp.k + 1}`, k: pp.k };
  if (pp && pp.k - next <= 12) return { cls: 'risk', text: `There at #${next + 1}, gone by #${pp.k + 1}`, k: pp.k };
  return { cls: 'ok', text: pp ? `Should last to #${pp.k + 1}` : 'Should go undrafted', k: pp?.k };
}
