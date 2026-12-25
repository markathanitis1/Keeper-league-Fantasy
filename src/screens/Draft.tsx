import { isBreakout } from '../engine/model';
import { useMemo, useState } from 'react';
import { Search, SkipForward } from 'lucide-react';
import { useApp } from '../app-context';
import { crossCheck, recommend, type XRow } from '../engine/analysis';
import { draftPlayer, passPick } from '../actions';
import { Face, PlayerTags, PosBadges, Seg, StarBtn, posColour, who } from '../ui/kit';
import { DraftGrid, Tiers } from './DraftViews';
import { goneBeforeMine, myPickPlan } from '../engine/insight';
import type { Player } from '../engine/types';

type Tab = 'board' | 'tiers' | 'grid' | 'check' | 'log';
type PosF = 'ALL' | 'DEF' | 'MID' | 'RUC' | 'FWD';
type Sort = 'dr' | 'proj' | 'kv' | 'er' | 'cr' | 'kr' | 'a';

export function Draft() {
  const { c, clockOverride, setClockOverride, toast, openPlayer } = useApp();
  const [tab, setTab] = useState<Tab>('board');
  const me = c.S.me, ct = c.clockTeam(clockOverride), mine = ct === me;
  const n = c.S.draft.length, done = c.S.order.length > 0 && n >= c.S.order.length;
  const { recs, avgAge, note } = recommend(c, me || ct);
  const draft = (p: Player) => { draftPlayer(c, p.id, ct); setClockOverride(''); toast(`${p.name} to ${ct === me ? 'you' : ct}`); };
  const upNext = c.S.order.slice(n, n + 10).map((t, i) => ({ k: n + i, t }));
  const full = c.spots(ct) === 0;

  return (
    <div className="split">
      <div className="stack">
        {!done && (
          <section className={'clockcard' + (mine ? ' mine' : '')} aria-label="On the clock">
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="kicker">Pick {n + 1} · Round {Math.floor(n / 12) + 1} · On the clock</div>
                <div className="team">{mine ? 'You’re on the clock' : ct}</div>
                <p className="m">{mine ? `Best 22 now ${Math.round(c.teamLineup(me).total)} · list age ${avgAge.toFixed(1)} · ${c.spots(me)} spots to fill` : `${c.coach[ct] ? 'Coach ' + c.coach[ct] + ' · ' : ''}${c.spots(ct)} spots to fill · ${c.picksLeft(ct)} picks left`}</p>
                {full && <p className="tag hot" style={{ marginTop: 8 }}>{ct} has a full list: this pick is spare. Pass it or record a trade.</p>}
              </div>
              <div className="row">
                {!c.S.order.length && (
                  <label className="fld" style={{ minWidth: 180 }}>Team picking
                    <select className="input" value={ct} onChange={e => setClockOverride(e.target.value)}>{c.TEAMS.map(t => <option key={t}>{t}</option>)}</select>
                  </label>
                )}
                <button className="btn" onClick={() => { passPick(ct); toast('Pick passed'); }}><SkipForward size={16} aria-hidden="true" />Pass</button>
              </div>
            </div>
          </section>
        )}

        {!done && (
          <section aria-labelledby="recs-h">
            <div className="section-h"><div><h2 id="recs-h">Best picks {mine || !me ? 'now' : 'for you'}</h2><p className="sm">{note}</p></div></div>
            <div className="recs">
              {recs.map(({ p, fills, gone }, i) => (
                <article key={p.id} className={'rec' + (i ? '' : ' best')}>
                  <div className="top-row">
                    <Face p={p} />
                    <div style={{ minWidth: 0 }}>
                      <div className="sm m">{i ? `Option ${i + 1}` : 'Top pick'} · {who(p)}</div>
                      <h3><button style={{ all: 'unset', cursor: 'pointer' }} onClick={() => openPlayer(p.id)}>{p.name}</button></h3>
                    </div>
                    <span style={{ position: 'absolute', top: 6, right: 6 }}><StarBtn id={p.id} name={p.name} /></span>
                  </div>
                  <div className="nums"><span className="big">{p.proj}</span><span className="m sm">2027 proj<br />KV {p.kv}</span><span className="spacer" /><PosBadges pos={p.pos} /></div>
                  <div className="tags">
                    {fills && <span className="tag ok">Fills {fills}</span>}
                    {gone === true && <span className="tag hot">Likely gone before your pick</span>}
                    {gone === false && <span className="tag ok">Should reach you</span>}
                  </div>
                  <PlayerTags p={p} max={3} />
                  <button className={'btn ' + (i ? '' : 'pri')} onClick={() => draft(p)}>{mine ? 'Draft him' : `Draft for ${ct}`}</button>
                </article>
              ))}
            </div>
          </section>
        )}

        <section aria-label="Players">
          <div className="section-h">
            <Seg label="View" value={tab} onChange={setTab} options={[['board', 'Player board'], ['tiers', 'Tiers'], ['grid', 'Draft grid'], ['check', 'Cross-check'], ['log', `Log (${n})`]]} />
            <span className="m sm">{c.avail().length} free agents · {c.TEAMS.reduce((s, t) => s + c.spots(t), 0)} list spots to fill</span>
          </div>
          {tab === 'board' && <Board onDraft={draft} canDraft={!done} />}
          {tab === 'tiers' && <Tiers onDraft={draft} />}
          {tab === 'grid' && <DraftGrid />}
          {tab === 'check' && <Check />}
          {tab === 'log' && <Log />}
        </section>
      </div>

      <aside className="stack" aria-label="Draft order">
        <div className="card">
          <div className="card-h"><h3>Up next</h3></div>
          <div className="list">
            {upNext.length ? upNext.map(({ k, t }) => (
              <div key={k} className="li" style={t === me ? { color: 'var(--hi)', fontWeight: 700 } : undefined}>
                <span className="num" style={{ width: 34 }}>#{k + 1}</span><span className="grow name">{t === me ? 'You' : t}</span><span className="sm m">R{Math.floor(k / 12) + 1}</span>
              </div>
            )) : <p className="m">No picks left.</p>}
          </div>
        </div>
        <div className="card">
          <div className="card-h"><h3>Your pick plan</h3><p>{c.myPicks().length} picks for {c.spots(me)} spots{c.myPicks().length > c.spots(me) ? `: ${c.myPicks().length - c.spots(me)} spare to trade` : ''}. Who the mock expects at each.</p></div>
          <AsidePlan />
          <button className="btn small" style={{ marginTop: 10 }} onClick={() => setTab('grid')}>See the full draft grid</button>
        </div>
        <div className="card">
          <div className="card-h"><h3>Latest picks</h3></div>
          <LogList limit={8} />
        </div>
      </aside>
    </div>
  );
}

