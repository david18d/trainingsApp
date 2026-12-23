import type { Gefuehl, ParamWert, SchmerzVeraenderung, SessionEintrag } from '../types';
import { V } from '../variant';

export interface DraftSet {
  wdh?: number;
  sekunden?: number;
  gewicht?: number;
  werte?: Record<string, ParamWert>;
  done: boolean;
}

export interface DraftEntry {
  exerciseId: string;
  sets: DraftSet[];
  feedback?: SchmerzVeraenderung;
  schmerzWert?: number;
  gefuehl?: Gefuehl;
  skipped?: boolean;
  /** Werte, die einmal pro Übung gelten */
  werte?: Record<string, ParamWert>;
  /** Übungen nach Zeit: bisher gezählte Minuten und Start der laufenden Uhr */
  minuten?: number;
  laeuftSeit?: number;
}

export interface Draft {
  unitId: string;
  startedAt: number;
  /** Index in unit.items */
  current: number;
  /** Zirkel: aktuelle Runde (Satz-Index), 0-basiert */
  round: number;
  mode: 'normal' | 'zirkel';
  phase: 'start' | 'sets' | 'feedback' | 'abschluss' | 'summary';
  entries: Record<number, DraftEntry>;
  abschluss?: Record<string, boolean>;
  /** Weitertrainieren: ein schon gespeichertes Training wird ergänzt statt neu angelegt */
  sessionId?: string;
  datum?: string;
  dauerVorher?: number;
  /** Einträge des alten Trainings, die zu keiner Übung des Trainings mehr passen */
  extra?: SessionEintrag[];
}

const KEY = `${V.speicher}-training-draft`;

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? (JSON.parse(raw) as Draft) : null;
    // Entwürfe aus älteren Versionen verwerfen
    if (d && (!d.mode || !Object.values(d.entries ?? {}).every((e) => e.exerciseId))) {
      localStorage.removeItem(KEY);
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

export function saveDraft(d: Draft): void {
  localStorage.setItem(KEY, JSON.stringify(d));
}

export function clearDraft(): void {
  localStorage.removeItem(KEY);
}

/** Begonnenes, noch nicht abgeschlossenes Training. */
export function offenerDraft(): Draft | null {
  const d = loadDraft();
  return d && d.phase !== 'start' && d.phase !== 'summary' ? d : null;
}
