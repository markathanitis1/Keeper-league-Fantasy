import { useMemo, useState } from 'react';
import { useApp } from '../app-context';
import { simulate, pickWorth } from '../engine/analysis';
import { goneBeforeMine, myPickPlan, tiers } from '../engine/insight';
import { POS, type Player, type Pos } from '../engine/types';
import { Face, PosBadges, Seg, posColour } from '../ui/kit';

/* ---------- tiers: where the drop-offs are ---------- */
export function Tiers({ onDraft }: { onDraft: (p: Player) => void }) {
  const { c, openPlayer } = useApp();
  const [pos, setPos] = useState<Pos>('FWD');
  const { next, gone } = useMemo(() => goneBeforeMine(c), [c]);
  const all = useMemo(() => Object.fromEntries(POS.map(x => [x, tiers(c, x)])) as Record<Pos, ReturnType<typeof tiers>>, [c]);
  const T = all[pos];
  const TOPN: Record<Pos, number> = { DEF: 12, MID: 12, RUC: 5, FWD: 12 };
  const topN = (x: Pos) => all[x].flatMap(t => t.players).slice(0, TOPN[x]);
  void onDraft;
  return (
    <div className="stack">
      <div className="grid g4">
        {POS.map(x => {
          const ps = topN(x), g = ps.filter(p => gone.has(p.id)).length, left = ps.length - g;
          const tone = left / ps.length <= 0.34 ? 'dn' : left / ps.length <= 0.67 ? '' : 'up';
          return (
            <button key={x} className="kpi click" style={{ textAlign: 'left', cursor: 'pointer', border: pos === x ? '1px solid var(--acc)' : undefined }} aria-pressed={pos === x} onClick={() => setPos(x)}>
              <span className="row" style={{ justifyContent: 'space-between' }}><PosBadges pos={[x]} /><span className="sm m">Best {TOPN[x]} available</span></span>
              <b className={tone}>{left}<span className="m" style={{ fontSize: 18 }}> / {ps.length}</span></b>
              <span>{next != null ? `still there at your pick #${next + 1}` : 'available'}{g ? ` · ${g} likely gone` : ''}</span>
            </button>
          );
        })}
      </div>
      <div className="card">
        <div className="card-h">
          <div><h3>{pos} tiers</h3><p className="m sm" style={{ marginTop: 4 }}>Players grouped where the projection drops off. When a tier is nearly empty, that’s the time to take one. Crossed out means the mock has another team taking him before your next pick. Gold border means he’s on your shortlist.</p></div>
          <Seg label="Position" value={pos} onChange={setPos} options={POS.map(x => [x, x] as [Pos, string])} />
        </div>
        {T.map(t => {
          const left = t.players.filter(p => !gone.has(p.id)).length;
          return (
            <div key={t.n} className="tier">
              <div className="tier-h"><b>Tier {t.n}</b><span>{Math.round(t.bottom)}–{Math.round(t.top)}</span><br /><span className={left ? '' : 'dn'}>{left} of {t.players.length} reach you</span></div>
              <div className="tier-ps">
                {t.players.map(p => (
                  <button key={p.id} className={'tchip' + (gone.has(p.id) ? ' gone' : '') + (c.S.fav.includes(p.id) ? ' fav' : '')} onClick={() => openPlayer(p.id)} aria-label={`${p.name}, ${p.proj}${gone.has(p.id) ? ', likely gone before your pick' : ''}`}>
                    <Face p={p} /> {p.name} <small>{p.proj}{p.a <= 21 ? ` · ${p.a}yo` : ''}</small>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {!T.length && <p className="m">No {pos} players left.</p>}
      </div>
    </div>
  );
}

/* ---------- the draft grid: every pick, made and predicted ---------- */
export function DraftGrid() {
  const { c, openPlayer } = useApp();
  const [mineOnly, setMineOnly] = useState<'all' | 'mine'>('all');
  const { out } = simulate(c);
  const me = c.S.me, n = c.S.draft.length;
  const cells = [
    ...c.S.draft.map((d, k) => ({ k, t: d.team, p: d.id ? c.byId[d.id] : undefined, made: true })),
    ...out.map(o => ({ k: o.k, t: o.t, p: o.p, made: false }))
  ];
  const rounds = Math.ceil(cells.length / 12);
  const short = (t: string) => (t === me ? 'You' : t.length > 16 ? t.slice(0, 15) + '…' : t);
  return (
    <div className="stack">
      <section>
        <div className="section-h"><div><h3>Your pick plan</h3><p>The player the mock expects you to take at each pick, and the best others likely still there.</p></div></div>
        <PickPlan />
      </section>
      <section>
        <div className="section-h">
          <div><h3>Draft grid</h3><p>Solid cells are real picks. Dashed cells are the mock’s prediction. Colour shows position.</p></div>
          <Seg label="Show" value={mineOnly} onChange={setMineOnly} options={[['all', 'Every pick'], ['mine', 'Highlight mine']]} />
        </div>
        <div className="legend" style={{ marginBottom: 10 }}>
          {POS.map(x => <span key={x}><i style={{ background: `var(--${x})` }} />{x}</span>)}
          <span><i style={{ boxShadow: 'inset 0 0 0 2px var(--hi)' }} />Your pick</span>
          <span><i style={{ borderStyle: 'dashed' }} />Predicted</span>
        </div>
        <div className="dg-wrap">
          <div className="dg" role="table" aria-label="Draft grid">
            <div className="dg-h dg-r" style={{ top: 0, zIndex: 3 }}>Rd</div>
            {Array.from({ length: 12 }, (_, i) => <div key={i} className="dg-h">Pick {i + 1}</div>)}
            {Array.from({ length: rounds }, (_, r) => [
              <div key={'r' + r} className="dg-r">{r + 1}</div>,
              ...Array.from({ length: 12 }, (_, i) => {
                const x = cells[r * 12 + i];
                if (!x) return <div key={i} />;
                const isMe = x.t === me, now = x.k === n;
                const cls = 'dg-c' + (x.made ? (x.p ? ' made' : ' pass') : x.p ? ' pred' : ' pass') + (isMe ? ' me' : '') + (now ? ' now' : '');
                return (
                  <button key={i} className={cls} style={{ ['--pc' as string]: x.p ? posColour(x.p) : 'var(--line2)', opacity: mineOnly === 'mine' && !isMe ? 0.32 : 1 }} onClick={x.p ? () => openPlayer(x.p!.id) : undefined}
                    aria-label={`Pick ${x.k + 1}, ${x.t === me ? 'you' : x.t}: ${x.p ? x.p.name : 'pass'}${x.made ? '' : ' (predicted)'}`}>
                    <span className="k"><span>#{x.k + 1}</span><span style={{ color: isMe ? 'var(--hi)' : undefined, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{short(x.t)}</span></span>
                    <span className="n">{x.p ? x.p.name : x.made ? 'Passed' : 'Spare pick'}</span>
                    {x.p && <span className="k"><span>{x.p.p}</span><span>{x.p.proj}</span></span>}
                  </button>
                );
              })
            ])}
          </div>
        </div>
      </section>
    </div>
  );
}

export function PickPlan() {
  const { c, openPlayer } = useApp();
  const plan = myPickPlan(c);
  if (!plan.length) return <p className="m">You have no picks left.</p>;
  return (
    <div className="plan">
      {plan.map(x => (
        <div key={x.k} className="plan-c">
          <div className="pk"><span>Pick #{x.k + 1} · R{Math.floor(x.k / 12) + 1}</span><span className="m">worth {pickWorth(c, x.k)}</span></div>
          {x.p ? (
            <button className="row" style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'center' }} onClick={() => openPlayer(x.p!.id)}>
              <Face p={x.p} />
              <span style={{ minWidth: 0 }}><b style={{ display: 'block', font: '700 18px/1.1 var(--disp)' }}>{x.p.name}</b><span className="sm m">{x.p.p} · {x.p.c} · {x.p.a}yo · {x.p.proj} proj</span></span>
            </button>
          ) : <p className="m sm">Spare pick: your list is full by here, so trade it.</p>}
          {x.p && x.alts.length > 0 && <div className="alts">Also likely there: {x.alts.map((a, i) => <span key={a.id}>{i ? ', ' : ''}<button onClick={() => openPlayer(a.id)}>{a.name}</button> ({a.p})</span>)}</div>}
        </div>
      ))}
    </div>
  );
}
