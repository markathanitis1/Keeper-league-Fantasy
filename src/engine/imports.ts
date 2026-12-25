import { teamName } from './types';
import type { ImportKind, Imports, RawPlayer } from './types';

const CLUB: Record<string, string> = {
  BRI: 'BL', BRL: 'BL', GCS: 'GC', NTH: 'NM', PTA: 'PA', WBD: 'WB', ADL: 'ADE', CRL: 'CAR', ESS: 'ESS', FRE: 'FRE', GEE: 'GEE',
  GWS: 'GWS', HAW: 'HAW', MEL: 'MEL', RIC: 'RIC', STK: 'STK', SYD: 'SYD', WCE: 'WCE', COL: 'COL', ADE: 'ADE', CAR: 'CAR', GC: 'GC',
  NM: 'NM', PA: 'PA', WB: 'WB', BL: 'BL', TAS: 'TAS'
};
const cl = (c?: string) => CLUB[(c || '').toUpperCase()] || (c || '').toUpperCase();
export const normN = (n: string) => String(n).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.']/g, '').replace(/[^a-z]+/g, ' ').trim();
const shortK = (n: string) => { const w = normN(n).split(' '); return w.length > 1 ? w[0][0] + ' ' + w.slice(1).join(' ') : w[0]; };

export const IMPORT_NAMES: Record<ImportKind, string> = {
  league: 'League player export',
  cba: 'Centre bounce rounds',
  ki: 'Kick-in rounds'
};

export function parseCSV(t: string): string[][] {
  t = t.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(f); f = '';
      if (row.some(x => x !== '')) rows.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some(x => x !== '')) rows.push(row);
  return rows;
}

const num = (v: unknown) => { const s = String(v ?? '').trim(); if (!s || s === '—' || s === '-') return null; const n = +s; return isFinite(n) ? n : null; };

export type LeagueRow = Partial<RawPlayer> & { n: string; c: string; p: string; o: string };
export type RoundRow = [string, string, (number | null)[]];

/** Works out which file this is and reads it. Throws a friendly error for anything else. */
export function readCSV(text: string): { k: ImportKind; rows: LeagueRow[] | RoundRow[] } {
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('That file looks empty.');
  const H = rows[0].map(x => x.trim()), ix = (n: string) => H.findIndex(x => x.toLowerCase() === n.toLowerCase());
  if (ix('owner') >= 0 && ix('projAvg') >= 0) {
    const g = (r: string[], n: string) => r[ix(n)];
    const cols: [keyof RawPlayer, string][] = [['a', 'age'], ['cg', 'careerGames'], ['s', 'seasons'], ['pj', 'projAvg'], ['av', 'avgPts'], ['l5', 'L5'], ['l3', 'L3'], ['l1', 'L1'], ['g', 'games'], ['tog', 'TOG%']];
    return {
      k: 'league',
      rows: rows.slice(1).filter(r => g(r, 'name')).map(r => {
        const o: LeagueRow = { n: g(r, 'name').trim(), c: cl(g(r, 'team')), p: g(r, 'position').trim(), o: /free agent/i.test(g(r, 'owner')) ? '' : teamName(g(r, 'owner').trim()) };
        cols.forEach(([k, n]) => { if (ix(n) >= 0) { const v = num(g(r, n)); if (v != null) (o as Record<string, unknown>)[k] = v; } });
        return o;
      })
    };
  }
  const pl = ix('Player'), cb = ix('Club');
  if (pl < 0 || cb < 0) throw new Error('I don’t recognise this file. Use the league player export, the centre bounce rounds file or the kick-in rounds file.');
  const k: ImportKind | null = ix('Season Avg') >= 0 ? 'cba' : ix('Average') >= 0 ? 'ki' : null;
  if (!k) throw new Error('I don’t recognise this file.');
  const rc = H.map((_, i) => i).filter(i => i > cb && !/avg|average/i.test(H[i]));
  const reg = rc.filter(i => !/final|^wc$|^fw|^sf$|^pf$|^gf$/i.test(H[i]));
  return { k, rows: rows.slice(1).filter(r => r[pl]).map(r => [r[pl].trim(), cl(r[cb]), reg.map(i => num(r[i]))] as RoundRow) };
}

type Named = { n: string; c: string };
export function matcher<T extends Named>(list: T[]) {
  const byN: Record<string, T[]> = {}, byS: Record<string, T[]> = {};
  for (const x of list) {
    (byN[normN(x.n)] ||= []).push(x);
    (byS[shortK(x.n)] ||= []).push(x);
  }
  return (n: string, c: string): T | null => {
    let h = byN[normN(n)];
    if (!h) { const s = byS[shortK(n)]; if (s && s.length === 1) h = s; }
    if (!h) return null;
    return h.length === 1 ? h[0] : h.find(x => x.c === c) || null;
  };
}

/** The base data with any imported files laid over it. Player ids stay those of the base data. */
export function applyImports(base: RawPlayer[], imp: Imports): { list: RawPlayer[]; stat: Partial<Record<ImportKind, string>> } {
  const list: RawPlayer[] = base.map(x => ({ ...x, id: x.n + '|' + x.c }));
  const stat: Partial<Record<ImportKind, string>> = {};
  const lg = imp.league;
  if (lg && !lg.gone && lg.rows) {
    const m = matcher(list);
    let hit = 0, add = 0;
    for (const r of lg.rows as LeagueRow[]) {
      const x = m(r.n, r.c);
      if (x) { const old = x.c; Object.assign(x, r); if (r.c !== old && !x.old) x.old = old; hit++; }
      else { list.push({ ...(r as RawPlayer), id: r.n + '|' + r.c }); add++; }
    }
    stat.league = `${hit} updated, ${add} new`;
  }
  for (const k of ['cba', 'ki'] as const) {
    const v = imp[k];
    if (!v || v.gone || !v.rows) continue;
    const m = matcher(list);
    let hit = 0;
    for (const [n, c, vals0] of v.rows as RoundRow[]) {
      const x = m(n, c);
      if (!x) continue;
      const vals = vals0.filter((y): y is number => y != null);
      if (!vals.length) continue;
      hit++;
      const av = (a: number[]) => Math.round((a.reduce((s, y) => s + y, 0) / a.length) * 10) / 10;
      if (k === 'cba') { x.cba = av(vals); x.cba6 = av(vals.slice(-6)); x.cbaE = av(vals.slice(0, 6)); x.cbaR = vals0.map(y => (y == null ? null : Math.round(y))); }
      else { x.ki = av(vals); x.ki6 = av(vals.slice(-6)); }
      if (c && c !== x.c && !x.old) x.old = c;
    }
    stat[k] = `${hit} matched`;
  }
  return { list, stat };
}
