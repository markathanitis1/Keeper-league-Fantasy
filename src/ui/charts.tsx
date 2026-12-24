import { useEffect, useRef, useState } from 'react';
import type { Step, Range, Pct, Window } from '../engine/insight';
import type { Player } from '../engine/types';
import { sgn } from '../engine/model';

/* ---------- why this number: a waterfall ---------- */
export function Waterfall({ steps }: { steps: Step[] }) {
  let run = 0;
  const rows = steps.map(s => {
    let a: number, b: number;
    if (s.kind === 'add') { a = run; b = run + s.v; run = b; } else { a = 0; b = s.v; run = s.v; }
    return { ...s, a: Math.min(a, b), b: Math.max(a, b) };
  });
  const max = Math.max(1, ...rows.map(r => r.b)) * 1.04;
  return (
    <div className="wf" role="table" aria-label="How the projection is built">
      {rows.map((r, i) => (
        <div key={i} role="row" className={'wf-row ' + r.kind}>
          <span role="cell" className="wf-l">{r.label}</span>
          <span role="cell" className="wf-t" aria-hidden="true">
            <i style={{ left: `${(r.a / max) * 100}%`, width: `${Math.max(0.6, ((r.b - r.a) / max) * 100)}%` }} className={r.kind === 'add' ? (r.v >= 0 ? 'pos' : 'neg') : r.kind} />
          </span>
          <b role="cell" className={r.kind === 'add' ? (r.v >= 0 ? 'up' : 'dn') : ''}>{r.kind === 'add' ? sgn(r.v) : r.v}</b>
        </div>
      ))}
    </div>
  );
}

/* ---------- floor to ceiling ---------- */
const SCALE = 130;
export function RangeBar({ p, r, compact }: { p: Player; r: Range; compact?: boolean }) {
  const x = (v: number) => `${Math.max(0, Math.min(100, (v / SCALE) * 100))}%`;
  return (
    <div className={'rng' + (compact ? ' compact' : '')}>
      <div className="rng-t" role="img" aria-label={`Likely range ${r.lo} to ${r.hi}, projection ${p.proj}`}>
        {[25, 50, 75, 100, 125].map(v => <span key={v} className="rng-g" style={{ left: x(v) }} />)}
        <span className="rng-b" style={{ left: x(r.lo), width: `calc(${x(r.hi)} - ${x(r.lo)})` }} />
        <span className="rng-m" style={{ left: x(p.proj) }} />
      </div>
      {!compact && <div className="rng-l"><span style={{ left: x(r.lo) }}>{r.lo}</span><span style={{ left: x(p.proj) }} className="mid">{p.proj}</span><span style={{ left: x(r.hi) }}>{r.hi}</span></div>}
    </div>
  );
}

/* ---------- scoring history ---------- */
export function FormBars({ p }: { p: Player }) {
  const items: [string, number | undefined, string][] = [
    ['2024', p.a24, 'season'], ['2025', p.a25, 'season'], ['2026', p.av, 'season'],
    ['1st half', p.h1, 'split'], ['2nd half', p.h2, 'split'], ['Last 10', p.l10, 'split'], ['Last 5', p.l5, 'split'], ['Last 3', p.l3, 'split'], ['Last game', p.l1, 'split']
  ];
  const have = items.filter(i => i[1] != null);
  if (have.length < 2) return <p className="m sm">Not enough AFL scores yet to chart.</p>;
  const max = Math.max(p.proj, ...have.map(i => i[1]!)) * 1.12;
  return (
    <div className="fb" role="table" aria-label="Scoring history">
      <div className="fb-plot">
        <span className="fb-ref" style={{ bottom: `${(p.proj / max) * 100}%` }}><em>2027 proj {p.proj}</em></span>
        {items.map(([l, v, k]) => (
          <div key={l} className={'fb-col ' + k} role="row" title={v != null ? `${l}: ${v}` : `${l}: no games`}>
            <b role="cell">{v != null ? Math.round(v) : ''}</b>
            <i style={{ height: v != null ? `${(v / max) * 100}%` : 0 }} aria-hidden="true" />
          </div>
        ))}
      </div>
      <div className="fb-x">{items.map(([l]) => <span key={l} role="cell">{l}</span>)}</div>
      <div className="fb-key"><span><i className="k1" />Season average</span><span><i className="k2" />2026 splits</span></div>
    </div>
  );
}

/* ---------- position percentiles ---------- */
export function PctBars({ rows }: { rows: Pct[] }) {
  return (
    <div className="pct">
      {rows.map(r => (
        <div key={r.k} className="pct-row">
          <span className="pct-l">{r.label}</span>
          <span className="pct-t" aria-hidden="true"><i style={{ width: `${Math.max(2, r.v)}%`, opacity: r.v < 0 ? 0 : 0.45 + (r.v / 100) * 0.55 }} /></span>
          <span className="pct-v">{r.v < 0 ? <span className="m">–</span> : <b>{r.v >= 90 ? 'Top ' + Math.max(1, 100 - r.v) + '%' : r.v + 'th'}</b>}<small>{r.raw}</small></span>
        </div>
      ))}
    </div>
  );
}

