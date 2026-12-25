import { useEffect, useRef, useState } from 'react';
import { Camera, Columns3, Lock, Plus } from 'lucide-react';
import { useApp } from '../app-context';
import { Face, PlayerTags, PosBadges, Seg, Sheet, Spark, StarBtn, posColour, savePhoto } from '../ui/kit';
import { FormBars, PctBars, RangeBar, Waterfall } from '../ui/charts';
import { availRank, explain, keeperLine, percentiles, range } from '../engine/insight';
import { KEEP_MAX } from '../engine/types';
import { availability } from '../ui/status';
import { addToTrade, draftPlayer, promote, setGut, toggleCmp, toggleFlag } from '../actions';
import { sgn } from '../engine/model';

export function PlayerSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { c } = useApp();
  const p = id ? c.byId[id] : null;
  return <Sheet side open={!!p} onClose={onClose} title={p ? p.name : 'Player'}>{p && <Body id={p.id} onClose={onClose} />}</Sheet>;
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
  const kl = c.S.me ? keeperLine(c, c.S.me) : null, kr = kl ? kl.rank(p) : 0;
  const why = explain(c, p), rg = range(p), pc = percentiles(c, p), av = availability(c, p);
  const stat = (label: string, v: unknown, cls = '') => <div className="stat"><b className={cls}>{v == null || v === '' ? '–' : String(v)}</b><span>{label}</span></div>;

  return (
    <div className="stack" style={{ gap: 18, ['--pc' as string]: posColour(p) }}>
      <div className="row" style={{ gap: 14, alignItems: 'center', paddingRight: 44 }}>
        <button className="btn ghost" style={{ all: 'unset', cursor: 'pointer', position: 'relative' }} onClick={() => file.current?.click()} aria-label={`Add a photo of ${p.name}`}>
          <Face p={p} size="lg" />
          <span style={{ position: 'absolute', right: -2, bottom: -2, background: 'var(--card2)', borderRadius: '50%', padding: 4, display: 'grid' }}><Camera size={14} aria-hidden="true" /></span>
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await savePhoto(p.id, f); bumpPhotos(); toast('Photo saved on this device'); } catch { toast('Couldn’t save that photo'); } }} />
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 28 }}>{p.name}</h2>
          <div className="row" style={{ gap: 8, marginTop: 4 }}><PosBadges pos={p.pos} /><span className="m sm">{p.c} · {p.a} years · {p.cg ?? 0} games</span></div>
          <div className="sm" style={{ marginTop: 4 }}>{owner ? <>Owned by <b>{mine ? 'you' : c.tn(owner)}</b></> : <span className={'status ' + av.cls}>{av.text}</span>}</div>
        </div>
        <StarBtn id={p.id} name={p.name} />
      </div>
      <PlayerTags p={p} />

      <div className="row">
        {!owner && <button className="btn pri" onClick={() => { draftPlayer(c, p.id, ct); toast(`${p.name} to ${ct === c.S.me ? 'you' : ct}`); onClose(); }}>Draft for {ct === c.S.me ? 'you' : ct}</button>}
        {owner && <button className="btn" onClick={() => { addToTrade(c, p.id); toast(mine ? 'Added to “you give”' : 'Added to “you get”'); onClose(); go('trades'); }}><Plus size={16} aria-hidden="true" />{mine ? 'Offer in a trade' : 'Trade for him'}</button>}
        {mine && <button className="btn" onClick={() => toggleFlag(p.id)}><Lock size={16} aria-hidden="true" />{c.S.flag[p.id] === 'keep' ? 'Untouchable' : c.S.flag[p.id] === 'sell' ? 'Trade at evens' : 'Set status'}</button>}
        {mine && p.rk && !c.active(p) && <button className="btn" onClick={() => promote(p.id)}>Promote from rookie list</button>}
        <button className="btn" aria-pressed={c.S.cmp.includes(p.id)} onClick={() => { const on = c.S.cmp.includes(p.id); toggleCmp(p.id); toast(on ? 'Removed from compare' : 'Added to compare'); }}><Columns3 size={16} aria-hidden="true" />{c.S.cmp.includes(p.id) ? 'In compare' : 'Compare'}</button>
        {c.S.cmp.length > 0 && <button className="btn ghost" onClick={() => { onClose(); go('compare'); }}>Open compare ({c.S.cmp.length})</button>}
      </div>

      <div className="card"><div className="stats">
        {stat('2027 proj', p.proj)}{stat('Keeper value', p.kv, p.kv >= 0 ? 'up' : 'dn')}{stat('Board rank', availRank(c, p) ?? '–')}{stat('2028', Math.round(p.y[1]))}{stat('2029', Math.round(p.y[2]))}
      </div>
        {kl && kl.cut && (!owner || mine) && p.rk == null && (
          <div className={'keeperline ' + (kr <= KEEP_MAX ? 'in' : 'outk')}>
            <b>{kr <= KEEP_MAX ? `Would be keeper #${kr} of your ${KEEP_MAX}` : `Below your keeper line (#${kr})`}</b>
            <span>{kr <= KEEP_MAX ? (mine ? 'He carries over to 2028 on current numbers.' : 'If you got him, he’d carry over to 2028 on current numbers.') : `Only your best ${KEEP_MAX} carry over. Your #${KEEP_MAX} is ${kl.cut.name} (KV ${kl.cut.kv}). Value past 2027 won’t count for you unless he passes that.`}</span>
          </div>
        )}
        <div style={{ marginTop: 14 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h4>Likely 2027 range</h4><span className={'tag ' + (rg.label === 'Safe' ? 'ok' : rg.label === 'Steady' ? 'info' : rg.label === 'Volatile' ? 'gold' : 'hot')}>{rg.label}</span></div>
          <RangeBar p={p} r={rg} />
          <p className="note">{rg.why} An estimate from how much his scores have moved, his games and his age.</p>
          {p.brk > 0 && <><div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}><h4>Breakout signs (year {p.s})</h4><span className={'tag ' + (p.brk >= 30 ? 'info' : '')}>{p.brk >= 30 ? 'Breakout' : 'Some signs'} · {p.brk}/100</span></div>
          <p className="note">{p.brkWhy.length ? p.brkWhy[0][0].toUpperCase() + p.brkWhy.join('; ').slice(1) + '.' : 'No clear signs yet.'}</p></>}
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 10 }}><h4>Stability</h4><span className={'tag ' + (p.risk >= 0.5 ? 'hot' : p.risk >= 0.25 ? 'gold' : 'ok')}>{!(p.cg ?? 0) ? 'Unknown' : p.risk >= 0.5 ? 'Up and down' : p.risk >= 0.25 ? 'Some risk' : 'Steady'}</span></div>
          <p className="note">{p.riskWhy.length ? p.riskWhy[0][0].toUpperCase() + p.riskWhy.join('; ').slice(1) + '.' : 'Played most games with steady scoring and role.'}{c.S.stab ? ` Your stability setting (${c.S.stab}%) moves him ${p.risk > 0.05 ? 'down' : 'nowhere'} on the board.` : ''}</p>
        </div>
      </div>

      <div className="card">
        <h4 style={{ marginBottom: 10 }}>Why {p.proj}?</h4>
        <Waterfall steps={why.steps} />
        {why.note && <p className="note" style={{ marginTop: 8 }}>{why.note}</p>}
        <p className="note" style={{ marginTop: 8 }}>League site alone: {p.pj}. Our model alone: {why.steps.find(s => s.label === 'Our projection')?.v ?? p.my}.{g.adj ? ` Your call adds ${sgn(g.adj)}.` : ''}</p>
      </div>

      <div className="card">
        <h4 style={{ marginBottom: 10 }}>Scoring history</h4>
        <FormBars p={p} />
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}><h4>Against other {pc.pos === 'FWD' ? 'forwards' : pc.pos === 'DEF' ? 'defenders' : pc.pos === 'RUC' ? 'rucks' : 'midfielders'}</h4><span className="sm m">{pc.pool} players averaging 45+</span></div>
        <PctBars rows={pc.rows} />
      </div>

      <div className="card"><h4 style={{ marginBottom: 10 }}>Season stats</h4><div className="stats">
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
