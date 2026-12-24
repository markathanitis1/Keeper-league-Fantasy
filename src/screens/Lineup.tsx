import { useState } from 'react';
import { WandSparkles } from 'lucide-react';
import { useApp } from '../app-context';
import { bestSel, canPlay, currentSel, isEmg, selTotal, slotPos } from '../engine/ground';
import { update } from '../store';
import { Face, PosBadges, Sheet } from '../ui/kit';
import { KEEP_MAX, KEEP_MIN, type Player } from '../engine/types';
import { keeperLine } from '../engine/insight';

const PITCH = (
  <svg viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="mow" width="300" height="44" patternUnits="userSpaceOnUse"><rect width="300" height="22" fill="#2f9150" /><rect y="22" width="300" height="22" fill="#2a8549" /></pattern>
      <radialGradient id="vig" cx="50%" cy="50%" r="60%"><stop offset="55%" stopColor="#000" stopOpacity="0" /><stop offset="100%" stopColor="#000" stopOpacity=".3" /></radialGradient>
    </defs>
    <rect width="300" height="400" fill="url(#mow)" /><rect width="300" height="400" fill="url(#vig)" />
    <g fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.4" vectorEffect="non-scaling-stroke">
      <ellipse cx="150" cy="200" rx="147" ry="197" />
      <ellipse cx="150" cy="6" rx="96" ry="112" /><ellipse cx="150" cy="394" rx="96" ry="112" />
      <rect x="114" y="164" width="72" height="72" /><circle cx="150" cy="200" r="13" /><circle cx="150" cy="200" r="3.5" />
      <rect x="138" y="4" width="24" height="16" /><rect x="138" y="380" width="24" height="16" />
    </g>
  </svg>
);

const ROWS: [string[], string][] = [
  [['FWD0', 'FWD1', 'FWD2'], 'FF'], [['FWD3', 'FWD4', 'FWD5'], 'HF'], [['MID0', 'MID1', 'MID2', 'MID3'], 'C'], [['RUC0'], 'R'],
  [['MID4', 'MID5', 'MID6', 'MID7'], 'C'], [['DEF0', 'DEF1', 'DEF2'], 'HB'], [['DEF3', 'DEF4', 'DEF5'], 'FB']
];
const short = (p: Player) => p.name.split(' ')[0][0] + '. ' + p.name.split(' ').slice(1).join(' ');

export function Lineup() {
  const { c, toast, openPlayer } = useApp();
  const [slot, setSlot] = useState<string | null>(null);
  if (!c.S.me) return <p className="empty">Choose your team in Settings first.</p>;
  const sel = currentSel(c), on = (k: string) => c.byId[sel[k]];
  const total = selTotal(c, sel), best = bestSel(c).total;
  const used = new Set(Object.values(sel));
  const bench = c.roster(c.S.me).filter(p => !used.has(p.id)).sort((a, b) => b.proj - a.proj);
  const empty = Object.keys(sel).length ? 22 - Object.keys(sel).filter(k => !isEmg(k)).length : 22;

  const chip = (k: string) => {
    const p = on(k), x = slotPos(k);
    return p
      ? <button key={k} className="pc" onClick={() => setSlot(k)} aria-label={`${x}: ${p.name}, ${p.proj}. Change`}><Face p={p} /><span className="nm">{short(p)}</span><span className="sc">{p.proj}<i>{p.av ?? '–'}</i></span></button>
      : <button key={k} className="pc empty" onClick={() => setSlot(k)} aria-label={`Empty ${x} spot. Choose a player`}><span className="face" /><span className="nm">Empty {x}</span><span className="sc">–</span></button>;
  };
  const side = (k: string) => {
    const p = on(k), x = slotPos(k);
    return (
      <div key={k} className="li click" onClick={() => setSlot(k)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSlot(k); } }}>
        {p ? <Face p={p} size="sm" /> : <span className="face sm" style={{ background: 'var(--card2)', borderColor: 'var(--line2)' }} />}
        <div className="grow"><div className="name">{p ? p.name : 'Empty: tap to choose'}</div><div className="sub">{isEmg(k) ? 'Emergency ' : ''}{x}{p ? ' · ' + p.p : ''}</div></div>
        <span className="num">{p ? p.proj : '–'}</span>
      </div>
    );
  };

  return (
    <div className="split">
      <div className="stack">
        <div className="section-h">
          <div><h2>{c.S.me}</h2><p>Best possible {Math.round(best)} · {empty} empty spot{empty === 1 ? '' : 's'} · tap a player to swap</p></div>
          <div className="row"><span className="big">{Math.round(total)}</span><button className="btn pri" onClick={() => { update(() => ({ sel: bestSel(c).sel })); toast('Optimised: your best possible lineup'); }}><WandSparkles size={16} aria-hidden="true" />Optimise</button></div>
        </div>
        {total < best - 0.5 && <p className="tag hot" style={{ alignSelf: 'flex-start', fontSize: 13 }}>{Math.round(best - total)} points below your best. Press Optimise.</p>}
        <div className="oval" role="group" aria-label="Your 22 on the ground">
          {PITCH}
          {ROWS.map(([ks, l], i) => <div key={l + ks[0]} className={'grow-row' + (i === 0 || i === ROWS.length - 1 ? ' edge' : '')}><span className="lbl" aria-hidden="true">{l}</span>{ks.map(chip)}</div>)}
        </div>
      </div>
      <aside className="stack">
        <div className="card"><div className="card-h"><h3>Utility</h3></div><div className="list">{side('UTL0')}</div></div>
        <div className="card"><div className="card-h"><h3>Emergencies</h3></div><div className="list">{['E-DEF', 'E-MID', 'E-RUC', 'E-FWD'].map(side)}</div></div>
        <div className="card"><div className="card-h"><h3>Bench</h3></div>
          <div className="list">{bench.length ? bench.map(p => (
            <div key={p.id} className="li click" onClick={() => openPlayer(p.id)}>
              <Face p={p} size="sm" /><div className="grow"><div className="name">{p.name}</div><div className="sub">{p.p} · {p.a}{!c.active(p) ? ' · rookie list' : ''}</div></div><span className="num">{p.proj}</span>
            </div>)) : <p className="m sm">Nobody on the bench yet.</p>}</div>
        </div>
        <KeeperCard />
        <p className="note">Rookie-list players can’t be picked until promoted. Open a player to promote him or add a photo.</p>
      </aside>
      <SlotSheet slot={slot} sel={sel} onClose={() => setSlot(null)} />
    </div>
  );
}