function Board({ onDraft, canDraft }: { onDraft: (p: Player) => void; canDraft: boolean }) {
  const { c, openPlayer } = useApp();
  const [q, setQ] = useState('');
  const [pos, setPos] = useState<PosF>('ALL');
  const [sort, setSort] = useState<Sort>('dr');
  const [only, setOnly] = useState<'all' | 'fav' | 'draftees' | 'rl' | 'young' | 'gone' | 'brk' | 'steady'>('all');
  const [view, setView] = useState<'list' | 'cards'>(() => (matchMedia('(max-width: 760px)').matches ? 'cards' : 'list'));
  const { gone: goneSet } = useMemo(() => goneBeforeMine(c), [c]);
  const ar = useMemo(() => { const m: Record<string, number> = {}; [...c.avail()].sort((a, b) => a.score - b.score).forEach((p, i) => (m[p.id] = i + 1)); return m; }, [c]);
  const draftedIds = useMemo(() => new Set(c.S.draft.map(d => d.id)), [c]);
  const key: Record<Sort, (p: Player) => number> = { dr: p => p.dr, proj: p => -p.proj, kv: p => -p.kv, er: p => p.er ?? 999, cr: p => p.cr ?? 999, kr: p => p.kr ?? 999, a: p => p.a };
  const ql = q.trim().toLowerCase();
  const rows = c.P.filter(p => (only === 'gone' ? draftedIds.has(p.id) : !c.owner(p)) && (pos === 'ALL' || p.pos.includes(pos)) && (only !== 'fav' || c.S.fav.includes(p.id)) && (only !== 'draftees' || p.dp) && (only !== 'rl' || p.rl) && (only !== 'young' || p.a <= 21) && (only !== 'brk' || isBreakout(p)) && (only !== 'steady' || (p.risk <= 0.15 && (p.cg ?? 0) >= 20)) && (!ql || (p.name + ' ' + p.c).toLowerCase().includes(ql))).sort((a, b) => key[sort](a) - key[sort](b));
  const shown = rows.slice(0, 120);
  return (
    <>
      <div className="board-tools">
        <label className="sr" htmlFor="q">Search players</label>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 12, color: 'var(--mute)' }} />
          <input id="q" className="input" style={{ paddingLeft: 36 }} placeholder="Search player or club" value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <Seg label="Position" value={pos} onChange={setPos} options={[['ALL', 'All'], ['DEF', 'DEF'], ['MID', 'MID'], ['RUC', 'RUC'], ['FWD', 'FWD']]} />
        <select className="input" style={{ width: 'auto' }} aria-label="Show" value={only} onChange={e => setOnly(e.target.value as typeof only)}>
          <option value="all">All free agents</option><option value="fav">My shortlist</option><option value="brk">Breakouts (3rd–4th year)</option><option value="steady">Steady scorers</option><option value="draftees">2026 draftees</option><option value="rl">Rookie-list eligible</option><option value="young">21 and under</option><option value="gone">Already drafted</option>
        </select>
        <select className="input" style={{ width: 'auto' }} aria-label="Sort by" value={sort} onChange={e => setSort(e.target.value as Sort)}>
          <option value="dr">Sort: draft rank</option><option value="proj">Sort: 2027 projection</option><option value="kv">Sort: keeper value</option><option value="er">Sort: expert rank</option><option value="cr">Sort: community rank</option><option value="kr">Sort: personal rank</option><option value="a">Sort: youngest</option>
        </select>
        <Seg label="Layout" value={view} onChange={setView} options={[['list', 'List'], ['cards', 'Cards']]} />
      </div>
      {view === 'cards' ? (
        <div className="board-card-grid" role="list">
          {shown.map(p => {
            const o = c.owner(p), g = goneSet.has(p.id);
            return (
              <article key={p.id} role="listitem" className="pcard" style={{ ['--pc' as string]: posColour(p) }} onClick={() => openPlayer(p.id)}>
                <span className="rk" aria-label={`Rank ${ar[p.id] ?? ''}`}>{ar[p.id] ?? ''}</span>
                <div className="top-row"><Face p={p} /><div style={{ minWidth: 0 }}><div className="nm">{p.name}</div><div className="sm m">{who(p)}</div></div></div>
                <div className="row" style={{ gap: 10, alignItems: 'baseline' }}><span className="big" style={{ fontSize: 30 }}>{p.proj}</span><span className="sm m">proj · KV <b className={p.kv >= 0 ? 'up' : 'dn'}>{p.kv}</b></span><span className="spacer" /><PosBadges pos={p.pos} /></div>
                {g && !o && <span className="status gone">Likely gone before your pick</span>}
                <PlayerTags p={p} max={3} />
                <div className="row" style={{ marginTop: 'auto', gap: 6 }}>
                  {o ? <span className="sm m">{o}</span> : canDraft && <button className="btn small" onClick={e => { e.stopPropagation(); onDraft(p); }}>Draft</button>}
                  <span className="spacer" /><StarBtn id={p.id} name={p.name} />
                </div>
              </article>
            );
          })}
          {!shown.length && <p className="empty">No players match.</p>}
        </div>
      ) : (
      <div className="card" style={{ padding: 0 }}>
        <div className="prow prow-h" aria-hidden="true"><span>Rank</span><span /><span>Player</span><span>2027</span><span>KV</span><span>Expert / Comm / Pers</span><span /></div>
        <div role="list">
          {shown.map(p => {
            const o = c.owner(p);
            return (
              <div key={p.id} role="listitem" className="prow click" data-pos style={{ ['--pc' as string]: posColour(p) }} onClick={() => openPlayer(p.id)}>
                <span className="rk">{ar[p.id] ?? '–'}</span>
                <Face p={p} />
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}><button className="nm" style={{ all: 'unset', cursor: 'pointer', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} onClick={e => { e.stopPropagation(); openPlayer(p.id); }}>{p.name}</button><PosBadges pos={p.pos} /></div>
                  <div className="sm m" style={{ marginBottom: 3 }}>{who(p)}{p.av != null ? ` · 2026 avg ${p.av} (${p.g ?? 0})` : ''}{goneSet.has(p.id) && !o ? <span className="status gone" style={{ marginLeft: 8 }}>gone before your pick</span> : null}</div>
                  <PlayerTags p={p} max={3} />
                </div>
                <span className="proj">{p.proj}</span>
                <span className={'kv ' + (p.kv >= 0 ? 'up' : 'dn')}>{p.kv}</span>
                <span className="srcs">E {p.er ?? '–'} · C {p.cr ?? '–'}<br />P {p.kr ?? '–'}</span>
                <span className="row" style={{ justifyContent: 'flex-end', gap: 2, flexWrap: 'nowrap' }}>{o ? <span className="sm m">{o}</span> : canDraft && <button className="btn small" onClick={e => { e.stopPropagation(); onDraft(p); }}>Draft</button>}<StarBtn id={p.id} name={p.name} /></span>
              </div>
            );
          })}
          {!shown.length && <p className="empty">No players match.</p>}
        </div>
      </div>
      )}
      <p className="note" style={{ marginTop: 10 }}>{rows.length > 120 ? `Showing 120 of ${rows.length}. Search or filter to narrow. ` : ''}Rank is the draft rank among players still available. Tap a player for every number, his profile and your own call on him.</p>
    </>
  );
}

