import { isBreakout } from '../engine/model';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Star, X } from 'lucide-react';
import { toggleFav } from '../actions';
import type { Player } from '../engine/types';
import { sgn } from '../engine/model';
import { useApp } from '../app-context';

export const CLUB_COLOURS: Record<string, [string, string]> = {
  ADE: ['#002b5c', '#e21937'], BL: ['#7c003e', '#0055a3'], CAR: ['#031a29', '#cfd8e3'], COL: ['#111', '#fff'], ESS: ['#111', '#cc2031'],
  FRE: ['#2a0d54', '#fff'], GEE: ['#001f3d', '#fff'], GC: ['#c8312c', '#f6bd00'], GWS: ['#e0531c', '#4a4f55'], HAW: ['#4d2004', '#fbbf15'],
  MEL: ['#0f1131', '#cc2031'], NM: ['#013b9f', '#fff'], PA: ['#007d99', '#111'], RIC: ['#111', '#fed102'], STK: ['#d40c04', '#111'],
  SYD: ['#d4141b', '#fff'], WCE: ['#0a2ad0', '#ffd200'], WB: ['#014896', '#e21937'], TAS: ['#00573f', '#fff']
};

const photoKey = (id: string) => 'hq-ph-' + id;
export const getPhoto = (id: string) => { try { return localStorage.getItem(photoKey(id)); } catch { return null; } };
export function savePhoto(id: string, file: File): Promise<void> {
  return new Promise((ok, bad) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!, m = Math.min(img.width, img.height);
      g.drawImage(img, (img.width - m) / 2, (img.height - m) / 4, m, m, 0, 0, 128, 128);
      URL.revokeObjectURL(u);
      try { localStorage.setItem(photoKey(id), c.toDataURL('image/jpeg', 0.82)); ok(); } catch (e) { bad(e); }
    };
    img.onerror = bad;
    img.src = u;
  });
}

export function Face({ p, size = '' }: { p: Player; size?: '' | 'sm' | 'lg' }) {
  const { photoTick } = useApp();
  void photoTick;
  const ph = getPhoto(p.id), c = CLUB_COLOURS[p.c] || ['#444', '#fff'];
  const initials = p.name.split(' ').map(w => w[0]).join('').slice(0, 2);
  return ph
    ? <img className={'face ' + size} src={ph} alt="" style={{ borderColor: c[1] }} />
    : <span className={'face ' + size} aria-hidden="true" style={{ background: c[0], borderColor: c[1] }}>{initials}</span>;
}

export function PosBadges({ pos }: { pos: string[] }) {
  return <span className="pos" aria-label={pos.join(' and ')}>{pos.map(x => <i key={x} style={{ background: `var(--${x})` }}>{x}</i>)}</span>;
}

export function PlayerTags({ p, max = 99 }: { p: Player; max?: number }) {
  const { c } = useApp();
  const S = c.S, g = S.gut[p.id], t: ReactNode[] = [];
  if (p.out) t.push(<span key="out" className="tag hot">Out for 2027</span>);
  if (p.early === 2) t.push(<span key="e2" className="tag hot">Goes early</span>);
  else if (p.early === 1) t.push(<span key="e1" className="tag hot">Might go early</span>);
  if (g?.adj) t.push(<span key="adj" className="tag info" title={g.note}>Your adj {sgn(g.adj)}</span>);
  if (S.flag[p.id] === 'keep') t.push(<span key="k" className="tag hot">Untouchable</span>);
  if (S.flag[p.id] === 'sell') t.push(<span key="s" className="tag gold">Trade at evens</span>);
  if (p.rk) t.push(<span key="rk" className="tag">Rookie list</span>);
  if (p.dp) t.push(<span key="dp" className="tag gold">Draftee #{p.dp}</span>);
  if (p.risk >= 0.5 && (p.cg ?? 0) > 0) t.push(<span key="ud" className="tag hot" title={p.riskWhy.join('; ')}>Up and down</span>);
  else if (p.risk <= 0.12 && (p.g ?? 0) >= 18) t.push(<span key="st" className="tag ok" title="Played most games, steady scoring and role">Steady</span>);
  if (isBreakout(p)) t.push(<span key="bk" className="tag info" title={p.brkWhy.join('; ')}>Breakout</span>);
  if (p.sleeper) t.push(<span key="sl" className="tag gold">Sleeper</span>);
  if (p.hype) t.push(<span key="hy" className="tag hot">Hype</span>);
  if (p.cbaUp) t.push(<span key="cba" className="tag ok">CBA ↑ {Math.round(p.cba!)}→{Math.round(p.cba6!)}%</span>);
  if (p.kiUp) t.push(<span key="ki" className="tag ok">Kick-ins ↑</span>);
  if (p.old) t.push(<span key="old" className="tag gold">New club: {p.old} → {p.c}</span>);
  if (p.rl) t.push(<span key="rl" className="tag">RL eligible</span>);
  if (p.c === 'TAS') t.push(<span key="tas" className="tag hot">Tasmania: no games till 2028</span>);
  if (!t.length) return null;
  return <span className="tags">{t.slice(0, max)}{t.length > max && <span className="tag">+{t.length - max}</span>}</span>;
}

export function Spark({ r }: { r?: (number | null)[] }) {
  if (!r || Math.max(...r.map(v => v || 0)) < 5) return null;
  return <span className="spark" aria-hidden="true">{r.slice(-12).map((v, i) => <i key={i} style={{ height: v == null ? 1 : Math.max(1, (v / 100) * 22), opacity: v == null ? 0.3 : 1 }} />)}</span>;
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</div>;
}

export function Sheet({ open, onClose, title, children, side }: { open: boolean; onClose: () => void; title: string; children: ReactNode; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  // On a laptop a "side" sheet opens as a panel (not modal), so the page behind stays usable.
  const panel = !!side && typeof matchMedia !== 'undefined' && matchMedia('(min-width: 1100px)').matches;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { if (panel) d.show(); else d.showModal(); }
    if (!open && d.open) d.close();
  }, [open, panel]);
  useEffect(() => {
    if (!open || !panel) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open, panel, onClose]);
  return (
    <dialog ref={ref} className={'sheet' + (panel ? ' side-panel' : '')} aria-label={title} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      {open && <div className="sheet-in">
        <button className="btn icon ghost sheet-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        {children}
      </div>}
    </dialog>
  );
}

export function Bar({ label, value, max, me, right }: { label: ReactNode; value: number; max: number; me?: boolean; right: ReactNode }) {
  return (
    <div className={'bar' + (me ? ' me' : '')}>
      <span className="lbl">{label}</span>
      <span className="track" aria-hidden="true"><span className="fill" style={{ display: 'block', width: `${Math.max(2, (value / (max || 1)) * 100)}%` }} /></span>
      <b>{right}</b>
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState('');
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 3200); return () => clearTimeout(t); }, [msg]);
  return { msg, show: setMsg, node: msg ? <div className="toast" role="status">{msg}</div> : null };
}

export const who = (p: Player) => `${p.c} · ${p.a}yo`;

export function StarBtn({ id, name }: { id: string; name: string }) {
  const { c } = useApp();
  const on = c.S.fav.includes(id);
  return (
    <button className="star" aria-pressed={on} aria-label={on ? `Remove ${name} from shortlist` : `Add ${name} to shortlist`} title={on ? 'On your shortlist' : 'Add to shortlist'}
      onClick={e => { e.stopPropagation(); toggleFav(id); }}>
      <Star size={19} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
}

export const posColour = (p: Player) => `var(--${p.pos.includes('FWD') ? 'FWD' : p.pos[0]})`;
