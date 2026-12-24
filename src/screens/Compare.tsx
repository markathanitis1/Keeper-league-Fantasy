import { useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../app-context';
import { toggleCmp } from '../actions';
import { availRank, percentiles, predictedPick, range } from '../engine/insight';
import { Face, PosBadges, StarBtn } from '../ui/kit';
import { RangeBar } from '../ui/charts';
import type { Player } from '../engine/types';

type Row = { label: string; get: (p: Player) => number | null | undefined; fmt?: (v: number, p: Player) => ReactNode; low?: boolean };

export function Compare() {
  const { c, openPlayer } = useApp();
  const [q, setQ] = useState('');
  const ps = c.S.cmp.map(id => c.byId[id]).filter(Boolean) as Player[];
  const add = () => { const p = c.P.find(x => x.name.toLowerCase() === q.trim().toLowerCase()); if (p && !c.S.cmp.includes(p.id)) { toggleCmp(p.id); setQ(''); } };

  const sections: [string, Row[]][] = [
    ['The numbers that matter', [
      { label: '2027 projection', get: p => p.proj },
      { label: 'Keeper value', get: p => p.kv },
      { label: 'Board rank', get: p => availRank(c, p), low: true },
      { label: '2028 / 2029', get: p => p.y[2], fmt: (_v, p) => `${Math.round(p.y[1])} / ${Math.round(p.y[2])}` }
    ]],
    ['Form', [
      { label: '2026 average', get: p => p.av },
      { label: 'Last 5', get: p => p.l5 },
      { label: 'Last 3', get: p => p.l3 },
      { label: '2nd half 2026', get: p => p.h2 },
      { label: '2025 average', get: p => p.a25 },
      { label: '2024 average', get: p => p.a24 }
    ]],
    ['Role and durability', [
      { label: '2026 games', get: p => p.g },
      { label: 'Time on ground', get: p => p.tog, fmt: v => v + '%' },
      { label: 'Centre bounces (last 6)', get: p => p.cba6, fmt: v => Math.round(v) + '%' },
      { label: 'Kick-ins (last 6)', get: p => p.ki6 },
      { label: 'Career games', get: p => p.cg }
    ]],
    ['Rankings', [
      { label: 'Expert', get: p => p.er, low: true },
      { label: 'Community', get: p => p.cr, low: true },
      { label: 'Personal', get: p => p.kr, low: true },
      { label: 'Age', get: p => p.a, low: true }
    ]]
  ];

  const bestOf = (r: Row) => {
    const vs = ps.map(p => r.get(p)).filter((v): v is number => v != null);
    if (vs.length < 2 || vs.every(v => v === vs[0])) return null;
    return r.low ? Math.min(...vs) : Math.max(...vs);
  };

  return (
    <div className="stack">
      <div className="section-h">
        <div><h2>Compare players</h2><p>Up to three side by side. The better number in each row is marked ▲. Add players here, or with Compare on a player card or your shortlist.</p></div>
      </div>
      <div className="row card" style={{ flexWrap: 'nowrap' }}>
        <label className="sr" htmlFor="cmp-in">Add a player</label>
        <input id="cmp-in" className="input" list="cmp-dl" placeholder={ps.length >= 3 ? 'Three players max: remove one to add another' : 'Type a player’s name…'} value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} />
        <datalist id="cmp-dl">{c.P.filter(p => p.proj > 30 || p.dp).map(p => <option key={p.id} value={p.name}>{p.c} {p.p}</option>)}</datalist>
        <button className="btn pri" onClick={add}>Add</button>
      </div>
      {ps.length === 0 ? <p className="empty card">Add two or three players to compare them.</p> : (
        <div className="tbl-wrap">
          <div className="cmp" style={{ ['--n' as string]: String(ps.length) }}>
            <div className="lbl head" />
            {ps.map(p => {
              const pp = predictedPick(c, p), o = c.owner(p);
              return (
                <div key={p.id} className="head">
                  <div className="row" style={{ gap: 8, width: '100%', flexWrap: 'nowrap' }}>
                    <Face p={p} />
                    <span className="spacer" />
                    <StarBtn id={p.id} name={p.name} />
                    <button className="btn icon ghost" aria-label={`Remove ${p.name}`} onClick={() => toggleCmp(p.id)}><X size={16} /></button>
                  </div>
                  <button style={{ all: 'unset', cursor: 'pointer', font: '700 19px/1.1 var(--disp)' }} onClick={() => openPlayer(p.id)}>{p.name}</button>
                  <div className="row" style={{ gap: 6 }}><PosBadges pos={p.pos} /><span className="sm m">{p.c}</span></div>
                  <span className="sm m">{o ? (o === c.S.me ? 'On your list' : o) : pp ? `Mock pick #${pp.k + 1}` : 'Free agent'}</span>
                </div>
              );
            })}
            <div className="lbl">Likely range</div>
            {ps.map(p => { const r = range(p); return <div key={p.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 2 }}><RangeBar p={p} r={r} compact /><span className="sm m">{r.label}: {r.lo}–{r.hi}</span></div>; })}
            {sections.map(([t, rows]) => [
              <div key={t} className="sec">{t}</div>,
              ...rows.flatMap(r => {
                const b = bestOf(r);
                return [<div key={r.label} className="lbl">{r.label}</div>, ...ps.map(p => { const v = r.get(p); return <div key={p.id + r.label}><span className={'v' + (b != null && v === b ? ' best' : '')}>{v == null ? <span className="m">–</span> : r.fmt ? r.fmt(v, p) : v}</span></div>; })];
              })
            ])}
            <div className="sec">Against his position</div>
            {['2027 scoring', 'Recent form', 'Durability', 'Keeper value', 'Youth'].map(lbl => {
              const vals = ps.map(p => percentiles(c, p).rows.find(r => r.label === lbl)?.v ?? -1), b = Math.max(...vals), tie = vals.every(v => v === vals[0]);
              return [<div key={lbl} className="lbl">{lbl}</div>, ...ps.map((p, i) => <div key={p.id + lbl}><span className={'v' + (ps.length > 1 && !tie && vals[i] === b && b >= 0 ? ' best' : '')}>{vals[i] < 0 ? '–' : vals[i] + 'th'}</span>{vals[i] >= 0 && <span className="sm m">percentile</span>}</div>)];
            })}
          </div>
        </div>
      )}
      {ps.length >= 2 && <Verdict ps={ps} />}
    </div>
  );
}

function Verdict({ ps }: { ps: Player[] }) {
  const now = [...ps].sort((a, b) => b.proj - a.proj)[0], later = [...ps].sort((a, b) => b.kv - a.kv)[0], safe = [...ps].sort((a, b) => { const ra = range(a), rb = range(b); return (ra.hi - ra.lo) - (rb.hi - rb.lo); })[0];
  return (
    <div className="card">
      <h3 style={{ marginBottom: 8 }}>Quick read</h3>
      <ul className="ul">
        <li><b style={{ color: 'var(--ink)' }}>{now.name}</b> scores most in 2027 ({now.proj}).</li>
        <li><b style={{ color: 'var(--ink)' }}>{later.name}</b> has the most keeper value ({later.kv}), the best mix of now and the next two years for your strategy.</li>
        <li><b style={{ color: 'var(--ink)' }}>{safe.name}</b> is the safest bet, with the narrowest range.</li>
        {ps.some(p => p.pos.includes('FWD')) && <li>Forwards are scarce in your league, so a forward close on numbers is usually the better pick.</li>}
      </ul>
    </div>
  );
}
