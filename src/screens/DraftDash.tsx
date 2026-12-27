import { SkipForward, Sparkles } from 'lucide-react';
import { useApp } from '../app-context';
import { recommend } from '../engine/analysis';
import { myPickPlan, waitAdvice } from '../engine/insight';
import { passPick } from '../actions';
import { Face, PlayerTags, PosBadges, StarBtn, posColour, who } from '../ui/kit';
import type { Line, Player } from '../engine/types';

const LN: Line[] = ['DEF', 'MID', 'RUC', 'FWD'];
const ord = (n: number) => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');

/** The draft-room dashboard: bento tiles up top, trading cards for the next-best picks. */
export function DraftDash({ onDraft, onGrid }: { onDraft: (p: Player) => void; onGrid: () => void }) {
  const { c, clockOverride, setClockOverride, toast, openPlayer } = useApp();
  const me = c.S.me, ct = c.clockTeam(clockOverride), mine = ct === me, n = c.S.draft.length;
  const { recs, avgAge, note } = recommend(c, me || ct);
  const away = c.nextMine(), picks = c.myPicks();
  const totals = c.TEAMS.map(t => ({ t, v: c.teamLineup(t).total })).sort((a, b) => b.v - a.v);
  const bestRank = totals.findIndex(x => x.t === me) + 1;
  const ages = c.TEAMS.map(t => ({ t, a: c.age(c.roster(t)) })).sort((a, b) => a.a - b.a);
  const ageRank = ages.findIndex(x => x.t === me) + 1;
  const myLu = me ? c.teamLineup(me) : null;
  const str = LN.map(l => {
    const sum = (t: string) => c.teamLineup(t).on[l].reduce((s, p) => s + p.proj, 0);
    const vals = c.TEAMS.map(sum), top = Math.max(...vals, 1), low = Math.min(...vals), avg = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    const m = me ? sum(me) : 0;
    return { l, pct: 12 + 88 * ((m - low) / ((top - low) || 1)), vsAvg: m - avg, open: myLu ? myLu.open[l] : 0 };
  });
  const plan = myPickPlan(c).slice(0, 4);
  const top = recs[0], rest = recs.slice(1);
  const availRank = top ? [...c.avail()].sort((a, b) => a.score - b.score).findIndex(p => p.id === top.p.id) + 1 : 0;
  const full = c.spots(ct) === 0;
  const label = mine ? 'Draft him' : `Draft for ${ct}`;

  return (
    <section className="dash" aria-label="Draft dashboard">
      <div className="bento">
        {top && (
          <article className="tile hero" style={{ ['--pc' as string]: posColour(top.p) }}>
            <div className="tile-h">{mine || !me ? 'Top pick now' : 'Top pick for you'}<span className="hero-star"><StarBtn id={top.p.id} name={top.p.name} /></span></div>
            <div className="hero-body">
              <button className="hero-face" onClick={() => openPlayer(top.p.id)} aria-label={`Open ${top.p.name}`}><Face p={top.p} size="lg" /></button>
              <div style={{ minWidth: 0 }}>
                <button className="hero-nm" onClick={() => openPlayer(top.p.id)}>{top.p.name}</button>
                <div className="hero-mt">{who(top.p)} <PosBadges pos={top.p.pos} /></div>
              </div>
            </div>
            <div className="hero-sc">
              <div><b>{top.p.proj}</b><span>2027 proj</span></div>
              <div><b>{top.p.kv}</b><span>Keeper value</span></div>
              <div><b>{availRank ? ord(availRank) : '–'}</b><span>On the board</span></div>
            </div>
            {(() => { const w = waitAdvice(c, top.p); return w && <div className={'wait ' + (w.now ? 'now' : 'later')}><b>{w.short}</b> {w.text}</div>; })()}
            <div className="hero-tags">
              {top.fills && <span className="tag ok">Fills {top.fills}</span>}
              {top.gone === true && <span className="tag hot">Likely gone before your pick</span>}
              {top.gone === false && <span className="tag ok">Should reach you</span>}
              <PlayerTags p={top.p} max={3} />
            </div>
            <button className="btn pri hero-go" onClick={() => onDraft(top.p)}>{label} →</button>
          </article>
        )}
        <article className={'tile clk' + (mine ? ' mine' : '')}>
          <div className="tile-h">Pick {n + 1} · R{Math.floor(n / 12) + 1} · on the clock</div>
          <div className="clk-team">{mine ? 'You’re up' : ct}</div>
          {full && <p className="sm">{ct} has a full list. Pass or record a trade.</p>}
          <div className="row" style={{ marginTop: 'auto', gap: 6 }}>
            {!c.S.order.length && <select className="input small" aria-label="Team picking" value={ct} onChange={e => setClockOverride(e.target.value)}>{c.TEAMS.map(t => <option key={t}>{t}</option>)}</select>}
            <button className="btn small glass" onClick={() => { passPick(ct); toast('Pick passed'); }}><SkipForward size={14} aria-hidden="true" />Pass</button>
          </div>
        </article>
        <article className="tile">
          <div className="tile-h">You pick in</div>
          <div className="tile-big">{away == null ? '–' : away === 0 ? 'Now' : away}</div>
          <div className="tile-sub">{picks.length ? `picks #${picks.slice(0, 3).join(', #')}${picks.length > 3 ? '…' : ''}` : 'no picks left'}</div>
        </article>
        <article className="tile">
          <div className="tile-h">Best 22</div>
          <div className="tile-big">{myLu ? Math.round(myLu.total) : '–'}</div>
          <div className="tile-sub">{bestRank ? `${ord(bestRank)} of ${c.TEAMS.length} right now` : ''}</div>
        </article>
        <article className="tile">
          <div className="tile-h">Average age</div>
          <div className="tile-big">{avgAge.toFixed(1)}</div>
          <div className="tile-sub">{ageRank === 1 ? 'Youngest list' : ageRank ? `${ord(ageRank)} youngest` : ''}</div>
        </article>
        <article className="tile plan">
          <div className="tile-h">Your pick plan<button className="lk sm" onClick={onGrid}>Full grid</button></div>
          {plan.length ? plan.map(x => (
            <button key={x.k} className="plan-row" onClick={x.p ? () => openPlayer(x.p!.id) : undefined}>
              <span className="pr-k">#{x.k + 1}</span>
              {x.p ? <Face p={x.p} size="sm" /> : <span />}
              <span className="pr-n">{x.p ? x.p.name : 'Spare pick'}</span>
              <span className="pr-p">{x.p ? x.p.p : 'trade it'}</span>
              <span className="pr-v">{x.p ? x.p.proj : ''}</span>
            </button>
          )) : <p className="m sm">No picks left.</p>}
        </article>
        <article className="tile str">
          <div className="tile-h">Position strength <span className="m sm" style={{ textTransform: 'none', letterSpacing: 0 }}>bar: worst to best in league · number: vs average</span></div>
          <div className="pstr">
            {str.map(s => (
              <div key={s.l} className="sb" title={`${s.l}: ${s.vsAvg >= 0 ? '+' : ''}${Math.round(s.vsAvg)} on the league average`}>
                <span className="sb-v">{s.vsAvg >= 0 ? '+' : ''}{Math.round(s.vsAvg)}</span>
                <i style={{ height: `${Math.max(6, s.pct)}%`, background: `var(--${s.l})` }} />
                <span className="sb-l">{s.l}{s.open ? <em> · {s.open} open</em> : null}</span>
              </div>
            ))}
          </div>
        </article>
      </div>

      {rest.length > 0 && <>
        <div className="section-h" style={{ marginTop: 6 }}><div><h2><Sparkles size={18} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--acc)' }} />Next best options</h2><p className="sm">{note}</p></div></div>
        <div className="deck">
          {rest.map(({ p, fills, gone }, i) => (
            <article key={p.id} className="fcard" style={{ ['--pc' as string]: posColour(p) }} onClick={() => openPlayer(p.id)}>
              <div className="fc-h"><span className="fc-pj">{p.proj}</span><span className="fc-ps">{p.pos.join('/')}</span></div>
              <div className="fc-face"><Face p={p} size="lg" /></div>
              <div className="fc-nm"><span>{p.name.split(' ')[0]}</span><b>{p.name.split(' ').slice(1).join(' ')}</b></div>
              <div className="fc-st"><div><b>{p.a}</b>age</div><div><b>{p.kv}</b>kv</div><div><b>{p.c}</b>club</div></div>
              <div className="fc-tag">{(() => { const w = waitAdvice(c, p); return w ? w.short : gone === true ? 'Likely gone before you' : fills ? `Fills ${fills}` : `Option ${i + 2}`; })()}</div>
              <div className="row" style={{ gap: 6 }} onClick={e => e.stopPropagation()}>
                <button className="btn small grow" onClick={() => onDraft(p)}>Draft</button>
                <StarBtn id={p.id} name={p.name} />
              </div>
            </article>
          ))}
        </div>
      </>}
    </section>
  );
}
