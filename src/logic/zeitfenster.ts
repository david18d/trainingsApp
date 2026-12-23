// Sichtbarer Zeitraum im Punkte-Diagramm: Zoomen, Verschieben und passende Balken (Tag, Woche, Monat).
import type { Session } from '../types';
import { addDays, daysBetween, formatShort, parseDay, weekStart } from './dates';
import { sessionDay } from './rules';

/** `tage` sichtbare Tage; `versatz` = Tage zwischen rechtem Rand und Ende der laufenden Woche. */
export type Fenster = { tage: number; versatz: number };
export type Einheit = 'Tag' | 'Woche' | 'Monat';
/** Ein Balken: alle Tage von `von` bis `bis` (einschließlich) */
export type Balken = { von: string; bis: string; label: string };

export const MIN_TAGE = 7;
/** Stufen für die Knöpfe −/+ */
const STUFEN = [7, 14, 28, 56, 84, 182, 364];

/** So weit lässt sich herauszoomen: ein Jahr, bei älteren Trainings bis zum ersten. */
export function maxTage(sessions: Session[], today: string): number {
  const current = weekStart(today);
  return sessions.reduce((m, s) => Math.max(m, daysBetween(weekStart(sessionDay(s)), current) + 7), 364);
}

function begrenzt(tage: number, versatz: number, max: number): Fenster {
  const t = Math.min(max, Math.max(MIN_TAGE, Math.round(tage)));
  return { tage: t, versatz: Math.min(max - t, Math.max(0, Math.round(versatz))) };
}

/**
 * Zeitraum um `faktor` vergrößern und so verschieben, dass der Tag, der bei `vonAnteil`
 * lag, danach bei `zuAnteil` liegt (Anteil der Diagrammbreite, 0 = links, 1 = rechts).
 */
export function bewegeFenster(f: Fenster, faktor: number, vonAnteil: number, zuAnteil: number, max: number): Fenster {
  const tage = Math.min(max, Math.max(MIN_TAGE, f.tage * faktor));
  return begrenzt(tage, f.versatz + (1 - vonAnteil) * f.tage - (1 - zuAnteil) * tage, max);
}

/** Nächste Stufe für −/+; der rechte Rand bleibt stehen. */
export function naechsteStufe(f: Fenster, laenger: boolean, max: number): Fenster {
  const stufen = [...STUFEN, max];
  const tage = laenger ? stufen.find((s) => s > f.tage) ?? max : [...stufen].reverse().find((s) => s < f.tage) ?? MIN_TAGE;
  return begrenzt(tage, f.versatz, max);
}

/** Bis 4 Wochen ein Balken pro Tag, bis ein halbes Jahr pro Woche, darüber pro Monat. */
export function einheitVon(tage: number): Einheit {
  return tage <= 28 ? 'Tag' : tage <= 182 ? 'Woche' : 'Monat';
}

const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONAT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

/** Balken im Zeitraum, älteste zuerst. */
export function balkenIm(f: Fenster, today: string): Balken[] {
  const wochenEnde = addDays(weekStart(today), 6);
  const einheit = einheitVon(f.tage);
  if (einheit === 'Tag') {
    const ende = addDays(wochenEnde, -f.versatz);
    return Array.from({ length: f.tage }, (_, i) => {
      const tag = addDays(ende, i - f.tage + 1);
      return { von: tag, bis: tag, label: f.tage <= 7 ? WOCHENTAG[parseDay(tag).getDay()] : formatShort(tag) };
    });
  }
  if (einheit === 'Woche') {
    const n = Math.round(f.tage / 7);
    const letzte = addDays(weekStart(today), -7 * Math.round(f.versatz / 7));
    return Array.from({ length: n }, (_, i) => {
      const von = addDays(letzte, 7 * (i - n + 1));
      return { von, bis: addDays(von, 6), label: formatShort(von) };
    });
  }
  const n = Math.ceil(f.tage / 30.5);
  const rand = addDays(wochenEnde, -f.versatz);
  const [jahr, monat] = (rand > today ? today : rand).split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const m = jahr * 12 + monat - 1 + i - n + 1;
    const start = `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`;
    const tage = new Date(Math.floor(m / 12), (m % 12) + 1, 0).getDate();
    return { von: `${start}-01`, bis: `${start}-${tage}`, label: MONAT[m % 12] };
  });
}
