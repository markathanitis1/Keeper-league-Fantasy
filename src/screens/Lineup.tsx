import { useState } from 'react';
import { WandSparkles } from 'lucide-react';
import { useApp } from '../app-context';
import { bestSel, canPlay, currentSel, isEmg, selTotal, slotPos } from '../engine/ground';
import { update } from '../store';
import { Face, PosBadges, Sheet } from '../ui/kit';
import { KEEP_MAX, KEEP_MIN, type Player } from '../engine/types';
import { keeperLine } from '../engine/insight';
import { BYE, CLUBS, GAME_SLOTS, beatChance, hasTimes, plays, roundPlan, roundTimes, spread } from '../engine/round';
import { CalendarClock } from 'lucide-react';
import type { Loop } from '../engine/types';

/* A full stadium: stands with a crowd, roof, light towers, the fence with signage, then the oval. */
const CROWD = ['#ff3b5c', '#ffffff', '#ffc53d', '#5cc8ff', '#1b2440', '#b794ff', '#e8e8e8', '#2a3556'];
const crowdDots = (() => {
  // Deterministic pseudo-random crowd so it doesn't shimmer between renders.
  let x = 7; const r = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const out: [number, number, string][] = [];
  for (let i = 0; i < 1500; i++) {
    const t = r() * Math.PI * 2, k = r() < 0.4 ? 0.805 + r() * 0.06 : 0.885 + r() * 0.065;
    out.push([150 + Math.cos(t) * 150 * k, 200 + Math.sin(t) * 200 * k, CROWD[Math.floor(r() * CROWD.length)]]);
  }
  return out;
})();
const PITCH = (
  <svg viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="mow" width="300" height="34" patternUnits="userSpaceOnUse"><rect width="300" height="17" fill="#33a058" /><rect y="17" width="300" height="17" fill="#2c9050" /></pattern>
      <pattern id="mow2" width="34" height="400" patternUnits="userSpaceOnUse"><rect width="17" height="400" fill="#fff" fillOpacity=".035" /></pattern>
      <pattern id="seats" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="3" fill="#1a2035" /><rect width="3" height="1.4" fill="#262e4a" /></pattern>
      <radialGradient id="vig" cx="50%" cy="50%" r="55%"><stop offset="60%" stopColor="#000" stopOpacity="0" /><stop offset="100%" stopColor="#000" stopOpacity=".28" /></radialGradient>
      <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#fff8d8" stopOpacity=".55" /><stop offset="100%" stopColor="#fff8d8" stopOpacity="0" /></radialGradient>
      <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a4462" /><stop offset="1" stopColor="#1c2238" /></linearGradient>
      <clipPath id="grass"><ellipse cx="150" cy="200" rx="112" ry="156" /></clipPath>
    </defs>
    <rect width="300" height="400" fill="#0b0f1c" />
    {/* roof and upper stand */}
    <ellipse cx="150" cy="200" rx="150" ry="200" fill="url(#roof)" />
    <ellipse cx="150" cy="200" rx="143" ry="191" fill="url(#seats)" />
    {crowdDots.map(([cx, cy, f], i) => <rect key={i} x={cx} y={cy} width="1.7" height="1.5" rx=".5" fill={f} opacity=".9" />)}
    {/* concourse between tiers */}
    <ellipse cx="150" cy="200" rx="131" ry="176" fill="none" stroke="#0b0f1c" strokeWidth="3" />
    <ellipse cx="150" cy="200" rx="131" ry="176" fill="none" stroke="#ffffff" strokeOpacity=".08" strokeWidth=".6" />
    {/* fence and signage */}
    <ellipse cx="150" cy="200" rx="119" ry="164" fill="#11182b" />
    <ellipse cx="150" cy="200" rx="117" ry="162" fill="none" stroke="var(--acc)" strokeWidth="3" strokeDasharray="22 6" opacity=".9" />
    {/* grass */}
    <g clipPath="url(#grass)">
      <rect width="300" height="400" fill="url(#mow)" /><rect width="300" height="400" fill="url(#mow2)" /><rect width="300" height="400" fill="url(#vig)" />
    </g>
    <g fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="1.3" vectorEffect="non-scaling-stroke">
      <ellipse cx="150" cy="200" rx="108" ry="151" />
      <g clipPath="url(#grass)"><ellipse cx="150" cy="49" rx="92" ry="112" /><ellipse cx="150" cy="351" rx="92" ry="112" /></g>
      <rect x="122" y="172" width="56" height="56" /><circle cx="150" cy="200" r="11" /><circle cx="150" cy="200" r="3" />
      <rect x="138" y="49" width="24" height="12" /><rect x="138" y="339" width="24" height="12" />
    </g>
    {/* goal and behind posts */}
    <g stroke="#fff" strokeLinecap="round">
      {[132, 144, 156, 168].map((x, i) => <line key={'t' + x} x1={x} y1="49" x2={x} y2={i === 1 || i === 2 ? 36 : 41} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />)}
      {[132, 144, 156, 168].map((x, i) => <line key={'b' + x} x1={x} y1="351" x2={x} y2={i === 1 || i === 2 ? 364 : 359} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />)}
    </g>
    {/* light towers */}
    {[[22, 36], [278, 36], [22, 364], [278, 364]].map(([x, y]) => <g key={x + '-' + y}><ellipse cx={x} cy={y} rx="40" ry="44" fill="url(#glow)" /><rect x={x - 7} y={y - 4} width="14" height="8" rx="1.5" fill="#fffbe6" stroke="#9aa2b8" strokeWidth=".6" /></g>)}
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
  const [roundOpen, setRoundOpen] = useState(false);
  if (!c.S.me) return <p className="empty">Choose your team in Settings first.</p>;
  const round = c.S.round || 1, times = roundTimes(c, round), timed = hasTimes(c, round);
  const plan = roundPlan(c, round);
  const sel = currentSel(c), on = (k: string) => c.byId[sel[k]];
  const loops = (c.S.loops || []).filter(l => l.round === round && !sel[l.slot] && sel['E-' + l.pos] === l.e && c.byId[l.e] && c.byId[l.l]);
  const loopAt = (k: string) => loops.find(l => l.slot === k);
  const total = selTotal(c, sel) + loops.reduce((s, l) => s + l.t + l.gain, 0), best = plan.expected;
  void bestSel;
  const used = new Set(Object.values(sel));
  const bench = c.roster(c.S.me).filter(p => !used.has(p.id)).sort((a, b) => b.proj - a.proj);
  const empty = Object.keys(sel).length ? 22 - Object.keys(sel).filter(k => !isEmg(k)).length : 22;

  const chip = (k: string) => {
    const p = on(k), x = slotPos(k), lp = loopAt(k);
    if (!p && lp) { const e = c.byId[lp.e]; return <button key={k} className="pc loop" onClick={() => setSlot(k)} aria-label={`${x} loophole: ${e.name} covers this spot. Keep him if he scores ${Math.round(lp.t)} or more`}><Face p={e} /><span className="nm">Loop: {short(e)}</span><span className="sc">{Math.round(lp.t)}+<i>keep</i></span></button>; }
    const off = p && !plays(c, round, p, times);
    return p
      ? <button key={k} className={'pc' + (off ? ' off' : '')} onClick={() => setSlot(k)} aria-label={`${x}: ${p.name}, ${p.proj}${off ? ', not playing this round' : ''}. Change`}><Face p={p} /><span className="nm">{off ? '⚠ ' : ''}{short(p)}</span><span className="sc">{p.proj}<i>{p.av ?? '–'}</i></span></button>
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
        <div className="row card" style={{ padding: '10px 14px' }}>
          <label className="row" style={{ gap: 8, fontWeight: 600 }}>Round
            <select className="input" style={{ width: 'auto' }} value={round} onChange={e => update(() => ({ round: +e.target.value }))}>{Array.from({ length: 24 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select>
          </label>
          <span className="sm m grow">{timed ? `Game times set · ${plan.out.length} of your players not playing` : 'Add this round’s game times to plan emergency loopholes'}</span>
          <button className="btn" onClick={() => setRoundOpen(true)}><CalendarClock size={16} aria-hidden="true" />Game times & who’s out</button>
        </div>
        <div className="section-h">
          <div><h2>{c.S.me}</h2><p>Best possible {Math.round(best)}{plan.loops.length ? ` with ${plan.loops.length} loophole${plan.loops.length > 1 ? 's' : ''}` : ''} · {empty} empty spot{empty === 1 ? '' : 's'} · tap a player to swap</p></div>
          <div className="row"><span className="big">{Math.round(total)}</span><button className="btn pri" onClick={() => { update(() => ({ sel: plan.sel, loops: plan.loops })); toast(plan.loops.length ? `Optimised with ${plan.loops.length} loophole${plan.loops.length > 1 ? 's' : ''} planned` : plan.unknown ? 'Optimised. Add game times to plan loopholes.' : 'Optimised: no loophole worth running this round'); }}><WandSparkles size={16} aria-hidden="true" />Optimise</button></div>
        </div>
        {total < best - 0.5 && <p className="tag hot" style={{ alignSelf: 'flex-start', fontSize: 13 }}>{Math.round(best - total)} points below your best. Press Optimise.</p>}
        <div className="oval stadium" role="group" aria-label="Your 22 on the ground">
          {PITCH}
          {ROWS.map(([ks, l], i) => <div key={l + ks[0]} className={'grow-row' + (i === 0 || i === ROWS.length - 1 ? ' edge' : '')}><span className="lbl" aria-hidden="true">{l}</span>{ks.map(chip)}</div>)}
        </div>
        <LoopCard loops={loops} planned={plan.loops} unknown={plan.unknown} onTimes={() => setRoundOpen(true)} />
      </div>
      <aside className="stack">
        <div className="card"><div className="card-h"><h3>Utility</h3></div><div className="list">{side('UTL0')}</div></div>
        <div className="card"><div className="card-h"><h3>Emergencies</h3></div><div className="list">{['E-DEF', 'E-MID', 'E-RUC', 'E-FWD'].map(side)}</div></div>
        <div className="card"><div className="card-h"><h3>Bench</h3></div>
          <div className="list">{bench.length ? bench.map(p => (
            <div key={p.id} className="li click" onClick={() => openPlayer(p.id)}>
              <Face p={p} size="sm" /><div className="grow"><div className="name">{p.name}</div><div className="sub">{p.p} · {p.a}{!c.active(p) ? ' · rookie list' : ''}{timed ? ` · ${plays(c, round, p, times) ? times[p.c]?.label : 'not playing'}` : ''}</div></div><span className="num">{p.proj}</span>
            </div>)) : <p className="m sm">Nobody on the bench yet.</p>}</div>
        </div>
        <KeeperCard />
        <p className="note">Rookie-list players can’t be picked until promoted. Open a player to promote him or add a photo.</p>
      </aside>
      <SlotSheet slot={slot} sel={sel} onClose={() => setSlot(null)} />
      <RoundSheet open={roundOpen} onClose={() => setRoundOpen(false)} />
    </div>
  );
}

function LoopCard({ loops, planned, unknown, onTimes }: { loops: Loop[]; planned: Loop[]; unknown: boolean; onTimes: () => void }) {
  const { c, openPlayer } = useApp();
  const times = roundTimes(c, c.S.round || 1);
  if (unknown) return (
    <div className="card"><h3>Emergency loopholes</h3>
      <p className="m sm" style={{ margin: '6px 0 10px' }}>Your league lets emergencies cover empty spots. Start an early-game emergency with his spot left empty: if he has a big game you keep it, if not you put your later player in before his game. Add this round’s game times and Optimise plans it for you.</p>
      <button className="btn" onClick={onTimes}>Add game times</button></div>
  );
  const show = loops.length ? loops : planned;
  if (!show.length) return <div className="card"><h3>Emergency loopholes</h3><p className="m sm" style={{ marginTop: 6 }}>No loophole is worth running this round: none of your early-game bench players has enough upside to beat a later starter.</p></div>;
  return (
    <div className="card loopcard">
      <div className="card-h"><h3>Emergency loopholes{loops.length ? '' : ' (press Optimise to set)'}</h3><p>Rolling lockout assumed. After the early game, check his score against the target.</p></div>
      {show.map(lp => {
        const e = c.byId[lp.e], l = c.byId[lp.l], ch = Math.round(beatChance(e.proj, spread(e), lp.t) * 100);
        return (
          <div key={lp.slot} className="loop-row">
            <div className="row" style={{ gap: 8 }}><span className="pos"><i style={{ background: `var(--${lp.pos})` }}>{lp.pos}</i></span><b>+{lp.gain} expected</b><span className="sm m">· beats the target about {ch}% of the time</span></div>
            <ol>
              <li>Emergency <button className="lk" onClick={() => openPlayer(e.id)}>{e.name}</button> plays first ({times[e.c]?.label}). Leave the {lp.pos} spot <b>empty</b>.</li>
              <li>If he scores <b>{Math.round(lp.t)} or more</b>, leave it: his score counts.</li>
              <li>If not, put <button className="lk" onClick={() => openPlayer(l.id)}>{l.name}</button> (projects {l.proj}, plays {times[l.c]?.label}) into the spot before his game.</li>
            </ol>
          </div>
        );
      })}
    </div>
  );
}

function RoundSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useApp();
  const round = c.S.round || 1, man = c.S.fix[round] || {}, fixture = c.fixture[round], times = roundTimes(c, round);
  const dnp = c.S.dnp[round] || [];
  const setClub = (cl: string, v: string) => update(s => { const f = { ...(s.fix[round] || {}) }; if (v === '') delete f[cl]; else f[cl] = +v; return { fix: { ...s.fix, [round]: f } }; });
  const toggleOut = (id: string) => update(s => { const d = s.dnp[round] || []; return { dnp: { ...s.dnp, [round]: d.includes(id) ? d.filter(x => x !== id) : [...d, id] } }; });
  const mine = c.roster(c.S.me).filter(c.active).sort((a, b) => b.proj - a.proj);
  const usingFixture = !!fixture?.length, tbc = usingFixture && fixture.every(g => !g[2]);
  return (
    <Sheet open={open} onClose={onClose} title={`Round ${round}: game times and who’s out`}>
      <h2>Round {round}</h2>
      <section style={{ margin: '16px 0' }}>
        <h4 style={{ marginBottom: 6 }}>Who’s out this round</h4>
        <p className="note" style={{ marginBottom: 8 }}>Tick anyone not named or injured. Players on a bye drop out automatically.</p>
        <div className="list">{mine.map(p => { const bye = times[p.c]?.k === BYE; return (
          <label key={p.id} className="li" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={dnp.includes(p.id) || bye} disabled={bye} onChange={() => toggleOut(p.id)} />
            <span className="grow"><span className="name">{p.name}</span> <span className="sm m">{p.c} · {p.p}</span></span>
            <span className="sm m">{bye ? 'Bye' : times[p.c]?.label}</span>
          </label>); })}</div>
      </section>
      <section>
        <h4 style={{ marginBottom: 6 }}>Game times</h4>
        {usingFixture ? <p className="note" style={{ marginBottom: 8 }}>{tbc ? 'The fixture has this round’s matchups and byes, but times aren’t out yet. Set them here once they’re announced: only the order matters.' : 'From the 2027 fixture. Change any club to override it.'}</p>
          : <p className="note" style={{ marginBottom: 8 }}>Pick when each club plays. Only the order matters, so the loophole planner knows who plays first.</p>}
        <div className="grid g2" style={{ gap: 8 }}>
          {CLUBS.map(cl => (
            <label key={cl} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <b style={{ width: 44 }}>{cl}</b>
              <select className="input" value={man[cl] ?? ''} onChange={e => setClub(cl, e.target.value)}>
                <option value="">{usingFixture ? times[cl]?.label : 'Not set'}</option>
                {GAME_SLOTS.map((g, i) => <option key={g} value={i}>{g}</option>)}
                <option value={BYE}>Bye</option>
              </select>
            </label>
          ))}
        </div>
        {Object.keys(man).length > 0 && <button className="btn small" style={{ marginTop: 10 }} onClick={() => update(s => { const f = { ...s.fix }; delete f[round]; return { fix: f }; })}>Clear my changes for this round</button>}
      </section>
    </Sheet>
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
    update(s => ({ sel: next, loops: (s.loops || []).filter(l => l.slot !== slot && 'E-' + l.pos !== slot && l.e !== id) }));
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
