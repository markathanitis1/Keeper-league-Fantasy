import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Real AFL venues, drawn to their true playing-field size (metres, length × width). */
export type VenueKey = 'mcg' | 'marvel' | 'adelaide' | 'optus' | 'scg' | 'gabba';
interface Venue {
  k: VenueKey; name: string; city: string; L: number; W: number;
  seats: string[]; roof: string; tiers: number;
  lights: 'lean' | 'tall' | 'halo' | 'none'; roofClosed?: boolean; hill?: boolean; heritage?: boolean;
}
export const VENUES: Venue[] = [
  { k: 'mcg', name: 'MCG', city: 'Melbourne', L: 160, W: 141, seats: ['#c9ccd4', '#e5e7ec', '#9aa3b5', '#1f2a44', '#3b5bdb'], roof: '#d9dde6', tiers: 3, lights: 'lean' },
  { k: 'marvel', name: 'Marvel Stadium', city: 'Docklands', L: 160, W: 129, seats: ['#2b2f3a', '#3a3f4d', '#1a5fb4', '#e5e7ec', '#11151d'], roof: '#5b6170', tiers: 3, lights: 'none', roofClosed: true },
  { k: 'adelaide', name: 'Adelaide Oval', city: 'Adelaide', L: 167, W: 124, seats: ['#e9e4d8', '#ffffff', '#0b2c5f', '#c8102e', '#9aa3b5'], roof: '#f3f1ea', tiers: 2, lights: 'tall', hill: true, heritage: true },
  { k: 'optus', name: 'Optus Stadium', city: 'Perth', L: 165, W: 130, seats: ['#c9a27a', '#b98b5f', '#e8d3b8', '#2a1f18', '#ffffff'], roof: '#f4f4f2', tiers: 3, lights: 'halo' },
  { k: 'scg', name: 'SCG', city: 'Sydney', L: 155, W: 136, seats: ['#1e5631', '#2e7d4a', '#e5e7ec', '#c8102e', '#9aa3b5'], roof: '#2f6b3f', tiers: 2, lights: 'tall', heritage: true },
  { k: 'gabba', name: 'The Gabba', city: 'Brisbane', L: 156, W: 138, seats: ['#7a1e3a', '#a8325a', '#e5e7ec', '#f2b705', '#2b2f3a'], roof: '#e2e4ea', tiers: 2, lights: 'tall' }
];

const S = 32; // depth of the stands around the fence, in metres

/** Deterministic crowd so it doesn't shimmer between renders. */
function crowd(v: Venue) {
  let x = v.L * 31 + v.W; const r = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const out: [number, number, string][] = [], a = v.L / 2, b = v.W / 2;
  const n = 2200;
  for (let i = 0; i < n; i++) {
    const t = r() * Math.PI * 2, d = 11 + r() * (S - 15);
    if (v.hill && Math.cos(t) < -0.86) continue; // Adelaide's grass hill at the northern end
    out.push([Math.cos(t) * (a + d), Math.sin(t) * (b + d), v.seats[Math.floor(r() * v.seats.length)]]);
  }
  return out;
}

