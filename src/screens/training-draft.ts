import type { ParamWert, SchmerzVeraenderung } from '../types';

export interface DraftSet {
  wdh?: number;
  sekunden?: number;
  gewicht?: number;
  werte?: Record<string, ParamWert>;
  done: boolean;
}

export interface DraftEntry {
  sets: DraftSet[];
  feedback?: SchmerzVeraenderung;
  schmerzWert?: number;
  skipped?: boolean;
  /** Werte, die einmal pro Übung gelten */
  werte?: Record<string, ParamWert>;
}

export interface Draft {
  unitId: string;
  startedAt: number;
  /** Index in unit.items */
  current: number;
  phase: 'sets' | 'feedback' | 'summary';
  entries: Record<number, DraftEntry>;
}

const KEY = 'backup-training-draft';

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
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
