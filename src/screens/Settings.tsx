import { useRef, useState } from 'react';
import { ArrowLeftRight, ChevronRight, Columns3, Download, TrendingUp, Upload, Users, Radar } from 'lucide-react';
import { useApp } from '../app-context';
import { backup, resetAll, restore, setImport, update, useStore } from '../store';
import { importFiles, setGut } from '../actions';
import { IMPORT_NAMES } from '../engine/imports';
import { sgn } from '../engine/model';
import { Seg } from '../ui/kit';
import { DESIGNS, designOf } from '../engine/types';
import type { ImportKind, Mode, State } from '../engine/types';

export function Settings() {
  const { c, go, toast, openPlayer } = useApp();
  const { league, imports } = useStore();
  const S = c.S;
  const csv = useRef<HTMLInputElement>(null), bk = useRef<HTMLInputElement>(null);
  const [impMsg, setImpMsg] = useState('');
  const [order, setOrder] = useState(S.order.join('\n'));
  const [orderMsg, setOrderMsg] = useState('');
  const [arm, setArm] = useState(false);
  const set = <K extends keyof State>(k: K, v: State[K]) => update(() => ({ [k]: v } as Partial<State>));
  const gutIds = Object.keys(S.gut).filter(id => c.byId[id]);

  const download = () => {
    const blob = new Blob([backup()], { type: 'application/json' }), u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = `howes-hq-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
    toast('Backup downloaded');
  };

  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <nav className="grid g2" aria-label="More pages">
        <button className="card click row" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go('predict')}><Radar aria-hidden="true" /><span className="grow"><b>Draft predictor</b><br /><span className="m sm">Who every team is likely to take</span></span><ChevronRight aria-hidden="true" /></button>
        <button className="card click row" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go('trades')}><ArrowLeftRight aria-hidden="true" /><span className="grow"><b>Trade lab</b><br /><span className="m sm">Build a trade or find fair ones</span></span><ChevronRight aria-hidden="true" /></button>
        <button className="card click row" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go('compare')}><Columns3 aria-hidden="true" /><span className="grow"><b>Compare players</b><br /><span className="m sm">Up to three side by side{c.S.cmp.length ? ` · ${c.S.cmp.length} picked` : ''}</span></span><ChevronRight aria-hidden="true" /></button>
        <button className="card click row" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go('teams')}><Users aria-hidden="true" /><span className="grow"><b>Scouting</b><br /><span className="m sm">Every team’s strengths, weaknesses and draft targets</span></span><ChevronRight aria-hidden="true" /></button>
        <button className="card click row" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go('market')}><TrendingUp aria-hidden="true" /><span className="grow"><b>Buy & sell</b><br /><span className="m sm">Who to chase and who to move</span></span><ChevronRight aria-hidden="true" /></button>
      </nav>

      <section className="card stack">
        <h3>You and your strategy</h3>
        <div className="grid g2">
          <label className="fld">Your team<select className="input" value={S.me} onChange={e => update(() => ({ me: e.target.value, out: [], inn: [], sel: {} }))}><option value="">Choose…</option>{c.TEAMS.map(t => <option key={t}>{t}</option>)}</select></label>
          <div />
        </div>
        <div className="fld"><span>Colour scheme <span className="m sm">(or tap the palette button at the top to flick through)</span></span>
          <div className="designs" role="radiogroup" aria-label="Design">
            {DESIGNS.map(d => { const on = designOf(S) === d.k; return (
              <button key={d.k} role="radio" aria-checked={on} className={'design-pick' + (on ? ' on' : '')} onClick={() => update(() => ({ design: d.k }))}>
                <span className="dz" style={{ background: d.sw[0] }}><i style={{ background: d.sw[1] }} /><b style={{ background: d.sw[2] }} /><em style={{ background: d.sw[3] }} /></span>
                <span><b>{d.name}</b><span className="sm m">{d.blurb}</span></span>
              </button>); })}
          </div>
        </div>
        <div className="fld"><span>Strategy</span><Seg<Mode> label="Strategy" value={S.mode} onChange={v => set('mode', v)} options={[['contend', 'Win now'], ['lean', 'Balanced, lean to win'], ['balanced', 'Balanced'], ['rebuild', 'Rebuild']]} /></div>
        <div className="grid g2">
          {([['site', 'Trust in the league site’s projection'], ['wv', 'Draft rank: our keeper value'], ['we', 'Draft rank: expert board'], ['wc', 'Draft rank: community rankings'], ['wk', 'Draft rank: personal keeper rankings'], ['stab', 'Favour steady players (consistency and secure role)']] as [keyof State, string][]).map(([k, l]) => (
            <label key={k} className="fld">{l} <b style={{ color: 'var(--ink)' }}>{S[k] as number}%</b><input type="range" min={0} max={100} step={5} value={S[k] as number} onChange={e => set(k, +e.target.value as never)} /></label>
          ))}
        </div>
      </section>

      <section className="card stack">
        <div><h3>Your gut calls</h3><p className="m sm" style={{ marginTop: 4 }}>Draft calls, projection changes and injuries. Add or change them from any player’s card.</p></div>
        <div className="list">
          {gutIds.length ? gutIds.map(id => { const p = c.byId[id], g = S.gut[id]; return (
            <div key={id} className="li">
              <div className="grow click" onClick={() => openPlayer(id)}><div className="name">{p.name} <span className="m sm">{p.c} · proj now {p.proj}</span></div>
                <div className="tags" style={{ marginTop: 4 }}>{g.early === 2 && <span className="tag hot">Goes early</span>}{g.early === 1 && <span className="tag hot">Might go early</span>}{g.out ? <span className="tag hot">Out for 2027</span> : null}{g.adj ? <span className="tag info">Proj {sgn(g.adj)}</span> : null}{g.note && <span className="sm m">{g.note}</span>}</div></div>
              <button className="btn small" onClick={() => setGut(id, null)}>Remove</button>
            </div>); }) : <p className="m sm">No calls yet.</p>}
        </div>
      </section>

      <section className="card stack">
        <div><h3>Update the data</h3><p className="m sm" style={{ marginTop: 4 }}>Drop in a fresh CSV each week and everything recalculates. Accepts the league’s player export, and the centre bounce and kick-in rounds files. The league file’s owners replace trades marked here, and any draft pick the file already shows.</p></div>
        <div className="row"><button className="btn pri" onClick={() => csv.current?.click()}><Upload size={16} aria-hidden="true" />Choose CSV files</button><span className="m sm" role="status">{impMsg}</span></div>
        <input ref={csv} type="file" accept=".csv,text/csv" multiple hidden onChange={async e => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length && league) setImpMsg(await importFiles(c, league.players, fs)); }} />
        <div className="list">
          {(['league', 'cba', 'ki'] as ImportKind[]).map(k => { const v = imports[k], on = v && !v.gone; return (
            <div key={k} className="li"><div className="grow"><div className="name">{IMPORT_NAMES[k]}</div><div className="sub">{on ? `${v!.name} · ${new Date(v!.t).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · ${c.importStat[k] || ''}` : 'Using the original data from 17 Dec 2026'}</div></div>
              {on && <button className="btn small" onClick={() => { setImport(k, { t: Date.now(), gone: 1 }); toast('Back to the original ' + IMPORT_NAMES[k].toLowerCase()); }}>Use original</button>}</div>); })}
        </div>
      </section>

      <section className="card stack">
        <div><h3>Backup and other devices</h3><p className="m sm" style={{ marginTop: 4 }}>Everything is saved in this browser. To move it to your phone or laptop, download a backup here and restore it there. Back up before draft night.</p></div>
        <div className="row">
          <button className="btn" onClick={download}><Download size={16} aria-hidden="true" />Download backup</button>
          <button className="btn" onClick={() => bk.current?.click()}><Upload size={16} aria-hidden="true" />Restore a backup</button>
          <input ref={bk} type="file" accept=".json,application/json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { restore(await f.text()); toast('Backup restored'); } catch (err) { toast((err as Error).message); } }} />
        </div>
      </section>

      <section className="card stack">
        <div><h3>Draft order</h3><p className="m sm" style={{ marginTop: 4 }}>One team per line, every pick in order, traded picks included. If picks get traded before the draft, change that line and save.</p></div>
        <textarea className="input" rows={8} value={order} onChange={e => setOrder(e.target.value)} aria-label="Draft order" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} />
        <div className="row">
          <button className="btn pri" onClick={() => { const l = order.split(/\n/).map(x => x.trim()).filter(Boolean), bad = l.filter(x => !c.TEAMS.includes(x)); if (bad.length) { setOrderMsg('Not a team in this league: ' + [...new Set(bad)].join(', ')); return; } update(() => ({ order: l, orderSet: true })); setOrderMsg(`Saved ${l.length} picks.`); }}>Save order</button>
          <span className="m sm" role="status">{orderMsg}</span>
        </div>
        <p className="note">Team names: {c.TEAMS.join(' · ')}</p>
      </section>

      <section className="card stack">
        <h3>How the numbers work</h3>
        <ul className="ul">
          <li><b>Our projection</b>: 2026 scores (season 50%, last 5 30%, last 3 20%, trusted more with more games), an age curve, centre-bounce changes for mids, kick-in changes for defenders, prior seasons for injury years, and draftee profile tags.</li>
          <li><b>2027 projection</b>: ours blended with the league site’s at the trust setting above, plus your gut calls.</li>
          <li><b>Keeper value (KV)</b>: points above a replacement starter at his best position over 2027–29, weighted by your strategy.</li>
          <li><b>Draft rank</b>: blends keeper value, expert, community and personal rankings at your weights. Forwards get a 10% boost and dual-position players 7%, because forwards are scarce in this league.</li>
          <li><b>Lineups</b>: an exact best-22 solver that puts dual-position players at forward first.</li>
          <li><b>Mock draft</b>: each coach takes the best available, adjusted for open spots, list age and your gut calls.</li>
        </ul>
      </section>

      <section className="card stack">
        <h3>Start again</h3>
        <p className="m sm">Clears picks, trades, gut calls, imports and settings on this device. Download a backup first if you might want it back.</p>
        <div className="row">
          <button className="btn" onClick={() => { update(() => ({ draft: [], own: {} }), true); toast('Draft picks and trades cleared. Undo brings them back.'); }}>Clear draft picks and trades</button>
          <button className="btn" style={arm ? { borderColor: 'var(--bad)', color: 'var(--bad)' } : undefined} onClick={() => { if (arm) { resetAll(); setOrder(''); setArm(false); toast('Everything reset'); } else setArm(true); }}>{arm ? 'Tap again to reset everything' : 'Reset everything'}</button>
        </div>
      </section>
    </div>
  );
}
