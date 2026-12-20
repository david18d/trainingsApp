import { createContext, useContext } from 'react';
import type { Celebration } from './logic/engine';

export type Tab = 'start' | 'einheiten' | 'tests' | 'verlauf' | 'erfolge' | 'mehr';

export type Route =
  | { name: 'training'; unitId: string }
  | { name: 'pain'; datum: string }
  | { name: 'painDiary' }
  | { name: 'unitEdit'; unitId: string }
  | { name: 'exercises' }
  | { name: 'exerciseEdit'; id?: string }
  | { name: 'settings' }
  | { name: 'mehr' }
  | { name: 'test'; testId: string }
  | { name: 'kategorie'; art: string };

export interface AppApi {
  tab: Tab;
  setTab: (t: Tab) => void;
  push: (r: Route) => void;
  pop: () => void;
  celebrate: (items: Celebration[]) => void;
  toast: (msg: string) => void;
  /** Eigene Reaktion auf die Zurück-Taste (Android). true = erledigt. */
  setBackHandler: (fn: (() => boolean) | null) => void;
}

export const AppContext = createContext<AppApi | null>(null);

export function useApp(): AppApi {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('AppContext fehlt');
  return ctx;
}