/* ---------- team windows: 2027 to 2029 ---------- */
export function WindowChart({ data, me }: { data: Window[]; me: string }) {
  const [hi, setHi] = useState<string>('');
  const [table, setTable] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [table]);
  const narrow = W < 520, H = narrow ? 260 : 320, L = 44, R = narrow ? 92 : 170, T = 16, B = 30;
  const all = data.flatMap(d => d.y), lo = Math.floor(Math.min(...all) / 50) * 50, top = Math.ceil(Math.max(...all) / 50) * 50;
  const x = (i: number) => L + (i * (W - L - R)) / 2, y = (v: number) => T + ((top - v) / (top - lo || 1)) * (H - T - B);
  const ticks: number[] = [];
  for (let v = lo; v <= top; v += 50) ticks.push(v);
  const focus = hi || me;
  const order = [...data].sort((a, b) => (a.t === focus ? 1 : 0) - (b.t === focus ? 1 : 0) || (a.t === me ? 1 : 0) - (b.t === me ? 1 : 0));
  const f = data.find(d => d.t === focus);
  return (
    <div>
      <div className="row" style={{ marginBottom: 8 }}>
        <label className="sr" htmlFor="win-team">Highlight a team</label>
        <select id="win-team" className="input" style={{ width: 'auto' }} value={hi} onChange={e => setHi(e.target.value)}>
          <option value="">Highlight a team…</option>{data.map(d => <option key={d.t} value={d.t}>{d.t}</option>)}
        </select>
        <span className="spacer" />
        <button className="btn small" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show as table'}</button>
      </div>
      {table ? (
        <div className="tbl-wrap"><table><thead><tr><th>Team</th><th className="r">2027</th><th className="r">2028</th><th className="r">2029</th><th className="r">Change</th></tr></thead>
          <tbody>{[...data].sort((a, b) => b.y[0] - a.y[0]).map(d => <tr key={d.t} className={d.t === me ? 'mine' : ''}><td>{d.t}</td>{d.y.map((v, i) => <td key={i} className="r num">{Math.round(v)}</td>)}<td className={'r ' + (d.y[2] >= d.y[0] ? 'up' : 'dn')}>{sgn(Math.round(d.y[2] - d.y[0]))}</td></tr>)}</tbody></table></div>
      ) : (
        <div ref={box}><svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="win" role="img" aria-label="Projected best 22 for each team, 2027 to 2029" onMouseLeave={() => setHi('')}>
          {ticks.map(v => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="gl" /><text x={L - 8} y={y(v) + 4} className="ax" textAnchor="end">{v}</text></g>)}
          {[2027, 2028, 2029].map((yr, i) => <text key={yr} x={x(i)} y={H - 8} className="ax" textAnchor="middle">{yr}</text>)}
          {order.map(d => {
            const isF = d.t === focus, isMe = d.t === me, pts = d.y.map((v, i) => `${x(i)},${y(v)}`).join(' ');
            return (
              <g key={d.t} className={'wl' + (isMe ? ' me' : '') + (isF ? ' f' : '')} onMouseEnter={() => setHi(d.t)}>
                <polyline points={pts} className="hit" />
                <polyline points={pts} className="ln" />
                {(isF || isMe) && d.y.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={isF ? 5 : 4} className="dt" />)}
                {(isF || isMe) && <text x={x(2) + 10} y={y(d.y[2]) + 4} className="lab">{(isMe ? 'You' : d.t.length > (narrow ? 8 : 18) ? d.t.slice(0, narrow ? 7 : 17) + '…' : d.t) + ' ' + Math.round(d.y[2])}</text>}
              </g>
            );
          })}
        </svg></div>
      )}
      {f && !table && <p className="note">{f.t === me ? 'You' : f.t}: {Math.round(f.y[0])} in 2027 → {Math.round(f.y[2])} by 2029 ({sgn(Math.round(f.y[2] - f.y[0]))}). Best 22 age {f.age22}. Hover or pick a team to compare.</p>}
    </div>
  );
}

/* ---------- position strength heatmap ---------- */
export function Heat({ data, me }: { data: Window[]; me: string }) {
  const cols = ['DEF', 'MID', 'RUC', 'FWD'] as const;
  const rank = (k: (typeof cols)[number], t: string) => [...data].sort((a, b) => b.line[k] - a.line[k]).findIndex(d => d.t === t) + 1;
  const sorted = [...data].sort((a, b) => b.y[0] - a.y[0]);
  return (
    <div className="tbl-wrap heat">
      <table>
        <thead><tr><th>Team</th>{cols.map(c => <th key={c} className="r">{c}</th>)}<th className="r">Age (22)</th></tr></thead>
        <tbody>{sorted.map(d => (
          <tr key={d.t} className={d.t === me ? 'mine' : ''}>
            <td>{d.t === me ? <b style={{ color: 'var(--hi)' }}>You</b> : d.t}</td>
            {cols.map(c => { const r = rank(c, d.t); return <td key={c} className="r hc" style={{ ['--h' as string]: String((13 - r) / 12) }} title={`${Math.round(d.line[c])} points, ${r} of ${data.length}`}><b>{r}</b><small>{Math.round(d.line[c])}</small></td>; })}
            <td className="r">{d.age22}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
