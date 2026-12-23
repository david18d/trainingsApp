// Sichtbarer Zeitraum im Wochen-Diagramm: Zoomen und Verschieben.
import type { Session } from '../types';
import { daysBetween, weekStart } from './dates';
import { sessionDay } from './rules';

/** `wochen` sichtbare Wochen; `versatz` = Wochen zwischen rechtem Rand und heute. */
export type Fenster = { wochen: number; versatz: number };

export const MIN_WOCHEN = 4;

/** So weit lässt sich herauszoomen: ein Jahr, bei älteren Trainings bis zum ersten. */
export function maxWochen(sessions: Session[], today: string): number {
  const current = weekStart(today);
  return sessions.reduce((m, s) => Math.max(m, daysBetween(weekStart(sessionDay(s)), current) / 7 + 1), 52);
}

/**
 * Zeitraum um `faktor` vergrößern und so verschieben, dass die Woche, die bei `vonAnteil`
 * lag, danach bei `zuAnteil` liegt (Anteil der Diagrammbreite, 0 = links, 1 = rechts).
 */
export function bewegeFenster(f: Fenster, faktor: number, vonAnteil: number, zuAnteil: number, max: number): Fenster {
  const wochen = Math.min(max, Math.max(MIN_WOCHEN, Math.round(f.wochen * faktor)));
  const punkt = f.versatz + (1 - vonAnteil) * f.wochen;
  const versatz = Math.round(punkt - (1 - zuAnteil) * wochen);
  return { wochen, versatz: Math.min(max - wochen, Math.max(0, versatz)) };
}
