import { useSyncExternalStore } from 'react';
import type { Gut, Import, ImportKind, Imports, LeagueFile, State } from './engine/types';
import { RENAMED } from './engine/types';

const KEY = 'hq-state-v1', IKEY = 'hq-imports-v1';

export const defaults = (): State => ({
  v: 1, me: 'Hugo Boss', mode: 'lean', site: 50, wv: 35, we: 25, wc: 15, wk: 25, stab: 60,
  draft: [], own: {}, order: [], snake: true, out: [], inn: [], hist: [],
  flag: {}, promo: {}, sel: {}, gut: {}, theme: 'dark', fav: [], cmp: [], round: 1, fix: {}, dnp: {}, loops: [], t: 0
});

function load<T>(k: string): T | null { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } }

let state: State = Object.assign(defaults(), load<Partial<State>>(KEY) || {});
let imports: Imports = load<Imports>(IKEY) || {};
let league: LeagueFile | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
let snapshot: { state: State; imports: Imports; league: LeagueFile | null } = { state, imports, league };

function commit() {
  snapshot = { state, imports, league };
  emit();
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
}

export function useStore() {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => snapshot);
}

/** Change the saved state. Pass undoable to let Undo step back to before this change. */
export function update(fn: (s: State) => Partial<State>, undoable = false) {
  const patch = fn(state);
  const hist = undoable ? [...state.hist, JSON.stringify({ draft: state.draft, own: state.own })].slice(-40) : state.hist;
  state = { ...state, ...patch, hist, t: Date.now() };
  persist();
  commit();
}
export function undo() {
  const last = state.hist[state.hist.length - 1];
  if (!last) return false;
  const { draft, own } = JSON.parse(last);
  state = { ...state, draft, own, hist: state.hist.slice(0, -1), t: Date.now() };
  persist();
  commit();
  return true;
}

export function setImport(k: ImportKind, v: Import) {
  imports = { ...imports, [k]: v };
  try { localStorage.setItem(IKEY, JSON.stringify(imports)); } catch { /* ignore */ }
  commit();
}

function renameIn<T>(x: T): T {
  let s = JSON.stringify(x);
  for (const [a, b] of Object.entries(RENAMED)) s = s.split(JSON.stringify(a)).join(JSON.stringify(b)).split(JSON.stringify(JSON.stringify(a)).slice(1, -1)).join(JSON.stringify(JSON.stringify(b)).slice(1, -1));
  return JSON.parse(s) as T;
}
function migrateNames() {
  state = renameIn(state);
  const im = renameIn(imports);
  if (JSON.stringify(im) !== JSON.stringify(imports)) { imports = im; try { localStorage.setItem(IKEY, JSON.stringify(imports)); } catch { /* ignore */ } }
}

export async function loadLeague() {
  const r = await fetch('./league.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Couldn’t load the player data.');
  league = (await r.json()) as LeagueFile;
  migrateNames();
  if (!state.orderSet) state = { ...state, order: league.order };
  seed();
  persist();
  commit();
}

/** Mark's ranked shortlist (25 Dec 2026), grouped by the pick he should take each player at (from the mock). */
const RANKED: [string, string[]][] = [
  ['If he slips to 10', ['Mitch Georgiades', 'Paul Curtis', 'Cody Walker', 'Hugo Hall-Kahan', 'Dougie Cochrane', 'Ethan Drever', 'Heath Mellody', 'Ethan Matthews']],
  ['Picks 10–12', ['Lachie Schultz', 'Jack Viney', 'Cooper Lord', 'Josh Lindsay']],
  ['Pick 20', ['Kai Lohmann', 'Jesse Dattoli']],
  ['Picks 27–29', ['Nate Caddy', 'Roan Steele', 'Cooper Hynes', 'Jai Serong', 'Jordan Ridley']],
  ['Picks 53–62', ['Luke Pedlar', 'Peter Wright', 'Sam Draper', 'Sam Marshall', 'Jaxon Prior', 'Mason Redman', 'Jack Lukosius']],
  ['Picks 92+', ['Jack Macrae', 'Jack Crisp', 'Rhyan Mansell']],
  ['Late or free agent', ['Flynn Riley', 'Matt Flynn', 'Billy Dowling', "Nathan O'Driscoll", 'Harry Van Hattum']]
];

