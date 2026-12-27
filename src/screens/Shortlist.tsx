import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Columns3, Star } from 'lucide-react';
import { useApp } from '../app-context';
import { draftPlayer, moveFav, toggleCmp, toggleFav } from '../actions';
import { availRank, range, waitAdvice } from '../engine/insight';
import { availability } from '../ui/status';
import { Face, PlayerTags, PosBadges, Seg, StarBtn, posColour } from '../ui/kit';
import { RangeBar } from '../ui/charts';
import type { Player } from '../engine/types';

type PosF = 'ALL' | 'DEF' | 'MID' | 'RUC' | 'FWD';

export function Shortlist() {
  const { c, openPlayer, toast, go, clockOverride } = useApp();
  const [pos, setPos] = useState<PosF>('ALL');
  const [hideGone, setHideGone] = useState(false);
  const ct = c.clockTeam(clockOverride), mineNow = ct === c.S.me;
  const all = c.S.fav.map(id => c.byId[id]).filter(Boolean) as Player[];
  const rows = useMemo(() => all.map(p => ({ p, a: availability(c, p), r: range(p) })), [c, all]);
  const shown = rows.filter(x => (pos === 'ALL' || x.p.pos.includes(pos)) && (!hideGone || x.a.cls !== 'taken'));
  const live = rows.filter(x => x.a.cls !== 'taken');
  const best = live.find(x => x.a.cls !== 'gone');
  const next = c.nextMine();

  if (!all.length) return (
    <div className="card empty" style={{ padding: 40 }}>
      <Star size={40} aria-hidden="true" style={{ color: 'var(--hi)' }} />
      <h2 style={{ margin: '12px 0 6px' }}>Your shortlist is empty</h2>
      <p className="m" style={{ maxWidth: '46ch', margin: '0 auto 16px' }}>Tap the star on any player in the draft room, tiers or a player card. Your shortlist keeps them in your order and tells you who’ll still be there at your pick.</p>
      <button className="btn pri" onClick={() => go('draft')}>Go to the draft room</button>
    </div>
  );

  return (
    <div className="stack">
      {best && (
        <section className={'clockcard' + (mineNow ? ' mine' : '')}>
          <div className="hero-next">
            <Face p={best.p} size="lg" />
            <div style={{ minWidth: 0 }}>
              <div className="kicker">{mineNow ? 'You’re on the clock: your top shortlisted player' : next != null ? `Your next pick: in ${next} pick${next === 1 ? '' : 's'}` : 'Top of your shortlist'}</div>
              <div className="team" style={{ fontSize: 30 }}>{best.p.name}</div>
              <div className="row" style={{ gap: 8 }}><PosBadges pos={best.p.pos} /><span className="m sm">{best.p.c} · {best.p.a} · proj {best.p.proj} · KV {best.p.kv}</span><span className={'status ' + best.a.cls}>{best.a.text}</span></div>
            </div>
            <div className="row">
              <button className="btn" onClick={() => openPlayer(best.p.id)}>Profile</button>
              <button className={'btn ' + (mineNow ? 'pri' : '')} onClick={() => { draftPlayer(c, best.p.id, ct); toast(`${best.p.name} to ${mineNow ? 'you' : ct}`); }}>{mineNow ? 'Draft him' : `Draft for ${ct}`}</button>
            </div>
          </div>
        </section>
      )}

      {!best && live.length > 0 && <div className="card" style={{ borderColor: 'var(--bad)' }}><b>Every player left on your shortlist is likely gone before your next pick.</b> <span className="m">Star a few more from the board or tiers so you have a backup.</span></div>}
      <div className="grid g4">
        <div className="kpi"><b>{all.length}</b><span>Players shortlisted</span></div>
        <div className="kpi"><b className="up">{live.filter(x => x.a.cls === 'ok').length}</b><span>Should reach your next pick</span></div>
        <div className="kpi"><b style={{ color: 'var(--hi)' }}>{live.filter(x => x.a.cls === 'risk').length}</b><span>At risk soon after</span></div>
        <div className="kpi"><b className="dn">{live.filter(x => x.a.cls === 'gone').length}</b><span>Likely gone before your pick</span></div>
      </div>

      <section>
        <div className="section-h">
          <div><h2>Your shortlist</h2><p>Ranked by when to take each player (your target pick is on each row). Use the arrows to change the order. Availability comes from the mock draft and updates after every pick.</p></div>
          <div className="row">
            <Seg label="Position" value={pos} onChange={setPos} options={[['ALL', 'All'], ['DEF', 'DEF'], ['MID', 'MID'], ['RUC', 'RUC'], ['FWD', 'FWD']]} />
            <label className="chk"><input type="checkbox" checked={hideGone} onChange={e => setHideGone(e.target.checked)} /> Hide drafted</label>
            <button className="btn" onClick={() => go('compare')} disabled={!c.S.cmp.length}><Columns3 size={16} aria-hidden="true" />Compare ({c.S.cmp.length})</button>
          </div>
        </div>
        <div className="card" style={{ padding: 0 }}>
          {shown.map(({ p, a, r }) => {
            const i = c.S.fav.indexOf(p.id);
            return (
              <div key={p.id} className={'sl-row' + (a.cls === 'taken' ? ' gone' : '')} style={{ ['--pc' as string]: posColour(p) }}>
                <div className="order">
                  <button aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => moveFav(p.id, -1)}><ChevronUp size={16} /></button>
                  <span>{i + 1}</span>
                  <button aria-label={`Move ${p.name} down`} disabled={i === c.S.fav.length - 1} onClick={() => moveFav(p.id, 1)}><ChevronDown size={16} /></button>
                </div>
                <Face p={p} />
                <div style={{ minWidth: 0 }} className="click" onClick={() => openPlayer(p.id)}>
                  <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</b><PosBadges pos={p.pos} /></div>
                  <div className="sm m">{p.c} · {p.a}yo · KV {p.kv}{availRank(c, p) ? ` · board rank ${availRank(c, p)}` : ''}</div>
                  <div className="row" style={{ marginTop: 3, gap: 6 }}>{c.S.tgt?.[p.id] && <span className="tag tgt">Target: {c.S.tgt[p.id]}</span>}{(() => { const w = waitAdvice(c, p); return w && <span className={'tag ' + (w.now ? 'hot' : 'ok')} title={w.text}>{w.short}</span>; })()}<span className={'status ' + a.cls}>{a.text}</span></div>
                  <div style={{ marginTop: 4 }}><PlayerTags p={p} max={2} /></div>
                </div>
                <div className="rng-cell"><RangeBar p={p} r={r} compact /><div className="sm m">{r.label} · {r.lo}–{r.hi}</div></div>
                <span className="num" style={{ fontSize: 24, textAlign: 'right' }}>{p.proj}</span>
                <div className="row acts" style={{ gap: 4, flexWrap: 'nowrap' }}>
                  <button className="btn small" aria-pressed={c.S.cmp.includes(p.id)} onClick={() => toggleCmp(p.id)} title="Add to compare">{c.S.cmp.includes(p.id) ? '✓ Compare' : 'Compare'}</button>
                  {!c.owner(p) && <button className="btn small" onClick={() => { draftPlayer(c, p.id, ct); toast(`${p.name} to ${mineNow ? 'you' : ct}`); }}>Draft</button>}
                  <StarBtn id={p.id} name={p.name} />
                </div>
              </div>
            );
          })}
          {!shown.length && <p className="empty">No shortlisted players match.</p>}
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn small ghost" onClick={() => { all.filter(p => c.owner(p)).forEach(p => toggleFav(p.id)); toast('Drafted players removed'); }}>Remove drafted players</button>
        </div>
      </section>
    </div>
  );
}
