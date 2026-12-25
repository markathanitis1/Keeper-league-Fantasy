import { useMemo, useState } from 'react';
import { useApp } from '../app-context';
import { ord, scouting } from '../engine/analysis';
import { LINES } from '../engine/types';
import { Bar } from '../ui/kit';
import { Heat, WindowChart } from '../ui/charts';
import { windows } from '../engine/insight';

export function Teams() {
  const { c, openPlayer } = useApp();
  const data = useMemo(() => scouting(c), [c]);
  const win = useMemo(() => windows(c), [c]);
  const ages = [...win].sort((a, b) => a.age22 - b.age22), amin = Math.min(...ages.map(a => a.age22)) - 1, amax = Math.max(...ages.map(a => a.age22));
  const [openT, setOpenT] = useState<string | null>(null);
  const max = Math.max(...data.map(d => d.total)), min = Math.min(...data.map(d => d.total)) * 0.9;
  return (
    <div className="stack">
      <div className="section-h"><div><h2>Every team, scouted</h2><p>Strengths and weaknesses rank each team’s starters at every line against the other 11. Likely targets come from the mock draft. Trade angle shows what you could swap with them.</p></div></div>
      <div className="card">
        <div className="card-h"><h3>Contending windows: 2027 to 2029</h3><p>Each team’s projected best 22 for the next three seasons, after the predicted draft. Lines going up are building; lines going down are ageing out.</p></div>
        <WindowChart data={win} me={c.S.me} />
      </div>
      <div className="grid g2">
        <div className="card"><div className="card-h"><h3>Best 22 ladder</h3><p>Today’s lists, before the draft.</p></div>
          <div className="bars">{data.map(d => <Bar key={d.t} me={d.t === c.S.me} label={`${d.rank}. ${d.t}`} value={d.total - min} max={max - min} right={Math.round(d.total)} />)}</div>
        </div>
        <div className="card"><div className="card-h"><h3>Average age of each best 22</h3><p>After the predicted draft. Youngest first.</p></div>
          <div className="bars">{ages.map(d => <Bar key={d.t} me={d.t === c.S.me} label={d.t} value={d.age22 - amin} max={amax - amin} right={d.age22} />)}</div>
        </div>
      </div>
      <AgeTable win={win} />
      <div className="card">
        <div className="card-h"><h3>Strength by position</h3><p>Rank (1 is best) and starting points at each position after the predicted draft. Darker cells are stronger.</p></div>
        <Heat data={win} me={c.S.me} />
      </div>
      <div className="grid g2">
        {data.map(d => {
          const me = d.t === c.S.me, isOpen = openT === d.t, lu = c.teamLineup(d.t), rk = c.rookie(d.t);
          return (
            <article key={d.t} className="card" style={me ? { borderColor: 'var(--hi)' } : undefined}>
              <div className="card-h">
                <div><h3>{d.rank}. {d.t}{me ? ' (you)' : ''}</h3><p className="m sm" style={{ marginTop: 3 }}>{c.coach[d.t] ? 'Coach ' + c.coach[d.t] + ' · ' : ''}age {d.age.toFixed(1)} · {d.picks} picks for {d.spots} spots</p></div>
                <span className="big">{Math.round(d.total)}</span>
              </div>
              <div className="row" style={{ gap: 6, marginBottom: 10 }}>
                {(['DEF', 'MID', 'RUC', 'FWD'] as const).map(x => <span key={x} className={'tag ' + (d.lineRank[x] <= 3 ? 'ok' : d.lineRank[x] >= 9 ? 'hot' : '')}>{x} {ord(d.lineRank[x])}</span>)}
                <span className="tag">Draft capital {ord(d.capRank)}</span>
              </div>
              <div className="stack" style={{ gap: 8 }}>
                <p className="sm"><b className="up">Strong:</b> {d.strong.map(x => `${x} (${ord(d.lineRank[x])})`).join(', ')}. Stars: {d.stars.map(p => `${p.name} ${p.proj}`).join(', ')}.{d.young.length ? ` Young assets: ${d.young.map(p => `${p.name} (${p.a})`).join(', ')}.` : ''}</p>
                <p className="sm"><b className="dn">Weak:</b> {d.weak.map(x => `${x} (${ord(d.lineRank[x])})`).join(', ')}.{d.holes.length ? ' Empty: ' + d.holes.map(h => `${h.n} ${h.line}`).join(', ') + '.' : ''} {d.age >= 27 ? 'Ageing list.' : d.age <= 24 ? 'Young, light on proven scorers.' : ''}</p>
                <p className="sm"><b>Draft:</b> {d.stance}. Likely targets: {d.targets.length ? d.targets.map((t, i) => <span key={t.p.id}>{i ? ', ' : ''}<button style={{ all: 'unset', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline dotted' }} onClick={() => openPlayer(t.p.id)}>{t.p.name}</button> <span className="m">#{t.k + 1}</span></span>) : 'no picks to use'}.</p>
                {d.angle.length > 0 && <p className="sm" style={{ background: 'var(--info-bg)', padding: '8px 10px', borderRadius: 8 }}><b>Trade angle:</b> {d.angle.join(' ')}</p>}
                <p className="sm m">Rookie list: {rk ? `${rk.name} (${rk.p}, ${rk.a})` : 'empty, so they can draft one'}.</p>
              </div>
              <button className="btn small" style={{ marginTop: 12 }} aria-expanded={isOpen} onClick={() => setOpenT(isOpen ? null : d.t)}>{isOpen ? 'Hide list' : 'Show list'}</button>
              {isOpen && <div className="grid g3" style={{ marginTop: 12, gap: 12 }}>
                {LINES.map(x => <div key={x}><h4>{x} <span className="m sm">{Math.round(lu.on[x].reduce((s, p) => s + p.proj, 0))}</span></h4><div className="list">
                  {lu.on[x].map(p => <div key={p.id} className="li click" onClick={() => openPlayer(p.id)}><span className="grow name">{p.name} <span className="m sm">{p.a}</span></span><span className="num">{p.proj}</span></div>)}
                  {Array.from({ length: lu.open[x] }, (_, i) => <div key={'e' + i} className="li m sm"><span className="grow">Empty</span>–</div>)}
                </div></div>)}
                <div><h4>Bench</h4><div className="list">{lu.bench.map(p => <div key={p.id} className="li click" onClick={() => openPlayer(p.id)}><span className="grow name">{p.name} <span className="m sm">{p.p}</span></span><span className="num">{p.proj}</span></div>)}</div></div>
              </div>}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function AgeTable({ win }: { win: ReturnType<typeof windows> }) {
  const { c } = useApp();
  const [by, setBy] = useState<'now' | 'after'>('now');
  const pre = c.S.order.length > c.S.draft.length;
  const rows = c.TEAMS.map(t => {
    const l = c.roster(t).filter(c.active), w = win.find(x => x.t === t)!;
    return { t, n: l.length, now: c.age(l), u23: l.filter(p => p.a <= 23).length, o29: l.filter(p => p.a >= 29).length, after: w.age, a22: w.age22, au23: w.u23, ao29: w.o29 };
  }).sort((a, b) => (by === 'now' ? a.now - b.now : a.after - b.after));
  const avg = (k: 'now' | 'after') => rows.reduce((s, r) => s + r[k], 0) / (rows.length || 1);
  const f = (v: number) => v.toFixed(1);
  return (
    <div className="card">
      <div className="card-h row" style={{ justifyContent: 'space-between' }}>
        <div><h3>Average age table</h3><p>Every team’s list, youngest first. League average {f(avg('now'))} {pre ? `now, ${f(avg('after'))} after the predicted draft` : ''}.</p></div>
        {pre && <div className="seg" role="group" aria-label="Sort by"><button aria-pressed={by === 'now'} onClick={() => setBy('now')}>Now</button><button aria-pressed={by === 'after'} onClick={() => setBy('after')}>After draft</button></div>}
      </div>
      <div className="tbl-wrap"><table>
        <thead><tr><th>#</th><th>Team</th><th className="r">Avg age now</th><th className="r">23 and under</th><th className="r">29 and over</th>{pre && <><th className="r">After draft</th><th className="r">Best 22</th><th className="r">23 and under</th><th className="r">29 and over</th></>}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.t} className={r.t === c.S.me ? 'mine' : ''}>
            <td className="num">{i + 1}</td><td>{r.t}</td>
            <td className="r num"><b>{f(r.now)}</b></td><td className="r num">{r.u23}</td><td className="r num">{r.o29}</td>
            {pre && <><td className="r num"><b>{f(r.after)}</b></td><td className="r num">{f(r.a22)}</td><td className="r num">{r.au23}</td><td className="r num">{r.ao29}</td></>}
          </tr>))}</tbody>
      </table></div>
    </div>
  );
}
