import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../app-context';
import type { Player } from '../engine/types';
import { Face, PosBadges, StarBtn } from '../ui/kit';
import { isBreakout } from '../engine/model';

type Col = 'name' | 'team' | 'a' | 'proj' | 'av' | 'l5' | 'g' | 'a25' | 'tog' | 'cba' | 'ki' | 'kv' | 'risk' | 'dr';
const COLS: { k: Col; label: string; title: string; num?: boolean }[] = [
  { k: 'team', label: 'Fantasy team', title: 'Who has him in The Sippy Cup' },
  { k: 'a', label: 'Age', title: 'Age', num: true },
  { k: 'proj', label: '2027 proj', title: 'Our blended 2027 projection', num: true },
  { k: 'av', label: '2026 avg', title: '2026 average', num: true },
  { k: 'l5', label: 'Last 5', title: 'Average of his last 5 games', num: true },
  { k: 'g', label: 'Games', title: '2026 games played', num: true },
  { k: 'a25', label: '2025 avg', title: '2025 average', num: true },
  { k: 'tog', label: 'TOG %', title: 'Time on ground, 2026', num: true },
  { k: 'cba', label: 'CBA %', title: 'Centre bounce attendance, last 6 rounds (season)', num: true },
  { k: 'ki', label: 'Kick-ins', title: 'Kick-ins a game, last 6 (season)', num: true },
  { k: 'kv', label: 'Keeper value', title: 'Keeper value: three seasons above a replacement player', num: true },
  { k: 'risk', label: 'Stability', title: 'Steady, some risk or up and down', num: true },
  { k: 'dr', label: 'Draft rank', title: 'Draft score rank across every player (lower is better)', num: true }
];
const n1 = (v: number | null | undefined) => (v == null ? '–' : Math.round(v * 10) / 10);

