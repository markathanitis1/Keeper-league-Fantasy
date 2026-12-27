export type Pos = 'DEF' | 'MID' | 'RUC' | 'FWD';
export type Line = Pos | 'UTL';
export type Mode = 'contend' | 'lean' | 'balanced' | 'rebuild';

export const POS: Pos[] = ['DEF', 'MID', 'RUC', 'FWD'];
export const LINES: Line[] = ['DEF', 'MID', 'RUC', 'FWD', 'UTL'];
export const START: Record<Line, number> = { DEF: 6, MID: 8, RUC: 1, FWD: 6, UTL: 1 };
export const LIST = 30;
export const KEEP_MAX = 17;
export const KEEP_MIN = 10;
export const TEAMS_N = 12;

/** A player as stored in league.json (short keys keep the file small). */
export interface RawPlayer {
  n: string; c: string; p: string; o?: string; a: number;
  cg?: number; s?: number; pj: number; av?: number; l5?: number; l3?: number; l1?: number;
  g?: number; tog?: number; cr?: number; er?: number;
  cba?: number; cba6?: number; cbaE?: number; cbaR?: (number | null)[];
  ki?: number; ki6?: number; old?: string; rk?: number;
  dp?: number; dt?: string[]; ds?: string; dc?: [string, number, number][];
  kb?: number; kc?: number; kx?: number; ks?: number;
  a25?: number; a24?: number; l10?: number; h1?: number; h2?: number; adj?: number; kpos?: string;
  id?: string;
}

export interface Player extends RawPlayer {
  id: string;
  name: string;
  pos: Pos[];
  my: number;       // our projection
  proj: number;     // blended 2027 projection
  y: number[];      // 2027, 2028, 2029
  kv: number;       // keeper value
  rv: number;       // keeper-value rank
  kr: number | null;// personal rank for the chosen strategy
  score: number;    // blended draft score (lower is better)
  dr: number;       // draft rank across all players
  early: number;    // 2 goes early, 1 might
  out: boolean;     // injured for 2027
  rl: boolean;      // rookie-list eligible
  cbaUp: boolean;
  kiUp: boolean;
  sleeper: boolean;
  risk: number;     // 0 steady to 1 up and down (games, year swing, form drop, role change)
  riskWhy: string[];
  brk: number;      // breakout signal 0-100 for players in their 3rd or 4th season (0 if not eligible)
  brkWhy: string[];
  hype: boolean;
}

export type Design = 'boss' | 'mcg' | 'sherrin' | 'flood' | 'day';
export const DESIGNS: { k: Design; name: string; blurb: string; scheme: 'dark' | 'light'; sw: string[] }[] = [
  { k: 'boss', name: 'Hugo Boss', blurb: 'Midnight with violet and mint', scheme: 'dark', sw: ['#0b0b12', '#15151f', '#7c5cff', '#00e0b8'] },
  { k: 'mcg', name: 'Grand Final', blurb: 'Navy and premiership gold', scheme: 'dark', sw: ['#06102a', '#0e1d42', '#f2b705', '#5aa9ff'] },
  { k: 'sherrin', name: 'Sherrin', blurb: 'Leather red and warm tan', scheme: 'dark', sw: ['#140b09', '#231511', '#ff5233', '#f2c27a'] },
  { k: 'flood', name: 'Floodlights', blurb: 'Black glass, electric green', scheme: 'dark', sw: ['#040607', '#0e1416', '#2cf58b', '#4fd8ff'] },
  { k: 'day', name: 'Day Game', blurb: 'Bright, clean and green', scheme: 'light', sw: ['#f5f3ee', '#ffffff', '#0b7a3b', '#2563eb'] }
];
/** The design in use: old saves ('night', or the light theme) map onto the current five. */
export const designOf = (s: { design?: string; theme?: string }): Design => (DESIGNS.some(d => d.k === s.design) ? (s.design as Design) : s.theme === 'light' ? 'day' : 'boss');

export interface Gut { early?: number; adj?: number; note?: string; out?: number; temp?: number /* late role or form spike won't last */ }

export interface Pick { id: string; team: string }

export interface State {
  v: number;
  me: string;
  mode: Mode;
  site: number;
  wv: number; we: number; wc: number; wk: number;
  stab: number;     // how much to favour steady players on the draft board (0-100)
  draft: Pick[];
  own: Record<string, string>;
  order: string[];
  orderSet?: boolean;
  snake: boolean;
  out: string[];
  inn: string[];
  hist: string[];
  flag: Record<string, 'keep' | 'sell'>;
  promo: Record<string, 1>;
  sel: Record<string, string>;
  gut: Record<string, Gut>;
  theme: 'dark' | 'light' | 'system';
  design?: Design;
  /** Ground drawn on the lineup page. */
  venue?: string;
  fav: string[];
  cmp: string[];
  round: number;
  fix: Record<string, Record<string, number>>;
  dnp: Record<string, string[]>;
  loops: Loop[];
  seeded?: number;
  /** Target pick window per shortlisted player (id → label), e.g. 'Pick 20'. */
  tgt?: Record<string, string>;
  t: number;
}

export interface Import { t: number; name?: string; rows?: unknown[]; gone?: 1 }
export type ImportKind = 'league' | 'cba' | 'ki';
export type Imports = Partial<Record<ImportKind, Import>>;

export interface LeagueFile { players: RawPlayer[]; order: string[]; coach: Record<string, string>; fixture?: Record<string, [string, string, string, string?][]> }

/** A planned emergency loophole: leave a starting spot empty so an early-game emergency covers it. */
export interface Loop { slot: string; pos: Pos; e: string; l: string; t: number; gain: number; round: number }

export interface Lineup {
  on: Record<Line, Player[]>;
  bench: Player[];
  open: Record<Line, number>;
  total: number;
}

/** Team renames: Mark's team went from "Howes it going" to "Hugo Boss" (Dec 2026). Old names in saved data and uploads map to the new one. */
export const RENAMED: Record<string, string> = { 'Howes it going': 'Hugo Boss' };
export const teamName = (t: string) => RENAMED[t] ?? t;
