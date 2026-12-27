import { useEffect, useRef, useState } from 'react';
import { BellRing, SkipForward, Undo2, X } from 'lucide-react';
import { useApp } from '../app-context';
import { draftPlayer, passPick } from '../actions';
import { undo } from '../store';
import { waitAdvice } from '../engine/insight';
import { Face, PosBadges, who } from '../ui/kit';
import type { Player } from '../engine/types';

/** Draft-day mode: one full screen with the clock, your next targets, quick search and the latest picks. */
export function DraftDay({ onClose }: { onClose: () => void }) {
  const { c, clockOverride, setClockOverride, toast, openPlayer } = useApp();
  const [q, setQ] = useState('');
  const box = useRef<HTMLInputElement>(null);
  const me = c.S.me, ct = c.clockTeam(clockOverride), mine = ct === me, n = c.S.draft.length;
  const away = c.nextMine();
  const done = c.S.order.length > 0 && n >= c.S.order.length;
  const targets = c.S.fav.map(id => c.byId[id]).filter(p => p && !c.owner(p)).slice(0, 4) as Player[];
  const ql = q.trim().toLowerCase();
  const hits = ql.length >= 2 ? c.avail().filter(p => (p.name + ' ' + p.c).toLowerCase().includes(ql)).sort((a, b) => a.score - b.score).slice(0, 6) : [];
  const recent = c.S.draft.map((d, i) => ({ ...d, k: i })).slice(-6).reverse();
  const take = (p: Player) => { draftPlayer(c, p.id, ct); setClockOverride(''); setQ(''); toast(`${p.name} to ${mine ? 'you' : ct}`); box.current?.focus(); };

  // Buzz once when your pick is two away and again when you're on the clock.
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (away !== last.current && (away === 2 || away === 0) && 'vibrate' in navigator) navigator.vibrate(away === 0 ? [200, 80, 200] : 150);
    last.current = away;
  }, [away]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);

  return (
    <div className="dday" role="dialog" aria-modal="true" aria-label="Draft day mode">
      <div className="dday-in">
        <div className="dday-top">
          <b className="dday-title">Draft day</b>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn small" onClick={() => { if (undo()) toast('Undone'); }}><Undo2 size={15} aria-hidden="true" />Undo</button>
            <button className="btn icon" onClick={onClose} aria-label="Close draft day mode"><X size={18} /></button>
          </div>
        </div>

        {done ? <p className="empty">The draft is done.</p> : <>
          <section className={'dday-clock' + (mine ? ' mine' : away != null && away <= 2 ? ' soon' : '')} aria-live="polite">
            <div className="tile-h">Pick {n + 1} · Round {Math.floor(n / 12) + 1}</div>
            <div className="dday-team">{mine ? 'You’re on the clock' : ct}</div>
            <div className="dday-away">{mine ? 'Make your pick' : away == null ? 'No picks left' : <><b>{away}</b> pick{away === 1 ? '' : 's'} till you</>}</div>
            {!mine && away != null && away <= 2 && <div className="dday-alert"><BellRing size={16} aria-hidden="true" /> Get ready: you’re {away === 1 ? 'next' : 'two away'}</div>}
            <button className="btn small glass" onClick={() => { passPick(ct); toast('Pick passed'); }}><SkipForward size={14} aria-hidden="true" />Pass this pick</button>
          </section>

          <label className="sr" htmlFor="dq">Find a player to draft</label>
          <input id="dq" ref={box} className="input dday-q" placeholder={`Type a name to draft for ${mine ? 'you' : ct}…`} value={q} onChange={e => setQ(e.target.value)} autoComplete="off" />
          {hits.length > 0 && <div className="dday-hits">{hits.map(p => (
            <button key={p.id} className="dday-hit" onClick={() => take(p)}><Face p={p} size="sm" /><span className="grow"><b>{p.name}</b><span className="sm m"> {who(p)}</span></span><PosBadges pos={p.pos} /><span className="num">{p.proj}</span><span className="tag info">Draft</span></button>
          ))}</div>}
          {ql.length >= 2 && !hits.length && <p className="m sm">No free agent matches “{q}”.</p>}

          <h3 className="dday-h">Your next targets</h3>
          {targets.length ? <div className="dday-targets">{targets.map((p, i) => {
            const w = waitAdvice(c, p);
            return (
              <article key={p.id} className={'dday-t' + (i === 0 ? ' first' : '')}>
                <button className="lk" onClick={() => openPlayer(p.id)} style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'center', minWidth: 0 }}>
                  <Face p={p} /><span style={{ minWidth: 0 }}><b className="dday-tn">{p.name}</b><span className="sm m" style={{ display: 'block' }}>{who(p)} · {p.proj} proj</span></span>
                </button>
                {w && <span className={'tag ' + (w.now ? 'hot' : 'ok')} title={w.text}>{w.short}</span>}
                <button className={'btn ' + (i === 0 ? 'pri' : '')} onClick={() => take(p)}>{mine ? 'Draft' : `Draft for ${ct}`}</button>
              </article>
            );
          })}</div> : <p className="m sm">Your shortlist is empty or all drafted. Star players to see them here.</p>}
        </>}

        <h3 className="dday-h">Latest picks</h3>
        {recent.length ? <div className="dday-recent">{recent.map(d => { const p = c.byId[d.id]; return (
          <div key={d.k} className="dday-r"><span className="num">#{d.k + 1}</span><span className="grow"><b>{p ? p.name : 'Pass'}</b> <span className="sm m">{d.team === me ? 'You' : d.team}</span></span>{p && <PosBadges pos={p.pos} />}</div>
        ); })}</div> : <p className="m sm">No picks yet.</p>}
      </div>
    </div>
  );
}
