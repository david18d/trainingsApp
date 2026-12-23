// Punkte pro erledigtem Satz (LOCKED: je Übung nach Aufwand, siehe variants/locked/satzpunkte.ts), je nach Kategorie der Übung.
// Boulder- und Routen-Sessions (Messart „routen“) zählen nach Zeit: 8 Punkte pro Stunde,
// einzelne Übungen können eigene Stundenwerte haben (z. B. Board).
// für die Punkte-Arten der App (BackUp: Gesundheit/Bouldern, LOCKED: Finger, Zug, …).
import type { Exercise, Kategorie, Punkte, Session, SessionEintrag, UnitItem } from '../types';
import { V, type PunkteArtDef } from '../variant';
import { sessionDay } from './rules';
import { addDays, weekStart } from './dates';

const ARTEN = () => V.punkteArten;
const map = (f: (a: PunkteArtDef) => string): Record<string, string> => Object.fromEntries(ARTEN().map((a) => [a.id, f(a)]));

export const PUNKTE_NAME: Record<string, string> = map((a) => a.name);
export const PUNKTE_FARBE: Record<string, string> = map((a) => a.farbe);
export const PUNKTE_HELL: Record<string, string> = map((a) => a.hell);
export const PUNKTE_ICON: Record<string, string> = map((a) => a.icon);
export type PunkteArt = string;
export const PUNKTE_ARTEN: PunkteArt[] = ARTEN().map((a) => a.id);

export const NULL_PUNKTE: Punkte = Object.fromEntries(PUNKTE_ARTEN.map((a) => [a, 0]));

export function anteil(k: Kategorie | undefined): Punkte {
  return { ...NULL_PUNKTE, ...V.anteil(k) };
}

export function add(a: Punkte, b: Punkte): Punkte {
  const r: Punkte = { ...NULL_PUNKTE };
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) r[k] = (a[k] ?? 0) + (b[k] ?? 0);
  return r;
}

export function summe(p: Punkte): number {
  return PUNKTE_ARTEN.reduce((s, a) => s + (p[a] ?? 0), 0);
}

/** Punkte pro Stunde bei Übungen, die nach Zeit zählen; sonst null. */
export const PUNKTE_PRO_STUNDE = 8;
export function stundenPunkte(ex: Exercise | undefined): Punkte | null {
  if (!ex) return null;
  if (ex.punkteProStunde) return { ...NULL_PUNKTE, ...ex.punkteProStunde };
  if (ex.messart !== 'routen') return null;
  return Object.fromEntries(Object.entries(anteil(ex.kategorie)).map(([k, v]) => [k, v * PUNKTE_PRO_STUNDE]));
}

/** Auf halbe Punkte gerundet */
const halb = (n: number) => Math.round(n * 2) / 2;

export function eintragPunkte(e: SessionEintrag, ex: Exercise | undefined): Punkte {
  const proStunde = stundenPunkte(ex);
  // Ältere Einträge ohne Minuten zählen weiter pro Satz
  if (proStunde && e.minuten !== undefined) {
    return Object.fromEntries(Object.entries(proStunde).map(([k, v]) => [k, halb((v * e.minuten!) / 60)]));
  }
  const n = e.saetze.length * (V.satzPunkte ? V.satzPunkte(ex) : 1);
  const a = anteil(ex?.kategorie);
  return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, V.satzPunkte ? halb(v * n) : v * n]));
}

export function berechnePunkte(eintraege: SessionEintrag[], exercises: Exercise[]): Punkte {
  return eintraege.reduce((sum, e) => add(sum, eintragPunkte(e, exercises.find((x) => x.id === e.exerciseId))), NULL_PUNKTE);
}

/** Punkte, die ein Training bringt, wenn alles wie geplant gemacht wird. */
export function planPunkte(items: UnitItem[], exercises: Exercise[]): Punkte {
  return berechnePunkte(items.map((i) => ({
    exerciseId: i.exerciseId, schmerzVeraenderung: 'gleich' as const, saetze: Array.from({ length: i.saetze }, () => ({})),
    ...(i.zielMinuten !== undefined ? { minuten: i.zielMinuten } : {})
  })), exercises);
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

export { levelSchwelle, levelInfo, type LevelInfo } from './levels';

/** Punkte hübsch: ganze Zahlen ohne Komma, sonst mit einer Nachkommastelle. */
export function fmtPunkte(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
}
