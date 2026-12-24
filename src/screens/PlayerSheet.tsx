import { useEffect, useRef, useState } from 'react';
import { Camera, Lock, Plus } from 'lucide-react';
import { useApp } from '../app-context';
import { Face, PlayerTags, PosBadges, Seg, Sheet, Spark, savePhoto } from '../ui/kit';
import { addToTrade, draftPlayer, promote, setGut, toggleFlag } from '../actions';
import { r1, sgn } from '../engine/model';

export function PlayerSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { c } = useApp();
  const p = id ? c.byId[id] : null;
  return <Sheet open={!!p} onClose={onClose} title={p ? p.name : 'Player'}>{p && <Body id={p.id} onClose={onClose} />}</Sheet>;
}

function Body({ id, onClose }: { id: string; onClose: () => void }) {
  const { c, toast, bumpPhotos, go, clockOverride } = useApp();
  const p = c.byId[id];
  const owner = c.owner(p), mine = owner === c.S.me, g = c.S.gut[p.id] || {};
  const ct = c.clockTeam(clockOverride);
  const file = useRef<HTMLInputElement>(null);
  const [adj, setAdj] = useState(String(g.adj ?? 0));
  const [note, setNote] = useState(g.note ?? '');
  useEffect(() => { setAdj(String(g.adj ?? 0)); setNote(g.note ?? ''); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveGut = (patch: Partial<typeof g>) => setGut(p.id, { ...g, ...patch });
  const stat = (label: string, v: unknown, cls = '') => <div className="stat"><b className={cls}>{v == null || v === '' ? '–' : String(v)}</b><span>{label}</span></div>;

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row" style={{ gap: 14, alignItems: 'center', paddingRight: 44 }}>
        <button className="btn ghost" style={{ all: 'unset', cursor: 'pointer', position: 'relative' }} onClick={() => file.current?.click()} aria-label={`Add a photo of ${p.name}`}>
          <Face p={p} size="lg" />
          <span style={{ position: 'absolute', right: -2, bottom: -2, background: 'var(--card2)', borderRadius: '50%', padding: 4, display: 'grid' }}><Camera size={14} aria-hidden="true" /></span>
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await savePhoto(p.id, f); bumpPhotos(); toast('Photo saved on this device'); } catch { toast('Couldn’t save that photo'); } }} />
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 28 }}>{p.name}</h2>
          <div className="row" style={{ gap: 8, marginTop: 4 }}><PosBadges pos={p.pos} /><span className="m sm">{p.c} · {p.a} years · {p.cg ?? 0} games</span></div>
          <div className="sm" style={{ marginTop: 4 }}>{owner ? <>Owned by <b>{mine ? 'you' : c.tn(owner)}</b></> : <span className="up">Free agent</span>}</div>
        </div>
      </div>
      <PlayerTags p={p} />

      <div className="row">
        {!owner && <button className="btn pri" onClick={() => { draftPlayer(c, p.id, ct); toast(`${p.name} to ${ct === c.S.me ? 'you' : ct}`); onClose(); }}>Draft for {ct === c.S.me ? 'you' : ct}</button>}
        {owner && <button className="btn" onClick={() => { addToTrade(c, p.id); toast(mine ? 'Added to “you give”' : 'Added to “you get”'); onClose(); go('trades'); }}><Plus size={16} aria-hidden="true" />{mine ? 'Offer in a trade' : 'Trade for him'}</button>}
        {mine && <button className="btn" onClick={() => toggleFlag(p.id)}><Lock size={16} aria-hidden="true" />{c.S.flag[p.id] === 'keep' ? 'Untouchable' : c.S.flag[p.id] === 'sell' ? 'Trade at evens' : 'Set status'}</button>}
        {mine && p.rk && !c.active(p) && <button className="btn" onClick={() => promote(p.id)}>Promote from rookie list</button>}
      </div>

      <div className="card"><div className="stats">
        {stat('2027 proj', p.proj)}{stat('Site', p.pj)}{stat('Ours', p.my, p.my - p.pj >= 3 ? 'up' : p.my - p.pj <= -3 ? 'dn' : '')}{stat('Keeper value', p.kv, p.kv >= 0 ? 'up' : 'dn')}{stat('Draft rank', p.dr)}
      </div>
        <p className="note" style={{ marginTop: 10 }}>3-year view: {r1(p.y[0])} → {r1(p.y[1])} → {r1(p.y[2])}</p>
      </div>

      <div className="card"><h4 style={{ marginBottom: 10 }}>Form</h4><div className="stats">
        {stat('2026 avg', p.av)}{stat('Last 5', p.l5)}{stat('Last 3', p.l3)}{stat('Games', p.g)}{stat('TOG %', p.tog)}{stat('2025 avg', p.a25)}{stat('2024 avg', p.a24)}
      </div>
        {(p.cba6 != null || p.ki6 != null) && <div className="row" style={{ marginTop: 12, gap: 18 }}>
          {p.cba6 != null && <span className="sm">Centre bounces <b>{Math.round(p.cba!)}%</b> season, <b>{Math.round(p.cba6)}%</b> last 6 <Spark r={p.cbaR} /></span>}
          {p.ki6 != null && <span className="sm">Kick-ins <b>{p.ki}</b> season, <b>{p.ki6}</b> last 6</span>}
        </div>}
      </div>

      <div className="card"><h4 style={{ marginBottom: 10 }}>Rankings</h4><div className="stats">
        {stat('Our KV rank', p.rv)}{stat('Expert', p.er)}{stat('Community', p.cr)}{stat('Personal', p.kr)}
      </div>{p.kpos && p.kpos !== p.p && <p className="note" style={{ marginTop: 8 }}>The personal rankings list him as {p.kpos}; the league site (what counts) says {p.p}.</p>}</div>

      {p.dp && <div className="card"><h4>2026 draft pick #{p.dp}</h4>
        <div className="tags" style={{ margin: '8px 0' }}>{p.dt?.map(t => <span key={t} className="tag">{t}</span>)}</div>
        <p className="sm m">{p.dc?.map(x => `${x[0]}: ${x[2]} avg (${x[1]} games)`).join(' · ')}</p>
        <p style={{ marginTop: 8 }}>{p.ds}</p></div>}

      <div className="card">
        <h4>Your call</h4>
        <p className="note" style={{ margin: '4px 0 12px' }}>Team news and gut feel. Changes flow through every projection, ranking, lineup and trade.</p>
        <div className="stack" style={{ gap: 12 }}>
          <Seg label="Draft call" value={String(g.early ?? 0)} onChange={v => saveGut({ early: +v })} options={[['0', 'No call'], ['1', 'Might go early'], ['2', 'Goes early']]} />
          <div className="row">
            <label className="fld" style={{ width: 150 }}>Projection change
              <input className="input" type="number" step="1" inputMode="numeric" value={adj} onChange={e => setAdj(e.target.value)} onBlur={() => saveGut({ adj: +adj || 0 })} />
            </label>
            <label className="fld" style={{ flex: 1, minWidth: 180 }}>Reason
              <input className="input" value={note} placeholder="e.g. moving to the midfield" onChange={e => setNote(e.target.value)} onBlur={() => saveGut({ note: note.trim() || undefined })} />
            </label>
          </div>
          <label className="chk"><input type="checkbox" checked={!!g.out} onChange={e => saveGut({ out: e.target.checked ? 1 : 0 })} /> Injured, out for 2027 (projects 0)</label>
          {g.adj ? <p className="sm m">Your change: {sgn(g.adj)} on his projection.</p> : null}
        </div>
      </div>
    </div>
  );
}
