import { useEffect, useMemo, useState } from 'react';
import { Zap, Palette, ArrowLeftRight, ClipboardList, Columns3, Radar, Search, Settings as Cog, Shirt, Star, TrendingUp, Undo2, Users } from 'lucide-react';
import { buildCtx } from './engine/league';
import { DESIGNS, designOf } from './engine/types';
import { loadLeague, undo, update, useStore } from './store';
import { AppContext, type AppApi, type Route } from './app-context';
import { useToast } from './ui/kit';
import { PlayerSheet } from './screens/PlayerSheet';
import { Draft } from './screens/Draft';
import { Predict } from './screens/Predict';
import { Lineup } from './screens/Lineup';
import { Trades } from './screens/Trades';
import { Teams } from './screens/Teams';
import { Market } from './screens/Market';
import { Settings } from './screens/Settings';
import { Shortlist } from './screens/Shortlist';
import { Compare } from './screens/Compare';
import { Players } from './screens/Players';
import { DraftDay } from './screens/DraftDay';

const NAV: { r: Route; label: string; short: string; icon: typeof Users; mobile: boolean }[] = [
  { r: 'draft', label: 'Draft room', short: 'Draft', icon: ClipboardList, mobile: true },
  { r: 'shortlist', label: 'Shortlist', short: 'Shortlist', icon: Star, mobile: true },
  { r: 'players', label: 'Players', short: 'Players', icon: Search, mobile: true },
  { r: 'predict', label: 'Predictor', short: 'Predict', icon: Radar, mobile: true },
  { r: 'lineup', label: 'My lineup', short: 'Lineup', icon: Shirt, mobile: true },
  { r: 'trades', label: 'Trade lab', short: 'Trades', icon: ArrowLeftRight, mobile: false },
  { r: 'compare', label: 'Compare', short: 'Compare', icon: Columns3, mobile: false },
  { r: 'teams', label: 'Scouting', short: 'Teams', icon: Users, mobile: false },
  { r: 'market', label: 'Buy & sell', short: 'Market', icon: TrendingUp, mobile: false },
  { r: 'settings', label: 'Settings & data', short: 'More', icon: Cog, mobile: true }
];
const ROUTES = NAV.map(n => n.r);
const readRoute = (): Route => { const r = location.hash.replace(/^#\/?/, '') as Route; return ROUTES.includes(r) ? r : 'draft'; };

export default function App() {
  const { state, imports, league } = useStore();
  const [err, setErr] = useState('');
  const [route, setRoute] = useState<Route>(readRoute);
  const [player, setPlayer] = useState<string | null>(null);
  const [photoTick, setPhotoTick] = useState(0);
  const [clockOverride, setClockOverride] = useState('');
  const [dday, setDday] = useState(false);
  const toast = useToast();

  useEffect(() => { loadLeague().catch(e => setErr(e.message)); }, []);
  useEffect(() => { const f = () => setRoute(readRoute()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    const d = DESIGNS.find(x => x.k === designOf(state))!;
    document.documentElement.dataset.theme = d.scheme;
    document.documentElement.dataset.design = d.k;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', d.sw[0]);
  }, [state.theme, state.design]);

  const c = useMemo(() => (league ? buildCtx(state, league, imports) : null), [state, league, imports]);

  if (err) return <div className="empty" role="alert">{err} Check your connection and reload.</div>;
  if (!c) return <div className="empty" aria-busy="true">Loading your league…</div>;

  const go = (r: Route) => { location.hash = '/' + r; window.scrollTo({ top: 0 }); };
  const api: AppApi = { c, route, go, openPlayer: setPlayer, toast: toast.show, photoTick, bumpPhotos: () => setPhotoTick(x => x + 1), clockOverride, setClockOverride };
  const me = c.S.me, ct = c.clockTeam(clockOverride), away = c.nextMine(), best = me ? c.teamLineup(me).total : null;
  const round = Math.floor(c.S.draft.length / 12) + 1;
  const draftDone = c.S.draft.length >= c.S.order.length && c.S.order.length > 0;

  const Screen = { players: Players, draft: Draft, shortlist: Shortlist, compare: Compare, predict: Predict, lineup: Lineup, trades: Trades, teams: Teams, market: Market, settings: Settings }[route];
  const navBtn = (n: (typeof NAV)[0], short = false) => {
    const I = n.icon;
    return <a key={n.r} href={'#/' + n.r} className="nav-btn" aria-current={route === n.r ? 'page' : undefined}><I size={short ? 22 : 19} aria-hidden="true" /><span>{short ? n.short : n.label}</span></a>;
  };

  return (
    <AppContext.Provider value={api}>
      <a className="sr" href="#main">Skip to content</a>
      <div className="app">
        <nav className="side" aria-label="Main">
          <div className="brand"><span className="brand-mark" aria-hidden="true">HQ</span><div><b>Sippy Cup HQ</b><span>{c.S.me || 'Hugo Boss'} · keeper league</span></div></div>
          {NAV.map(n => navBtn(n))}
          <div className="side-foot">{c.P.length} players · {c.TEAMS.length} teams<br />Saved on this device</div>
        </nav>
        <div className="main">
          <header className="top">
            <div className="top-in">
              <h1>{NAV.find(n => n.r === route)!.label}</h1>
              <div className="clock" aria-label="Draft status">
                {draftDone ? <div className="cell"><b>Done</b><span>Draft</span></div> : <>
                  <div className="cell"><b>{c.S.draft.length + 1}</b><span>Pick · R{round}</span></div>
                  <div className={'cell' + (ct === me ? ' you' : '')} style={{ maxWidth: 200 }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ct === me ? 'You' : ct}</b><span>On the clock</span></div>
                  {away != null && <div className={'cell' + (away === 0 ? ' you' : '')}><b>{away === 0 ? 'Now' : away}</b><span>Your pick in</span></div>}
                </>}
                {best != null && <div className="cell"><b>{Math.round(best)}</b><span>Your best 22</span></div>}
                {!draftDone && <button className="btn pri dday-btn" onClick={() => setDday(true)} title="Draft day mode"><Zap size={16} aria-hidden="true" /><span>Draft day</span></button>}
                <button className="btn icon" onClick={() => { const i = DESIGNS.findIndex(x => x.k === designOf(state)), nx = DESIGNS[(i + 1) % DESIGNS.length]; update(() => ({ design: nx.k })); toast.show(`Colours: ${nx.name}`); }} aria-label="Next colour scheme" title="Next colour scheme"><Palette size={18} /></button>
                <button className="btn icon" onClick={() => { if (undo()) toast.show('Undone'); else toast.show('Nothing to undo'); }} aria-label="Undo last pick or trade" title="Undo last pick or trade"><Undo2 size={18} /></button>
              </div>
            </div>
          </header>
          <main id="main" className="page" tabIndex={-1}><Screen /></main>
        </div>
        <nav className="bottom" aria-label="Main">{NAV.filter(n => n.mobile).map(n => navBtn(n, true))}</nav>
      </div>
      {dday && <DraftDay onClose={() => setDday(false)} />}
      <PlayerSheet id={player} onClose={() => setPlayer(null)} />
      {toast.node}
    </AppContext.Provider>
  );
}