function Check() {
  const { c, openPlayer } = useApp();
  const x = useMemo(() => crossCheck(c), [c]);
  const row = (r: XRow, extra: string) => (
    <div key={r.p.id} className="li click" onClick={() => openPlayer(r.p.id)}>
      <Face p={r.p} size="sm" />
      <div className="grow"><div className="name">{r.p.name}</div><div className="sub">Ours {r.r.ours ?? '–'} · Expert {r.r.exp ?? '–'} · Comm {r.r.com ?? '–'} · Personal {r.r.per ?? '–'}</div></div>
      <span className="sm m">{extra}</span>
    </div>
  );
  const box = (t: string, d: string, items: XRow[], f: (r: XRow) => string) => (
    <div className="card"><div className="card-h"><h3>{t}</h3><p>{d}</p></div><div className="list">{items.length ? items.map(r => row(r, f(r))) : <p className="m">None right now.</p>}</div></div>
  );
  return (
    <div className="grid g2">
      {box('Safe picks: everyone agrees', 'Top 60 on all four lists. Low risk at your pick.', x.consensus, r => '#' + r.p.dr)}
      {box('Rankings rate him, our numbers don’t', 'The lists see something 2026 scores don’t: role change, injury year, youth. Check the news.', x.theyLove, r => `${(r.u / r.m).toFixed(1)}× lower`)}
      {box('Our numbers rate him, rankings don’t', 'Value picks, often older or role-driven. Good targets when contending.', x.weLove, r => `${(r.m / r.u).toFixed(1)}× higher`)}
      {box('Experts split', 'One list has him high, another low. Highest risk, highest reward.', x.split, r => `${r.lo}–${r.hi}`)}
      <div className="card"><div className="card-h"><h3>Position differs between sources</h3><p>The app uses the league site’s position, which is what counts in your league.</p></div>
        <div className="list">{x.posDiff.length ? x.posDiff.map(p => <div key={p.id} className="li click" onClick={() => openPlayer(p.id)}><div className="grow"><div className="name">{p.name}</div><div className="sub">{p.c}</div></div><span className="sm m">Site {p.p} · Rankings {p.kpos}</span></div>) : <p className="m">None.</p>}</div>
      </div>
    </div>
  );
}

