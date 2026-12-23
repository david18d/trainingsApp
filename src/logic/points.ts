// Punkte: 1 pro erledigtem Satz × Faktor der Übung (Intensität 1–5, siehe variants/locked/satzpunkte.ts).
// Boulder-, Routen- und Board-Sessions zählen nach Zeit: Punkte pro Stunde × Faktor.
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

/** Punkte pro Stunde bei Übungen, die nach Zeit zählen; sonst null. `punkteProStunde` legt nur die Verteilung fest. */
export function stundenPunkte(ex: Exercise | undefined): Punkte | null {
  if (!ex || (!ex.punkteProStunde && ex.messart !== 'routen')) return null;
  const verteilung = ex.punkteProStunde ? { ...NULL_PUNKTE, ...ex.punkteProStunde } : anteil(ex.kategorie);
  const proStunde = V.stundenBasis * V.punkteFaktor(ex);
  const gesamt = summe(verteilung) || 1;
  return Object.fromEntries(Object.entries(verteilung).map(([k, v]) => [k, (v / gesamt) * proStunde]));
}

/** Auf Viertelpunkte gerundet, damit jede Stufe schon bei einem Satz einen Unterschied macht */
export const viertel = (n: number) => Math.round(n * 4) / 4;

export function eintragPunkte(e: SessionEintrag, ex: Exercise | undefined): Punkte {
  const proStunde = stundenPunkte(ex);
  // Ältere Einträge ohne Minuten zählen weiter pro Satz
  if (proStunde && e.minuten !== undefined) {
    return Object.fromEntries(Object.entries(proStunde).map(([k, v]) => [k, viertel((v * e.minuten!) / 60)]));
  }
  // Lange Sätze (z. B. 20 min ARC) zählen wie Zeit, jeder Satz aber mindestens 1
  const n = e.saetze.reduce((sum, s) => sum + Math.max(1, ((s.sekunden ?? 0) / 3600) * V.stundenBasis), 0) * V.punkteFaktor(ex);
  const a = anteil(ex?.kategorie);
  return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, viertel(v * n)]));
}

export function berechnePunkte(eintraege: SessionEintrag[], exercises: Exercise[]): Punkte {
  return eintraege.reduce((sum, e) => add(sum, eintragPunkte(e, exercises.find((x) => x.id === e.exerciseId))), NULL_PUNKTE);
}

/** Punkte, die ein Training bringt, wenn alles wie geplant gemacht wird. */
export function planPunkte(items: UnitItem[], exercises: Exercise[]): Punkte {
  return berechnePunkte(items.map((i) => ({
    exerciseId: i.exerciseId, schmerzVeraenderung: 'gleich' as const, saetze: Array.from({ length: i.saetze }, () => (i.zielSekunden ? { sekunden: i.zielSekunden } : {})),
    ...(i.zielMinuten !== undefined ? { minuten: i.zielMinuten } : {})
  })), exercises);
}

/**
 * Immer mit den aktuellen Faktoren gerechnet, damit alte und neue Trainings vergleichbar bleiben.
 * Gibt es eine Übung nicht mehr, zählt für sie ihr Anteil an den beim Speichern festgehaltenen Punkten.
 */
export function sessionPunkte(s: Session, exercises: Exercise[]): Punkte {
  const bekannt = s.eintraege.filter((e) => exercises.some((x) => x.id === e.exerciseId));
  if (!s.punkte || bekannt.length === s.eintraege.length) return berechnePunkte(s.eintraege, exercises);
  const gewicht = (l: SessionEintrag[]) => l.reduce((sum, e) => sum + Math.max(1, e.saetze.length), 0);
  const anteilFehlt = 1 - gewicht(bekannt) / gewicht(s.eintraege);
  const rest = Object.fromEntries(Object.entries(s.punkte).map(([k, v]) => [k, viertel(v * anteilFehlt)]));
  return add(berechnePunkte(bekannt, exercises), rest);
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

/** Punkte hübsch: ganze Zahlen ohne Komma, sonst mit bis zu zwei Nachkommastellen. */
export function fmtPunkte(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}