/** One-off starting calls, the same ones the first version of the app made. */
function seed() {
  const done = state.seeded ?? 0;
  if (!league || done >= 8) return;
  const id = (n: string) => { const p = league!.players.find(x => x.n.toLowerCase() === n.toLowerCase()); return p ? p.n + '|' + p.c : null; };
  const gut: Record<string, Gut> = { ...state.gut };
  const put = (n: string, g: Gut) => { const k = id(n); if (k && !gut[k]) gut[k] = g; };
  // Round 2 of calls (Dec 2026), applied to existing devices too.
  put('Nick Watson', { adj: -5, note: 'Not sold on his scoring rising much: prefer Curtis' });
  if (done < 3) { put('Tom Powell', { note: 'Watch: role up in the air' }); put('Cooper Lord', { note: 'Watch: role up in the air' }); }
  let fav = state.fav || [];
  if (done < 4) { const k = id('Peter Wright'); if (k && !fav.includes(k)) fav = [...fav, k]; }
  if (done < 5) { const k = id('Flynn Riley'); if (k && !fav.includes(k)) fav = [...fav, k]; put('Mitch Edwards', { note: 'Rowan Marshall now at Geelong: less ruck time' }); }
  if (done < 5) put('Jai Serong', { temp: 1, note: 'Late CBA and scoring spike came with Sydney outs: won’t hold' });
  if (done < 6) ['Kai Lohmann', 'Billy Dowling', 'Matt Flynn', 'Flynn Riley'].forEach(n => { const k = id(n); if (k && !fav.includes(k)) fav = [...fav, k]; });
  if (done < 7) ['Cooper Hynes', 'Roan Steele'].forEach(n => { const k = id(n); if (k && !fav.includes(k)) fav = [...fav, k]; });
  // Round 8 (25 Dec 2026): Mark's shortlist ranked by when to take each player, saved to every device.
  let tgt = state.tgt || {};
  if (done < 8) {
    put('Roan Steele', { adj: 5, note: 'Looks good on the track' });
    const ranked: string[] = [];
    tgt = { ...tgt };
    for (const [label, names] of RANKED) for (const n of names) { const k = id(n); if (k) { ranked.push(k); tgt[k] = label; } }
    const tremb = id('Cooper Trembath');
    fav = [...ranked, ...fav.filter(k => !ranked.includes(k) && k !== tremb)];
  }
  if (done >= 1) { state = { ...state, gut, fav, tgt, seeded: 8 }; return; }
  ['Cody Walker', 'Ethan Drever', 'Heath Mellody', 'Dougie Cochrane'].forEach(n => put(n, { early: 2 }));
  ['Caylen Murray', 'Ethan Matthews'].forEach(n => put(n, { early: 1 }));
  put('Will Setterfield', { adj: -10, note: 'Essendon going young, role at risk' });
  put('Luke Pedlar', { adj: 16, note: 'Port forward role: +13 to +20' });
  put('Callum Mills', { out: 1, note: 'Injured, out for 2027' });
  const flag = { ...state.flag }, promo = { ...state.promo };
  ['Lachie Ash', 'Sam Swadling', 'Hugo Garcia', 'Lachlan McAndrew', 'Zac Bailey', 'Dyson Sharp', 'Trent Rivers', 'Jaspa Fletcher'].forEach(n => { const k = id(n); if (k && !flag[k]) flag[k] = 'keep'; });
  ['Jordan de Goey', 'Kane Farrell', 'Logan Evans', 'Ollie Hollands'].forEach(n => { const k = id(n); if (k && !flag[k]) flag[k] = 'sell'; });
  const sw = id('Sam Swadling');
  if (sw) promo[sw] = 1;
  state = { ...state, gut, flag, promo, fav, tgt, seeded: 8 };
}

/* ---------- backup: everything in one file, to move between devices ---------- */
export function backup() {
  return JSON.stringify({ app: 'howes-it-going-hq', v: 1, saved: new Date().toISOString(), state, imports });
}
export function restore(text: string) {
  const d = JSON.parse(text);
  // Accept this app's backups and the earlier Claude version's raw state.
  const s = d.app === 'howes-it-going-hq' ? d.state : d.state && d.state.draft ? d.state : d.draft ? d : null;
  if (!s) throw new Error('That isn’t a backup from this app.');
  state = Object.assign(defaults(), s, { seeded: 1, t: Date.now() });
  if (d.imports) { imports = d.imports; try { localStorage.setItem(IKEY, JSON.stringify(imports)); } catch { /* ignore */ } }
  migrateNames();
  persist();
  commit();
}
export function resetAll() {
  state = { ...defaults(), order: league?.order || [] };
  imports = {};
  try { localStorage.removeItem(IKEY); } catch { /* ignore */ }
  seed();
  persist();
  commit();
}
