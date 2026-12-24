import { useMemo } from 'react';
import { useApp } from '../app-context';
import { market } from '../engine/analysis';
import { addToTrade } from '../actions';
import { Face } from '../ui/kit';

export function Market() {
  const { c, openPlayer, go, toast } = useApp();
  const lists = useMemo(() => market(c), [c]);
  if (!c.S.me) return <p className="empty">Choose your team in Settings first.</p>;
  return (
    <div className="stack">
      <div className="section-h"><div><h2>Buy & sell</h2><p>Who to chase and who to move. Mark players Untouchable or Trade at evens from their player card.</p></div></div>
      <div className="grid g2">
        {lists.map(l => (
          <section key={l.title} className="card">
            <div className="card-h"><h3>{l.title}</h3><p>{l.sub}</p></div>
            <div className="list">
              {l.items.length ? l.items.map((it, i) => (
                <div key={it.p.id + i} className="li">
                  <Face p={it.p} size="sm" />
                  <div className="grow click" onClick={() => openPlayer(it.p.id)}><div className="name">{it.p.name} <span className="m sm">{it.p.c} · {it.p.p} · {it.p.a}</span></div><div className="sub">{it.why}{c.owner(it.p) && c.owner(it.p) !== c.S.me ? ` · ${c.owner(it.p)}` : ''}</div></div>
                  <span className="num">{it.fig}</span>
                  <button className="btn small" onClick={() => { addToTrade(c, it.p.id); toast('Added to the trade lab'); go('trades'); }}>Trade</button>
                </div>
              )) : <p className="m sm">Nothing stands out right now.</p>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