export function Players() {
  const { c, openPlayer } = useApp();
  const [q, setQ] = useState('');
  const [pos, setPos] = useState('ALL');
  const [team, setTeam] = useState('all');
  const [sort, setSort] = useState<{ k: Col; up: boolean }>({ k: 'proj', up: false });
  const [limit, setLimit] = useState(100);
  const [phone] = useState(() => matchMedia('(max-width: 640px)').matches);

  const pick = useMemo(() => { const m: Record<string, number> = {}; c.S.draft.forEach((d, i) => { if (d.id) m[d.id] = i + 1; }); return m; }, [c]);
  const teamOf = (p: Player) => c.owner(p);
  const val: Record<Col, (p: Player) => number | string> = {
    name: p => p.name, team: p => teamOf(p) || '~', a: p => p.a, proj: p => p.proj, av: p => p.av ?? -1, l5: p => p.l5 ?? -1, g: p => p.g ?? -1,
    a25: p => p.a25 ?? -1, tog: p => p.tog ?? -1, cba: p => p.cba6 ?? p.cba ?? -1, ki: p => p.ki6 ?? p.ki ?? -1, kv: p => p.kv, risk: p => p.risk, dr: p => p.dr
  };
  const ql = q.trim().toLowerCase();
  const rows = useMemo(() => {
    const r = c.P.filter(p => {
      const o = teamOf(p);
      if (pos !== 'ALL' && !p.pos.includes(pos as never)) return false;
      if (team === 'fa' && o) return false;
      if (team === 'owned' && !o) return false;
      if (team === 'drafted' && !(p.id in pick)) return false;
      if (team !== 'all' && team !== 'fa' && team !== 'owned' && team !== 'drafted' && o !== team) return false;
      return !ql || (p.name + ' ' + p.c + ' ' + o).toLowerCase().includes(ql);
    });
    const f = val[sort.k], dir = sort.up ? 1 : -1;
    // Text columns and "lower is better" columns sort ascending first.
    return r.sort((a, b) => { const x = f(a), y = f(b); return (typeof x === 'string' ? String(x).localeCompare(String(y)) : (x as number) - (y as number)) * dir; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, ql, pos, team, sort, pick]);
  const ascFirst: Col[] = ['name', 'team', 'a', 'risk', 'dr'];
  const by = (k: Col) => setSort(s => (s.k === k ? { k, up: !s.up } : { k, up: ascFirst.includes(k) }));
  const arrow = (k: Col) => (sort.k === k ? (sort.up ? ' ▲' : ' ▼') : '');
  const aria = (k: Col) => (sort.k === k ? (sort.up ? 'ascending' : 'descending') : 'none') as 'ascending' | 'descending' | 'none';
  const shown = rows.slice(0, limit);
  const stab = (p: Player) => !(p.cg ?? 0) ? ['Unknown', ''] : p.risk >= 0.5 ? ['Up and down', 'hot'] : p.risk >= 0.25 ? ['Some risk', 'gold'] : ['Steady', 'ok'];

  return (
    <div className="stack">
      <div className="section-h"><div><h2>Every player</h2><p>All {c.P.length} players with their key numbers and who has them. {phone ? 'Pick how to sort below' : 'Tap a column to sort'}, tap a player for his full card.</p></div></div>
      <div className="board-tools">
        <label className="sr" htmlFor="pq">Search players</label>
        <div style={{ position: 'relative', flex: '2 1 260px' }}>
          <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: 12, color: 'var(--mute)' }} />
          <input id="pq" className="input" style={{ paddingLeft: 36 }} placeholder="Search a player, club or fantasy team" value={q} onChange={e => { setQ(e.target.value); setLimit(100); }} />
        </div>
        <label className="sr" htmlFor="ppos">Position</label>
        <select id="ppos" className="input" style={{ width: 'auto', flex: '1 1 150px' }} value={pos} onChange={e => setPos(e.target.value)}>
          <option value="ALL">All positions</option>{['DEF', 'MID', 'RUC', 'FWD'].map(x => <option key={x} value={x}>{x}</option>)}
        </select>
        <label className="sr" htmlFor="pteam">Fantasy team</label>
        <select id="pteam" className="input" style={{ width: 'auto', flex: '1 1 150px' }} value={team} onChange={e => setTeam(e.target.value)}>
          <option value="all">Every player</option><option value="fa">Free agents</option><option value="owned">On a team</option>{c.S.draft.length > 0 && <option value="drafted">Drafted this year</option>}
          <optgroup label="Fantasy teams">{c.TEAMS.map(t => <option key={t} value={t}>{t === c.S.me ? `${t} (you)` : t}</option>)}</optgroup>
        </select>
      </div>
      {phone && <label className="row" style={{ gap: 8 }}><span className="sm m">Sort by</span>
        <select className="input" style={{ width: 'auto' }} value={sort.k} onChange={e => { const k = e.target.value as Col; setSort({ k, up: ascFirst.includes(k) }); }}>
          <option value="name">Name</option>{COLS.map(col => <option key={col.k} value={col.k}>{col.label}</option>)}
        </select>
        <button className="btn small" onClick={() => setSort(s => ({ ...s, up: !s.up }))} aria-label="Reverse order">{sort.up ? '▲' : '▼'}</button></label>}
      <p className="note">{rows.length} player{rows.length === 1 ? '' : 's'}{rows.length > limit ? `, showing ${limit}` : ''}.</p>
      {phone ? <div className="pcards">{shown.map(p => {
        const o = teamOf(p), mine = o && o === c.S.me, [sl, sc] = stab(p);
        return (
          <article key={p.id} className={'card pc-row click' + (mine ? ' mine' : '')} onClick={() => openPlayer(p.id)}>
            <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
              <Face p={p} />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="name">{p.name}</div>
                <div className="row sm m" style={{ gap: 6 }}>{p.c} <PosBadges pos={p.pos} /> · {p.a}yo{isBreakout(p) && <span className="tag info">Breakout</span>}{p.out && <span className="tag hot">Out</span>}</div>
                <div className="sm" style={{ marginTop: 2 }}>{o ? <span className={mine ? 'hi' : ''}>{mine ? 'Your team' : o}{p.id in pick ? ` · pick ${pick[p.id]}` : ''}{!c.active(p) ? ' · rookie list' : ''}</span> : <span className="m">Free agent</span>}</div>
              </div>
              <span onClick={e => e.stopPropagation()}><StarBtn id={p.id} name={p.name} /></span>
            </div>
            <dl className="pc-stats">
              <div><dt>2027</dt><dd>{n1(p.proj)}</dd></div><div><dt>2026</dt><dd>{n1(p.av)}</dd></div><div><dt>Last 5</dt><dd>{n1(p.l5)}</dd></div>
              <div><dt>Games</dt><dd>{p.g ?? '–'}</dd></div><div><dt>2025</dt><dd>{n1(p.a25)}</dd></div><div><dt>TOG</dt><dd>{n1(p.tog)}</dd></div>
              <div><dt>CBA</dt><dd>{n1(p.cba6 ?? p.cba)}</dd></div><div><dt>KV</dt><dd>{n1(p.kv)}</dd></div><div><dt>Rank</dt><dd>{p.dr}</dd></div>
            </dl>
            <span className={'tag ' + sc} title={p.riskWhy.join('; ')}>{sl}</span>
          </article>
        );
      })}</div> :
      <div className="tbl-wrap plist">
        <table>
          <thead><tr>
            <th className="stick" aria-sort={aria('name')}><button onClick={() => by('name')}>Player{arrow('name')}</button></th>
            {COLS.map(col => <th key={col.k} className={col.num ? 'r' : ''} title={col.title} aria-sort={aria(col.k)}><button onClick={() => by(col.k)}>{col.label}{arrow(col.k)}</button></th>)}
          </tr></thead>
          <tbody>{shown.map(p => {
            const o = teamOf(p), mine = o && o === c.S.me, [sl, sc] = stab(p);
            return (
              <tr key={p.id} className={'click' + (mine ? ' mine' : '')} onClick={() => openPlayer(p.id)}>
                <td className="stick">
                  <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                    <span onClick={e => e.stopPropagation()}><StarBtn id={p.id} name={p.name} /></span>
                    <Face p={p} size="sm" />
                    <span style={{ minWidth: 0 }}>
                      <button className="lk name" onClick={e => { e.stopPropagation(); openPlayer(p.id); }}>{p.name}</button>
                      <span className="sub row" style={{ gap: 6 }}><span className="sm m">{p.c}</span><PosBadges pos={p.pos} />{isBreakout(p) && <span className="tag info">Breakout</span>}{p.out && <span className="tag hot">Out</span>}</span>
                    </span>
                  </div>
                </td>
                <td>{o ? <><span className={mine ? 'hi' : ''}>{mine ? 'You' : o}</span>{p.id in pick ? <span className="sm m"> · pick {pick[p.id]}</span> : null}{!c.active(p) ? <span className="sm m"> · rookie list</span> : null}</> : <span className="m">Free agent</span>}</td>
                <td className="r num">{p.a}</td>
                <td className="r num"><b>{n1(p.proj)}</b></td>
                <td className="r num">{n1(p.av)}</td>
                <td className="r num">{n1(p.l5)}</td>
                <td className="r num">{p.g ?? '–'}</td>
                <td className="r num">{n1(p.a25)}</td>
                <td className="r num">{n1(p.tog)}</td>
                <td className="r num">{p.cba6 == null && p.cba == null ? '–' : <>{n1(p.cba6 ?? p.cba)}<span className="m sm"> ({n1(p.cba)})</span></>}</td>
                <td className="r num">{p.ki6 == null && p.ki == null ? '–' : <>{n1(p.ki6 ?? p.ki)}<span className="m sm"> ({n1(p.ki)})</span></>}</td>
                <td className="r num">{n1(p.kv)}</td>
                <td className="r"><span className={'tag ' + sc} title={p.riskWhy.join('; ')}>{sl}</span></td>
                <td className="r num">{p.dr}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>}
      {rows.length > limit && <button className="btn" style={{ alignSelf: 'center' }} onClick={() => setLimit(l => l + 150)}>Show more ({rows.length - limit} left)</button>}
    </div>
  );
}
