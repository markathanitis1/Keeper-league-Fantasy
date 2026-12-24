import { useMemo, useState } from 'react';
import { useApp } from '../app-context';
import { hauls, pickWorth, roundValues, simulate } from '../engine/analysis';
import { Bar, Face, PosBadges, Seg } from '../ui/kit';
import { sgn } from '../engine/model';

export function Predict() {
  const { c, openPlayer } = useApp();
  const [view, setView] = useState<'mine' | 'all'>('mine');
  const { out, st } = useMemo(() => simulate(c), [c]);
  const H = useMemo(() => hauls(c), [c]);
  const rounds = useMemo(() => roundValues(c), [c]);
  const me = c.S.me, mineT = st[me];
  const now = me ? c.teamLineup(me).total : 0, after = mineT ? c.lineup(c.roster(me).concat(mineT.got)).total : 0;
  const myRank = H.findIndex(x => x.t === me) + 1;
  const afterRank = [...H].sort((a, b) => b.after - a.after).findIndex(x => x.t === me) + 1;
  const hm = Math.max(1, ...H.map(x => x.usable)), rm = Math.max(1, ...rounds.map(r => r.hi));
  const list = view === 'mine' ? out.filter(o => o.t === me) : out;

  return (
    <div className="stack">
      <div className="section-h"><div><h2>Mock draft</h2><p>Every remaining pick, predicted. Each coach takes the best available player on the blended rank, adjusted for their open lineup spots, their list’s age and your gut calls. Teams with full lists pass. It reruns after every real pick.</p></div></div>

      <div className="grid g4">
        <div className="kpi hi"><b>{Math.round(after)}</b><span>Your projected best 22 after the draft ({sgn(Math.round(after - now))} on today)</span></div>
        <div className="kpi"><b>{afterRank ? '#' + afterRank : '–'}</b><span>Where that ranks in the league</span></div>
        <div className="kpi"><b>{myRank ? '#' + myRank : '–'}</b><span>Your draft capital, of {c.TEAMS.length}</span></div>
        <div className="kpi"><b>{c.myPicks().length}</b><span>Picks left for {c.spots(me)} spots</span></div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h"><h3>What each pick is worth</h3><p>Keeper value of the player you’d expect at each pick. Use it to price pick trades: a 12 pick ≈ a KV 12 player.</p></div>
          <div className="bars">{rounds.map(r => <Bar key={r.round} label={<>Round {r.round} <span className="m sm">~{Math.round(r.proj)} avg</span></>} value={r.hi} max={rm} right={`${Math.round(r.hi)}${r.lo !== r.hi ? '–' + Math.round(r.lo) : ''}`} />)}</div>
        </div>
        <div className="card">
          <div className="card-h"><h3>How every team’s draft stacks up</h3><p>Value of each team’s usable picks (extra picks beyond open spots in brackets), and its projected best 22 after the mock.</p></div>
          <div className="bars">{H.map((x, i) => <Bar key={x.t} me={x.t === me} label={`${i + 1}. ${x.t}`} value={x.usable} max={hm} right={<>{Math.round(x.usable)}{x.spare ? <span className="m sm"> +{Math.round(x.spare)}</span> : null}</>} />)}</div>
          <p className="note" style={{ marginTop: 10 }}>Best 22 after the mock: {[...H].sort((a, b) => b.after - a.after).map((x, i) => <span key={x.t} style={x.t === me ? { color: 'var(--hi)', fontWeight: 700 } : undefined}>{i ? ' · ' : ''}{x.t === me ? 'You' : x.t} {Math.round(x.after)}</span>)}</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="card-h" style={{ padding: '14px 16px 0' }}><h3>The mock, pick by pick</h3><Seg label="Show" value={view} onChange={setView} options={[['mine', 'My picks'], ['all', 'Every pick']]} /></div>
        <div className="tbl-wrap" style={{ border: 0, borderRadius: 0, marginTop: 10, maxHeight: '70vh' }}>
          <table>
            <thead><tr><th>Pick</th><th>Team</th><th>Predicted player</th><th className="r">2027</th><th className="r">KV</th><th className="r">Pick worth</th></tr></thead>
            <tbody>
              {list.map(o => (
                <tr key={o.k} className={(o.t === me ? 'mine ' : '') + (o.p ? 'click' : '')} onClick={o.p ? () => openPlayer(o.p!.id) : undefined}>
                  <td><span className="num">#{o.k + 1}</span> <span className="m sm">R{Math.floor(o.k / 12) + 1}</span></td>
                  <td>{o.t === me ? <b style={{ color: 'var(--hi)' }}>You</b> : o.t}</td>
                  <td>{o.p ? <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}><Face p={o.p} size="sm" /><b>{o.p.name}</b><PosBadges pos={o.p.pos} /><span className="m sm">{o.p.c} · {o.p.a}</span></span> : <span className="m">Spare pick: {o.t === me ? 'trade it' : 'list full'}</span>}</td>
                  <td className="r num">{o.p ? o.p.proj : '–'}</td>
                  <td className="r">{o.p ? o.p.kv : '–'}</td>
                  <td className="r">{pickWorth(c, o.k)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
