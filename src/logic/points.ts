// Punkte: 1 Punkt pro erledigtem Satz, je nach Kategorie der Übung
// für Gesundheit, Bouldern oder halb/halb.
import type { Exercise, Kategorie, Punkte, Session, SessionEintrag } from '../types';
import { sessionDay } from './rules';
import { addDays, weekStart } from './dates';

export const PUNKTE_NAME = { gesundheit: 'Gesundheit', bouldern: 'Bouldern' } as const;
export const PUNKTE_FARBE = { gesundheit: '#3E8E41', bouldern: '#E2550B' } as const;
export const PUNKTE_HELL = { gesundheit: '#DDEBDD', bouldern: '#FFE3CC' } as const;
export const PUNKTE_ICON = { gesundheit: 'leaf', bouldern: 'mountain' } as const;
export type PunkteArt = keyof typeof PUNKTE_NAME;
export const PUNKTE_ARTEN: PunkteArt[] = ['gesundheit', 'bouldern'];

export const NULL_PUNKTE: Punkte = { gesundheit: 0, bouldern: 0 };

export function anteil(k: Kategorie | undefined): Punkte {
  if (k === 'bouldern') return { gesundheit: 0, bouldern: 1 };
  if (k === 'beide') return { gesundheit: 0.5, bouldern: 0.5 };
  return { gesundheit: 1, bouldern: 0 };
}

export function add(a: Punkte, b: Punkte): Punkte {
  return { gesundheit: a.gesundheit + b.gesundheit, bouldern: a.bouldern + b.bouldern };
}

export function eintragPunkte(e: SessionEintrag, ex: Exercise | undefined): Punkte {
  const n = e.saetze.length;
  const a = anteil(ex?.kategorie);
  return { gesundheit: a.gesundheit * n, bouldern: a.bouldern * n };
}

export function berechnePunkte(eintraege: SessionEintrag[], exercises: Exercise[]): Punkte {
  return eintraege.reduce((sum, e) => add(sum, eintragPunkte(e, exercises.find((x) => x.id === e.exerciseId))), NULL_PUNKTE);
}

/** Gespeicherte Punkte, für ältere Trainings nachberechnet. */
export function sessionPunkte(s: Session, exercises: Exercise[]): Punkte {
  return s.punkte ?? berechnePunkte(s.eintraege, exercises);
}

export function gesamtPunkte(sessions: Session[], exercises: Exercise[]): Punkte {
  return sessions.reduce((sum, s) => add(sum, sessionPunkte(s, exercises)), NULL_PUNKTE);
}

export function wochenPunkte(sessions: Session[], exercises: Exercise[], wocheStart: string): Punkte {
  return gesamtPunkte(sessions.filter((s) => weekStart(sessionDay(s)) === wocheStart), exercises);
}

/** Punkte der letzten `anzahl` Wochen, älteste zuerst. */
export function punkteVerlauf(sessions: Session[], exercises: Exercise[], today: string, anzahl = 12): { woche: string; punkte: Punkte }[] {
  const current = weekStart(today);
  return Array.from({ length: anzahl }, (_, i) => {
    const woche = addDays(current, -7 * (anzahl - 1 - i));
    return { woche, punkte: wochenPunkte(sessions, exercises, woche) };
  });
}

/** Benötigte Gesamtpunkte für ein Level: 0, 25, 75, 150, 250, … */
export function levelSchwelle(level: number): number {
  return (25 * (level - 1) * level) / 2;
}

export interface LevelInfo {
  level: number;
  /** Punkte im aktuellen Level */
  imLevel: number;
  /** Punkte von diesem bis zum nächsten Level */
  spanne: number;
  bisNaechstes: number;
}

export function levelInfo(punkte: number): LevelInfo {
  let level = 1;
  while (punkte >= levelSchwelle(level + 1)) level++;
  const start = levelSchwelle(level);
  const spanne = levelSchwelle(level + 1) - start;
  return { level, imLevel: punkte - start, spanne, bisNaechstes: levelSchwelle(level + 1) - punkte };
}

/** Punkte hübsch: ganze Zahlen ohne Komma, sonst mit einer Nachkommastelle. */
export function fmtPunkte(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
}
