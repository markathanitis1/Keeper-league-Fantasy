import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useApp } from '../app-context';
import { evalTrade, fairTrades, type Idea } from '../engine/analysis';
import { keeperLine } from '../engine/insight';
import { KEEP_MAX } from '../engine/types';
import { recordTrade } from '../actions';
import { update } from '../store';
import { Face } from '../ui/kit';
import { r1, sgn } from '../engine/model';
import type { Player } from '../engine/types';

export function Trades() {
  const { c, toast, openPlayer } = useApp();
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [busy, setBusy] = useState(false);
  const me = c.S.me;
  if (!me) return <p className="empty">Choose your team in Settings first.</p>;
  const outIds = c.S.out.filter(id => c.byId[id] && c.owner(c.byId[id]) === me);
  const inIds = c.S.inn.filter(id => c.byId[id] && c.owner(c.byId[id]) !== me);
  const has = outIds.length || inIds.length;
  const ev = has ? evalTrade(c, outIds, inIds) : null;
  const pct = ev ? Math.min(50, (Math.abs(ev.d) / 25) * 50) : 0;

  const find = () => { setBusy(true); setTimeout(() => { setIdeas(fairTrades(c)); setBusy(false); }, 30); };
  const load = (d: Idea) => { update(() => ({ out: d.outs.map(p => p.id), inn: d.ins.map(p => p.id) })); toast('Loaded into the trade builder'); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <div className="stack">
      <div className="grid g2">
        <Side title="You give" ids={outIds} k="out" pool={c.roster(me)} />
        <Side title="You get" ids={inIds} k="inn" pool={c.P.filter(p => c.owner(p) !== me && (c.owner(p) || p.proj > 50))} />
      </div>

      {ev && (
        <section className="card" aria-live="polite">
          <div className={'verdict ' + ev.tone}>{ev.verdict}</div>
          <div className="diverge" role="img" aria-label={`Best 22 change ${sgn(ev.d)}`}><i style={ev.d >= 0 ? { left: '50%', width: pct + '%', background: 'var(--good)' } : { right: '50%', width: pct + '%', background: 'var(--bad)' }} /></div>
          <div className="stats" style={{ marginBottom: 12 }}>
            <div className="stat"><b className={ev.d >= 0 ? 'up' : 'dn'}>{sgn(ev.d)}</b><span>Your best 22 / round{ev.pre ? ' (after the draft)' : ''}</span></div>
            <div className="stat"><b className={ev.dk >= 0 ? 'up' : 'dn'}>{sgn(ev.dk)}</b><span>Your keeper value</span></div>
            {ev.their.map(t => <div key={t.t} className="stat"><b>{sgn(t.d)}</b><span>{t.t}: best 22</span></div>)}
          </div>
          {(() => {
            const kl = keeperLine(c, me), below = ev.ins.filter(p => !kl.makes(p)), lost = ev.outs.filter(p => kl.makes(p));
            return <>
              {below.length > 0 && <p className="tag gold" style={{ fontSize: 13, marginBottom: 10, whiteSpace: 'normal' }}>{below.map(p => p.name).join(', ')} wouldn’t make your best {KEEP_MAX} keepers, so only his 2027 scores count for you.</p>}
              {lost.length > 0 && <p className="sm m" style={{ marginBottom: 10 }}>You give up {lost.length} of your projected {KEEP_MAX} keepers: {lost.map(p => `${p.name} (#${kl.rank(p)})`).join(', ')}.</p>}
            </>;
          })()}
          {ev.untouchable.length > 0 && <p className="tag hot" style={{ fontSize: 13, marginBottom: 10 }}>You marked {ev.untouchable.map(p => p.name).join(', ')} untouchable. Only for a big overpay.</p>}
          <ul className="ul">
            {ev.pre && <li>Judged on every list after the predicted draft, so empty spots you’ll fill at the draft don’t count against you.</li>}
            <li>Ages: in {ev.ins.map(p => p.a).join(', ') || '–'} · out {ev.outs.map(p => p.a).join(', ') || '–'}.</li>
            {ev.their.map(t => <li key={t.t}>{t.t}: {t.d > 0 || t.kv > 0 ? 'they gain something, so it’s a fair pitch.' : 'they lose on both counts, so expect a no.'}</li>)}
          </ul>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn pri" disabled={!inIds.length && !outIds.length} onClick={() => { recordTrade(c); toast('Trade recorded. Undo reverses it.'); }}>Record this trade</button>
            <button className="btn" onClick={() => update(() => ({ out: [], inn: [] }))}>Clear</button>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-h">
          <div><h3>Fair trade ideas</h3><p className="m sm" style={{ marginTop: 4 }}>Deals that lift your best 22 while the other coach gets similar keeper value back. Judged on everyone’s list after the predicted draft, so a pick shows as the player you’d likely take with it. Untouchables are never offered.</p></div>
          <button className="btn pri" onClick={find} disabled={busy}><Sparkles size={16} aria-hidden="true" />{busy ? 'Searching…' : ideas ? 'Search again' : 'Find fair trades'}</button>
        </div>
        {ideas && (ideas.length ? <div className="list">{ideas.map((d, i) => {
          const hasPick = d.outs.some(p => p.id in d.pickOf);
          const lab = (p: Player) => (p.id in d.pickOf ? `pick #${d.pickOf[p.id] + 1} (likely ${p.name})` : p.name);
          return (
            <div key={i} className="li" style={{ alignItems: 'flex-start' }}>
              <div className="grow">
                <div><b>{d.outs.map(lab).join(' + ')}</b> <span className="m">for</span> <b><button style={{ all: 'unset', cursor: 'pointer', textDecoration: 'underline dotted' }} onClick={() => openPlayer(d.ins[0].id)}>{d.ins.map(p => p.name).join(' + ')}</button></b> <span className="m sm">({d.t})</span></div>
                <div className="sub">{d.ins.map(p => `${p.p}, ${p.a}yo, ${p.proj} proj, KV ${p.kv}`).join('; ')}</div>
                <div className="sub">You: best 22 <span className="up">{sgn(r1(d.g))}</span>, KV {sgn(r1(d.dk))} · Them: KV {sgn(r1(-d.dk))}, best 22 {sgn(r1(d.their))}</div>
              </div>
              {!hasPick && <button className="btn small" onClick={() => load(d)}>Load</button>}
            </div>
          );
        })}</div> : <p className="m">No fair deals found that lift your 22 right now. Try after a few picks, or mark more players Trade at evens.</p>)}
      </section>
    </div>
  );
}

function Side({ title, ids, k, pool }: { title: string; ids: string[]; k: 'out' | 'inn'; pool: Player[] }) {
  const { c, openPlayer } = useApp();
  const [q, setQ] = useState('');
  const listId = 'dl-' + k;
  const add = () => {
    const p = pool.find(x => x.name.toLowerCase() === q.trim().toLowerCase());
    if (p && !ids.includes(p.id)) { update(s => ({ [k]: [...s[k], p.id] })); setQ(''); }
  };
  return (
    <section className="card">
      <div className="card-h"><h3>{title}</h3></div>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <label className="sr" htmlFor={'in-' + k}>Add a player to {title}</label>
        <input id={'in-' + k} className="input" list={listId} value={q} placeholder="Type a name…" onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} />
        <datalist id={listId}>{pool.map(p => <option key={p.id} value={p.name}>{c.owner(p) || 'Free agent'}</option>)}</datalist>
        <button className="btn" onClick={add}>Add</button>
      </div>
      <div className="list" style={{ marginTop: 8 }}>
        {ids.length ? ids.map(id => { const p = c.byId[id]; return (
          <div key={id} className="li">
            <Face p={p} size="sm" />
            <div className="grow click" onClick={() => openPlayer(id)}><div className="name">{p.name}</div><div className="sub">{p.p} · {p.a}yo · {c.owner(p) || 'Free agent'}</div></div>
            <span className="num">{p.proj}</span><span className="sm m" style={{ width: 52, textAlign: 'right' }}>KV {p.kv}</span>
            <button className="btn icon ghost" aria-label={`Remove ${p.name}`} onClick={() => update(s => ({ [k]: s[k].filter(x => x !== id) }))}><X size={16} /></button>
          </div>); }) : <p className="m sm" style={{ padding: '8px 0' }}>Nobody yet. Add a name, or use Trade on any player.</p>}
      </div>
    </section>
  );
}
