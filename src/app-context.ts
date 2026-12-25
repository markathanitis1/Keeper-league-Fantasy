import { createContext, useContext } from 'react';
import type { Ctx } from './engine/league';

export type Route = 'players' | 'draft' | 'shortlist' | 'compare' | 'predict' | 'lineup' | 'trades' | 'teams' | 'market' | 'settings';

export interface AppApi {
  c: Ctx;
  route: Route;
  go: (r: Route) => void;
  openPlayer: (id: string) => void;
  toast: (msg: string) => void;
  photoTick: number;
  bumpPhotos: () => void;
  clockOverride: string;
  setClockOverride: (t: string) => void;
}

export const AppContext = createContext<AppApi | null>(null);
export function useApp() {
  const v = useContext(AppContext);
  if (!v) throw new Error('useApp outside provider');
  return v;
}