function SlotSheet({ slot, sel, onClose }: { slot: string | null; sel: Record<string, string>; onClose: () => void }) {
  const { c } = useApp();
  if (!slot) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const x = slotPos(slot), cur = sel[slot];
  const where = (id: string) => Object.keys(sel).find(q => sel[q] === id);
  const opts = c.roster(c.S.me).filter(p => c.active(p) && canPlay(p, slot)).sort((a, b) => b.proj - a.proj);
  const choose = (id: string) => {
    const from = where(id), prev = sel[slot], next = { ...sel };
    if (from) delete next[from];
    if (id) next[slot] = id; else delete next[slot];
    if (from && prev && canPlay(c.byId[prev], from)) next[from] = prev;
    update(() => ({ sel: next }));
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={`Choose a player for ${x}`}>
      <h2 style={{ marginBottom: 12 }}>{isEmg(slot) ? 'Emergency ' : ''}{x}: choose a player</h2>
      <div className="list">
        {opts.map(p => { const w = where(p.id); return (
          <button key={p.id} className="li click" style={{ all: 'unset', display: 'flex', gap: 12, alignItems: 'center', padding: 10, cursor: 'pointer', borderTop: '1px solid var(--line)', background: p.id === cur ? 'var(--hi-bg)' : undefined }} onClick={() => choose(p.id)}>
            <Face p={p} size="sm" /><span className="grow"><b>{p.name}</b> <PosBadges pos={p.pos} /><br /><span className="sm m">{w ? `Now at ${isEmg(w) ? 'emergency ' : ''}${slotPos(w)}` : 'On the bench'}</span></span><span className="num">{p.proj}</span>
          </button>); })}
        {cur && <button className="btn" style={{ marginTop: 12 }} onClick={() => choose('')}>Leave this spot empty</button>}
      </div>
    </Sheet>
  );
}

function KeeperCard() {
  const { c, openPlayer } = useApp();
  const kl = keeperLine(c, c.S.me);
  const pre = c.S.order.length > c.S.draft.length;
  return (
    <div className="card">
      <div className="card-h"><h3>Next year’s keepers</h3><p>Keep {KEEP_MIN} to {KEEP_MAX}. Your best {KEEP_MAX} by keeper value{pre ? ', including the players the mock expects you to draft (in italics)' : ''}. Rookie list kept separately.</p></div>
      <div className="list">
        {kl.list.slice(0, KEEP_MAX + 3).map((p, i) => {
          const drafted = c.owner(p) !== c.S.me;
          return (
            <div key={p.id} className={'li click' + (i === KEEP_MAX ? ' kcut' : '')} style={i >= KEEP_MAX ? { opacity: 0.55 } : undefined} onClick={() => openPlayer(p.id)}>
              <span className="num" style={{ width: 24, color: 'var(--mute)' }}>{i + 1}</span>
              <div className="grow"><div className="name" style={drafted ? { fontStyle: 'italic', fontWeight: 500 } : undefined}>{p.name}</div><div className="sub">{p.p} · {p.a}yo{drafted ? ' · mock pick' : ''}</div></div>
              <span className="sm m">KV <b style={{ color: 'var(--ink)' }}>{p.kv}</b></span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