function Drawing({ v, stretch }: { v: Venue; stretch?: boolean }) {
  const a = v.L / 2, b = v.W / 2, w = v.L + 2 * S, h = v.W + 2 * S, cx = w / 2, cy = h / 2;
  const dots = crowd(v);
  const ring = (d: number) => ({ rx: a + d, ry: b + d });
  const towers: [number, number][] = v.lights === 'none' || v.lights === 'halo' ? [] : [0.2, 0.8, 1.2, 1.8, 2.75, 3.55].map(f => [Math.cos(f * Math.PI / 2 + 0.35), Math.sin(f * Math.PI / 2 + 0.35)] as [number, number]);
  const goal = (dir: 1 | -1) => {
    const gx = cx + dir * a;
    return (
      <g key={dir}>
        <rect x={dir > 0 ? gx - 9 : gx} y={cy - 3.2} width="9" height="6.4" />
        <path d={`M ${gx} ${cy - 50} A 50 50 0 0 ${dir > 0 ? 0 : 1} ${gx} ${cy + 50}`} />
        {[-9.6, -3.2, 3.2, 9.6].map(o => <circle key={o} cx={gx} cy={cy + o} r={Math.abs(o) < 5 ? 0.9 : 0.6} fill="#fff" stroke="none" />)}
      </g>
    );
  };
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" aria-hidden="true" preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'}>
      <defs>
        <pattern id={`mow-${v.k}`} width="16" height={h} patternUnits="userSpaceOnUse"><rect width="8" height={h} fill="#3aa55c" /><rect x="8" width="8" height={h} fill="#32964f" /></pattern>
        <pattern id={`mowx-${v.k}`} width={w} height="16" patternUnits="userSpaceOnUse"><rect width={w} height="8" fill="#fff" fillOpacity=".035" /></pattern>
        <radialGradient id={`vig-${v.k}`} cx="50%" cy="50%" r="52%"><stop offset="65%" stopColor="#000" stopOpacity="0" /><stop offset="100%" stopColor="#000" stopOpacity=".25" /></radialGradient>
        <radialGradient id="lglow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff8d8" stopOpacity=".5" /><stop offset="1" stopColor="#fff8d8" stopOpacity="0" /></radialGradient>
        <linearGradient id={`roof-${v.k}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={v.roof} /><stop offset="1" stopColor={v.roof} stopOpacity=".7" /></linearGradient>
        <clipPath id={`field-${v.k}`}><ellipse cx={cx} cy={cy} rx={a} ry={b} /></clipPath>
      </defs>
      <rect width={w} height={h} rx="22" fill="#0b0f1a" />
      {/* outer roof edge */}
      <ellipse cx={cx} cy={cy} {...ring(S - 2)} fill={`url(#roof-${v.k})`} />
      {/* seating bowl */}
      <ellipse cx={cx} cy={cy} {...ring(S - 6)} fill="#1b2030" />
      {Array.from({ length: v.tiers - 1 }, (_, i) => <ellipse key={i} cx={cx} cy={cy} {...ring(11 + ((S - 13) * (i + 1)) / v.tiers)} fill="none" stroke="#0b0f1a" strokeWidth="2.2" />)}
      {dots.map(([x, y, f], i) => <rect key={i} x={cx + x - 0.7} y={cy + y - 0.6} width="1.4" height="1.2" rx=".3" fill={f} />)}
      {v.hill && <g>
        <path d={`M ${cx - a - 10} ${cy - b * 0.5} Q ${cx - a - S + 6} ${cy} ${cx - a - 10} ${cy + b * 0.5} Z`} fill="#3f8f4a" />
        {[-0.32, -0.12, 0.1, 0.3].map(o => <circle key={o} cx={cx - a - S + 16} cy={cy + o * b} r="6.5" fill="#2d6e36" stroke="#245a2c" />)}
      </g>}
      {v.heritage && <rect x={cx - 22} y={cy - b - S + 7} width="44" height="12" rx="2" fill={v.k === 'scg' ? '#2f6b3f' : '#1f4d2c'} stroke="#e9e4d8" strokeWidth="1" />}
      {v.roofClosed && <g>
        <ellipse cx={cx} cy={cy} rx={a + S - 4} ry={b + S - 4} fill="none" stroke="#7a8194" strokeWidth="5" />
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1={cx - a + (i * v.L) / 8} y1={cy - b - S + 4} x2={cx - a + (i * v.L) / 8} y2={cy + b + S - 4} stroke="#ffffff" strokeOpacity=".05" strokeWidth="2" />)}
      </g>}
      {v.lights === 'halo' && <ellipse cx={cx} cy={cy} rx={a + S - 9} ry={b + S - 9} fill="none" stroke="#ffffff" strokeOpacity=".75" strokeWidth="3" strokeDasharray="1 3" />}
      {/* big screens at each end */}
      {[-1, 1].map(d => <rect key={d} x={cx + d * (a + S - 14) - 3} y={cy - 14} width="6" height="28" rx="1.5" fill="#0d1220" stroke="#5aa9ff" strokeOpacity=".7" />)}
      {/* fence and signage */}
      <ellipse cx={cx} cy={cy} {...ring(9)} fill="#10172a" />
      <ellipse cx={cx} cy={cy} {...ring(6)} fill="none" stroke="var(--acc)" strokeWidth="2.4" strokeDasharray="14 4" />
      <ellipse cx={cx} cy={cy} {...ring(3.5)} fill="#2a8a48" />
      {/* the playing field */}
      <g clipPath={`url(#field-${v.k})`}>
        <rect width={w} height={h} fill={`url(#mow-${v.k})`} /><rect width={w} height={h} fill={`url(#mowx-${v.k})`} /><rect width={w} height={h} fill={`url(#vig-${v.k})`} />
      </g>
      <g fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="0.9">
        <ellipse cx={cx} cy={cy} rx={a} ry={b} />
        <g clipPath={`url(#field-${v.k})`}>{goal(1)}{goal(-1)}</g>
        <rect x={cx - 25} y={cy - 25} width="50" height="50" />
        <circle cx={cx} cy={cy} r="5" /><circle cx={cx} cy={cy} r="1.5" />
        <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 5} />
      </g>
      {towers.map(([ux, uy], i) => {
        const tx = cx + ux * (a + S - 6), ty = cy + uy * (b + S - 6);
        const ix = cx + ux * (a + S - (v.lights === 'lean' ? 16 : 6)), iy = cy + uy * (b + S - (v.lights === 'lean' ? 16 : 6));
        return <g key={i}><circle cx={ix} cy={iy} r="20" fill="url(#lglow)" /><line x1={tx} y1={ty} x2={ix} y2={iy} stroke="#c9ced8" strokeWidth="1.6" /><rect x={ix - 5} y={iy - 3} width="10" height="6" rx="1" fill="#fffbe6" stroke="#9aa2b8" strokeWidth=".5" transform={`rotate(${(Math.atan2(uy, ux) * 180) / Math.PI + 90} ${ix} ${iy})`} /></g>;
      })}
    </svg>
  );
}

