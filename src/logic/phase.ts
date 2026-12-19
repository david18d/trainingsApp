import type { Exercise, PainLog, Phase, Session, Unit, UnitItem, UnitVariant } from '../types';
import { addDays, dayKey, weekStart } from './dates';
import { sessionDay } from './rules';

/** Höchste freigegebene Variante eines Übungs-Slots, oder null, wenn noch keine freigegeben ist. */
export function resolveItem(item: UnitItem, phase: Phase): UnitVariant | null {
  const all: UnitVariant[] = [item, ...(item.weitere ?? [])].filter((v) => (v.phase ?? 1) <= phase);
  if (all.length === 0) return null;
  return all.reduce((a, b) => ((b.phase ?? 1) >= (a.phase ?? 1) ? b : a));
}

/** Spätere Varianten, die noch gesperrt sind („ab Phase X“). */
export function lockedVariants(item: UnitItem, phase: Phase): UnitVariant[] {
  return [item as UnitVariant, ...(item.weitere ?? [])].filter((v) => (v.phase ?? 1) > phase);
}

export function unitAvailable(unit: Unit, phase: Phase): boolean {
  return (unit.abPhase ?? 1) <= phase;
}

/**
 * Nur ein Hinweis, nie automatisch: Sind die Kriterien für die nächste Phase erfüllt?
 * Phase 2: Tagesschmerz ≤ 3 seit 2 Wochen, keine Ausstrahlung.
 * Phase 3: Tagesschmerz ≤ 2 seit 4 Wochen (+ Physio-Freigabe, die die App nicht prüfen kann).
 */
export function phaseHint(phase: Phase, painLogs: PainLog[], today: string = dayKey()): Phase | null {
  if (phase >= 3) return null;
  const tage = phase === 1 ? 14 : 28;
  const max = phase === 1 ? 3 : 2;
  const from = addDays(today, -tage + 1);
  const logs = painLogs.filter((p) => p.datum >= from && p.datum <= today);
  // Mindestens an ~70 % der Tage eingetragen, damit die Aussage trägt
  if (logs.length < Math.ceil(tage * 0.7)) return null;
  if (logs.some((p) => p.stufe > max || p.ausstrahlung)) return null;
  return (phase + 1) as Phase;
}

export interface FingerWarnung {
  stundenSeitLetzter: number | null;
  dieseWoche: number;
  text: string | null;
}

/** 48 h Abstand und max. 2× pro Woche für Finger-Einheiten – nur Warnung, keine Sperre. */
export function fingerWarnung(units: Unit[], sessions: Session[], now: Date = new Date()): FingerWarnung {
  const fingerIds = new Set(units.filter((u) => u.fingerEinheit).map((u) => u.id));
  const finger = sessions.filter((s) => fingerIds.has(s.unitId)).sort((a, b) => b.datum.localeCompare(a.datum));
  const stunden = finger[0] ? (now.getTime() - new Date(finger[0].datum).getTime()) / 3600000 : null;
  const woche = finger.filter((s) => weekStart(sessionDay(s)) === weekStart(dayKey(now))).length;
  let text: string | null = null;
  if (stunden !== null && stunden < 48) {
    const h = Math.max(1, Math.round(stunden));
    text = `Deine letzte Finger-Einheit war vor ${h} h. Gönn den Fingern lieber mindestens 48 h Pause.`;
  } else if (woche >= 2) {
    text = 'Du hattest diese Woche schon 2 Finger-Einheiten. Mehr ist für die Sehnen nicht empfohlen.';
  }
  return { stundenSeitLetzter: stunden, dieseWoche: woche, text };
}

/** Zieltext für eine Variante, z. B. „4 × 5 Wdh · 10 s halten“ oder „4 × 8 Wdh je Seite“. */
export function zielText(v: UnitVariant, ex: Exercise | undefined): string {
  const seite = v.jeSeite ? ' je Seite' : '';
  if (ex?.messart === 'routen') return v.zielHinweis ?? 'Routen';
  const h = v.zielHinweis;
  const wdh = h ? (h.includes(' ') ? h : `${h} Wdh`) : `${v.zielWdh ?? 10} Wdh`;
  let inner: string;
  if (v.halteSekunden) inner = `${wdh}${seite} · ${v.halteSekunden} s halten`;
  else if (ex?.messart === 'zeit') inner = `${v.zielSekunden ?? 20} s${seite}`;
  else inner = `${wdh}${seite}${v.zielGewicht ? ` · ${v.zielGewicht} kg` : ''}`;
  return `${v.saetze} × ${inner}`;
}