function LogList({ limit }: { limit?: number }) {
  const { c, openPlayer } = useApp();
  const items = c.S.draft.map((d, i) => ({ ...d, i })).reverse().slice(0, limit ?? 999);
  if (!items.length) return <p className="m sm">No picks yet. Press Draft on a player to give him to the team on the clock.</p>;
  return (
    <div className="list">
      {items.map(d => {
        const p = c.byId[d.id];
        return (
          <div key={d.i} className={'li' + (p ? ' click' : '')} onClick={p ? () => openPlayer(p.id) : undefined}>
            <span className="num" style={{ width: 34 }}>#{d.i + 1}</span>
            <div className="grow"><div className="name">{p ? p.name : 'Passed'}</div><div className="sub">{d.team === c.S.me ? 'You' : d.team}</div></div>
            {p && <span className="num">{p.proj}</span>}
          </div>
        );
      })}
    </div>
  );
}
function Log() { return <div className="card"><LogList /></div>; }

function AsidePlan() {
  const { c, openPlayer } = useApp();
  const plan = myPickPlan(c).slice(0, 6);
  if (!plan.length) return <p className="m sm">No picks left.</p>;
  return (
    <div className="list">
      {plan.map(x => (
        <div key={x.k} className={'li' + (x.p ? ' click' : '')} onClick={x.p ? () => openPlayer(x.p!.id) : undefined}>
          <span className="num" style={{ width: 38, color: 'var(--hi)' }}>#{x.k + 1}</span>
          {x.p ? <Face p={x.p} size="sm" /> : null}
          <div className="grow"><div className="name">{x.p ? x.p.name : 'Spare pick'}</div><div className="sub">{x.p ? `${x.p.p} · ${x.p.proj} proj` : 'List full: trade it'}</div></div>
        </div>
      ))}
    </div>
  );
}
