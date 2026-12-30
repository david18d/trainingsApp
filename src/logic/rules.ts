// Reine Regel-Logik ohne Datenbank – gut testbar.
import type { Exercise, Messart, PainLog, Session, SessionEintrag, Settings, Unit, WeekStatus } from '../types';
import { addDays, dayKey, monthKey, parseDay, weekStart } from './dates';
import { V } from '../variant';

export function sessionDay(s: Session): string {
  return dayKey(new Date(s.datum));
}

/** Zeitpunkt für ein Training, das auf einen anderen Tag verschoben wird: so nah wie möglich am alten (0:09 Uhr → Vortag 23:59). */
export function datumAmTag(datum: string, tag: string): string {
  const alt = dayKey(new Date(datum));
  if (tag === alt) return datum;
  const d = parseDay(tag);
  if (tag < alt) d.setHours(23, 59, 0, 0);
  else d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/**
 * Gespeicherte Wochen nach dem Verschieben eines Trainings anpassen. Nur die alte und die neue Woche ändern sich,
 * und nur, wenn das Wochenziel dadurch erreicht oder verfehlt wird. `neuBewerten`: Status löschen und neu auswerten.
 */
export function wochenNachUmzug(args: { vorher: Session[]; nachher: Session[]; tage: string[]; existing: WeekStatus[]; wochenziel: number }): { put: WeekStatus[]; neuBewerten: string[] } {
  const put: WeekStatus[] = [];
  const neuBewerten: string[] = [];
  for (const w of new Set(args.tage.map(weekStart))) {
    const status = args.existing.find((x) => x.wocheStart === w);
    if (!status) continue;
    const alt = sessionsInWeek(args.vorher, w);
    const neu = sessionsInWeek(args.nachher, w);
    if (neu === alt) continue;
    if (neu >= args.wochenziel) put.push({ ...status, status: 'erreicht', anzahlSessions: neu });
    else if (alt >= args.wochenziel) neuBewerten.push(w);
    else put.push({ ...status, anzahlSessions: neu });
  }
  return { put, neuBewerten };
}

/** Monat, dem eine Woche für Joker zugerechnet wird: der Monat ihres Sonntags. */
export function jokerMonth(wocheStart: string): string {
  return monthKey(addDays(wocheStart, 6));
}

export function sessionsInWeek(sessions: Session[], wocheStart: string): number {
  return sessions.filter((s) => weekStart(sessionDay(s)) === wocheStart).length;
}

export function isPainWeek(painLogs: PainLog[], wocheStart: string, settings: Settings): boolean {
  const end = addDays(wocheStart, 6);
  return painLogs.some((p) => p.datum >= wocheStart && p.datum <= end && (p.stufe >= settings.schwelleRuhetag || p.ruhetag === true));
}

/**
 * Ermittelt den Status aller abgeschlossenen Wochen, die noch keinen haben.
 * Bereits gespeicherte Wochen bleiben unverändert (Vergangenheit wird nicht umgeschrieben).
 */
export function evaluateWeeks(args: {
  sessions: Session[];
  painLogs: PainLog[];
  settings: Settings;
  existing: WeekStatus[];
  today: string;
}): WeekStatus[] {
  const { sessions, painLogs, settings, existing, today } = args;
  if (sessions.length === 0) return [];
  const firstDay = sessions.map(sessionDay).sort()[0];
  const currentWeek = weekStart(today);
  const known = new Map(existing.map((w) => [w.wocheStart, w]));
  const jokerUsed = new Map<string, number>();
  for (const w of existing) {
    if (w.status === 'joker') jokerUsed.set(jokerMonth(w.wocheStart), (jokerUsed.get(jokerMonth(w.wocheStart)) ?? 0) + 1);
  }
  const added: WeekStatus[] = [];
  for (let w = weekStart(firstDay); w < currentWeek; w = addDays(w, 7)) {
    if (known.has(w)) continue;
    const anzahl = sessionsInWeek(sessions, w);
    let status: WeekStatus['status'];
    if (anzahl >= settings.wochenziel) status = 'erreicht';
    else if (isPainWeek(painLogs, w, settings)) status = 'schmerzwoche';
    else if ((jokerUsed.get(jokerMonth(w)) ?? 0) < settings.jokerProMonat) {
      status = 'joker';
      jokerUsed.set(jokerMonth(w), (jokerUsed.get(jokerMonth(w)) ?? 0) + 1);
    } else status = 'verpasst';
    added.push({ wocheStart: w, status, anzahlSessions: anzahl });
  }
  return added;
}

export interface StreakInfo {
  aktuell: number;
  beste: number;
  /** Letzte abgeschlossene Woche hat die Serie neu starten lassen */
  gebrochen: boolean;
}

/** Serie aus abgeschlossenen Wochen plus der laufenden Woche, falls ihr Ziel schon erreicht ist. */
export function computeStreak(statuses: WeekStatus[], currentWeekReached: boolean): StreakInfo {
  const sorted = [...statuses].sort((a, b) => a.wocheStart.localeCompare(b.wocheStart));
  let aktuell = 0;
  let beste = 0;
  let gebrochen = false;
  for (const w of sorted) {
    if (w.status === 'erreicht') {
      aktuell += 1;
      gebrochen = false;
    } else if (w.status === 'verpasst') {
      gebrochen = aktuell > 0 || gebrochen;
      aktuell = 0;
    }
    beste = Math.max(beste, aktuell);
  }
  if (currentWeekReached) {
    aktuell += 1;
    gebrochen = false;
  }
  beste = Math.max(beste, aktuell);
  return { aktuell, beste, gebrochen };
}

export function jokerAvailable(statuses: WeekStatus[], settings: Settings, today: string): number {
  const month = jokerMonth(weekStart(today));
  const used = statuses.filter((w) => w.status === 'joker' && jokerMonth(w.wocheStart) === month).length;
  return Math.max(0, settings.jokerProMonat - used);
}

/** Feste Rotation A → B → A …; startet nach der zuletzt trainierten Rotations-Einheit. */
export function nextUnit(units: Unit[], sessions: Session[]): Unit | undefined {
  const rotation = units.filter((u) => u.inRotation).sort((a, b) => a.reihenfolge - b.reihenfolge);
  if (rotation.length === 0) return undefined;
  const last = [...sessions]
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .find((s) => rotation.some((u) => u.id === s.unitId));
  if (!last) return rotation[0];
  const idx = rotation.findIndex((u) => u.id === last.unitId);
  return rotation[(idx + 1) % rotation.length];
}

/**
 * Prüft, ob eine Übung pausiert werden soll. Gibt den freundlichen Grund zurück oder null.
 * `sessions` enthält alle Sessions inklusive der gerade abgeschlossenen.
 */
export function pauseReason(exerciseId: string, sessions: Session[], settings: Settings): string | null {
  const entries = [...sessions]
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .map((s) => s.eintraege.find((e) => e.exerciseId === exerciseId))
    .filter((e): e is SessionEintrag => !!e);
  if (entries.length === 0) return null;
  const latest = entries[0];
  if (latest.schmerzWert !== undefined && latest.schmerzWert >= settings.schwelleUebungPausieren) {
    return `Schmerzwert ${latest.schmerzWert} beim letzten Training`;
  }
  let inFolge = 0;
  for (const e of entries) {
    if (e.schmerzVeraenderung === 'schlimmer') inFolge += 1;
    else break;
  }
  if (inFolge >= settings.anzahlSchlimmerBisPause) {
    return `${inFolge}× hintereinander „schlimmer“`;
  }
  return null;
}

/** Vergleichswert für Bestleistungen (höher = besser). */
export function entryScore(entry: SessionEintrag, messart: Messart): number {
  if (messart === 'routen') return entry.saetze.length;
  let best = 0;
  for (const s of entry.saetze) {
    let v = 0;
    if (messart === 'zeit') v = s.sekunden ?? 0;
    else if (messart === 'wdh') v = s.wdh ?? 0;
    else if (messart === 'gewicht_zeit') v = Math.round(((s.gewicht ?? 0) + 500) * 100) * 1000 + Math.min(999, s.sekunden ?? 0);
    else v = Math.round((s.gewicht ?? 0) * 100) * 1000 + Math.min(999, s.wdh ?? 0);
    best = Math.max(best, v);
  }
  return best;
}

export function formatScore(score: number, messart: Messart): string {
  if (messart === 'zeit') return `${score} s`;
  if (messart === 'wdh') return `${score} Wdh.`;
  if (messart === 'routen') return `${score} ${score === 1 ? V.routen.einzahl : V.routen.mehrzahl}`;
  if (messart === 'gewicht_zeit') {
    const kg = Math.floor(score / 1000) / 100 - 500;
    return `${kg >= 0 ? '+' : '−'}${String(Math.abs(kg)).replace('.', ',')} kg × ${score % 1000} s`;
  }
  const kg = Math.floor(score / 1000) / 100;
  const wdh = score % 1000;
  return `${String(kg).replace('.', ',')} kg × ${wdh}`;
}

/** Kurz- oder Langhantel: Bestleistungen werden getrennt geführt ('' = ohne Angabe). */
export function hantelVon(e: SessionEintrag): string {
  const h = e.werte?.hantel;
  return typeof h === 'string' ? h : '';
}

/** Übungen, in denen die neue Session eine echte Bestleistung (über einem früheren Wert) aufgestellt hat. */
export function newPersonalBests(session: Session, previous: Session[], exercises: Exercise[]): { exercise: Exercise; score: number; hantel: string }[] {
  const result: { exercise: Exercise; score: number; hantel: string }[] = [];
  for (const entry of session.eintraege) {
    const ex = exercises.find((e) => e.id === entry.exerciseId);
    if (!ex) continue;
    const hantel = hantelVon(entry);
    const prevScores = previous
      .flatMap((s) => s.eintraege.filter((e) => e.exerciseId === ex.id && hantelVon(e) === hantel))
      .map((e) => entryScore(e, ex.messart));
    if (prevScores.length === 0) continue;
    const score = entryScore(entry, ex.messart);
    if (score > Math.max(...prevScores)) result.push({ exercise: ex, score, hantel });
  }
  return result;
}

/** Längste Folge aufeinanderfolgender Tage mit Schmerztagebuch-Eintrag. */
export function longestPainLogRun(painLogs: PainLog[]): number {
  const days = [...new Set(painLogs.map((p) => p.datum))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Gab es eine abgeschlossene Woche mit mind. 5 Einträgen, alle ≤ 2? */
export function hasPainFreeWeek(painLogs: PainLog[], today: string): boolean {
  const byWeek = new Map<string, PainLog[]>();
  for (const p of painLogs) {
    const w = weekStart(p.datum);
    if (w >= weekStart(today)) continue;
    byWeek.set(w, [...(byWeek.get(w) ?? []), p]);
  }
  for (const logs of byWeek.values()) {
    if (logs.length >= 5 && logs.every((p) => p.stufe <= 2)) return true;
  }
  return false;
}

/**
 * Abgeschlossene Wochen in Folge (bis zur letzten vollen Woche), in denen der Tagesschmerz
 * höchstens `max` war – mit mindestens `minEintraege` Einträgen pro Woche.
 */
export function schmerzarmeWochen(painLogs: PainLog[], today: string, max = 2, minEintraege = 4): number {
  let w = addDays(weekStart(today), -7);
  let n = 0;
  for (;;) {
    const end = addDays(w, 6);
    const logs = painLogs.filter((p) => p.datum >= w && p.datum <= end);
    if (logs.length < minEintraege || logs.some((p) => p.stufe > max)) return n;
    n++;
    w = addDays(w, -7);
  }
}