/** Positions on the field, as % of length (x: defence 0 → attack 100) and width (y). */
export const SPOTS: Record<string, [number, number]> = {
  DEF3: [11, 32], DEF4: [8, 50], DEF5: [11, 68],
  DEF0: [26, 18], DEF1: [24, 50], DEF2: [26, 82],
  MID0: [39, 35], MID1: [50, 31], MID2: [61, 35],
  RUC0: [50, 50],
  MID3: [39, 65], MID4: [50, 69], MID5: [61, 65],
  MID6: [50, 8], MID7: [50, 92],
  FWD3: [74, 18], FWD4: [76, 50], FWD5: [74, 82],
  FWD0: [89, 32], FWD1: [92, 50], FWD2: [89, 68]
};

/** Phone (portrait) spots as % of the field box (left, top): attack at the top, six mids around the ruck in the square, wings out wide. */
export const PORT: Record<string, [number, number]> = {
  FWD0: [27, 12], FWD1: [50, 8], FWD2: [73, 12],
  FWD3: [16, 25], FWD4: [50, 24], FWD5: [84, 25],
  MID0: [33, 37], MID1: [67, 37], MID2: [27, 50], MID3: [73, 50], MID4: [33, 63], MID5: [67, 63],
  RUC0: [50, 50], MID6: [7, 50], MID7: [93, 50],
  DEF0: [16, 75], DEF1: [50, 76], DEF2: [84, 75],
  DEF3: [27, 88], DEF4: [50, 92], DEF5: [73, 88]
};

/** A real ground with the 22 placed by position. Landscape when there's room, portrait on phones. */
export function Ground({ venue, chip, label }: { venue: VenueKey; chip: (k: string) => ReactNode; label: string }) {
  const v = VENUES.find(x => x.k === venue) || VENUES[0];
  const box = useRef<HTMLDivElement>(null);
  const [land, setLand] = useState(true);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setLand(el.clientWidth >= 640));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const w = v.L + 2 * S, h = v.W + 2 * S;
  const fx = (S / w) * 100, fy = (S / h) * 100;
  // On a phone the ground stands up and is stretched lengthways so all 22 fit; laptops get the true shape.
  const K = 1.7, k = (w * K) / h;
  return (
    <div ref={box} className={'ground ' + (land ? 'land' : 'port')} role="group" aria-label={`${label} at the ${v.name}`}>
      <div className="ground-in" style={{ aspectRatio: land ? `${w} / ${h}` : `${h} / ${w * K}` }}>
        <div className={'ground-svg' + (land ? '' : ' rot')} style={land ? undefined : { width: `${k * 100}%`, height: `${100 / k}%` }}><Drawing v={v} stretch={!land} /></div>
        <div className="field" style={land ? { left: `${fx}%`, right: `${fx}%`, top: `${fy}%`, bottom: `${fy}%` } : { left: `${fy}%`, right: `${fy}%`, top: `${fx}%`, bottom: `${fx}%` }}>
          {Object.entries(SPOTS).map(([k, [x, y]]) => (
            <div key={k} className="spot" style={land ? { left: `${x}%`, top: `${y}%` } : { left: `${PORT[k][0]}%`, top: `${PORT[k][1]}%` }}>{chip(k)}</div>
          ))}
        </div>
        <span className="ground-tag">{v.name} · {v.city} · {v.L} × {v.W}m</span>
      </div>
    </div>
  );
}
