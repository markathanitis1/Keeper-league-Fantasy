import type { Ctx } from './engine/league';
import type { Gut, ImportKind } from './engine/types';
import { matcher, readCSV, type LeagueRow } from './engine/imports';
import { setImport, update } from './store';

export function draftPlayer(_c: Ctx, id: string, team: string) {
  update(s => ({ draft: [...s.draft, { id, team }], own: { ...s.own, [id]: team } }), true);
}
export function passPick(team: string) {
  update(s => ({ draft: [...s.draft, { id: '', team }] }), true);
}
export function toggleFlag(id: string) {
  update(s => {
    const cur = s.flag[id], flag = { ...s.flag };
    const next = cur === 'keep' ? 'sell' : cur === 'sell' ? undefined : 'keep';
    if (next) flag[id] = next; else delete flag[id];
    return { flag };
  });
}
export function promote(id: string) { update(s => ({ promo: { ...s.promo, [id]: 1 } })); }
export function setGut(id: string, g: Gut | null) {
  update(s => {
    const gut = { ...s.gut };
    if (!g || (!g.early && !g.adj && !g.out && !g.note)) delete gut[id]; else gut[id] = g;
    return { gut };
  });
}
export function addToTrade(c: Ctx, id: string) {
  const mine = c.owner(c.byId[id]) === c.S.me;
  update(s => mine ? { out: s.out.includes(id) ? s.out : [...s.out, id] } : { inn: s.inn.includes(id) ? s.inn : [...s.inn, id] });
}
export function recordTrade(c: Ctx) {
  const other = c.owner(c.byId[c.S.inn[0]]);
  update(s => {
    const own = { ...s.own };
    s.inn.forEach(i => (own[i] = s.me));
    s.out.forEach(i => (own[i] = other || ''));
    return { own, out: [], inn: [] };
  }, true);
}

export async function importFiles(c: Ctx, base: { n: string; c: string }[], files: File[]) {
  const msgs: string[] = [];
  for (const f of files) {
    try {
      const { k, rows } = readCSV(await f.text());
      setImport(k as ImportKind, { t: Date.now(), name: f.name, rows });
      if (k === 'league') {
        // The file's owners replace trades marked here, and any draft pick the file already shows.
        const m = matcher(base.map(x => ({ ...x, id: x.n + '|' + x.c })));
        update(s => {
          const own = { ...s.own };
          for (const r of rows as LeagueRow[]) {
            const x = m(r.n, r.c);
            if (x && x.id in own && (r.o || !s.draft.some(d => d.id === x.id))) delete own[x.id];
          }
          return { own };
        });
      }
      msgs.push(`${f.name}: ${rows.length} rows`);
    } catch (e) {
      msgs.push(`${f.name}: ${(e as Error).message}`);
    }
  }
  void c;
  return msgs.join(' · ');
}
