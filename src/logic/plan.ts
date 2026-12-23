import type { Exercise, Session, Unit, UnitItem } from '../types';
import { dayKey, weekStart } from './dates';
import { sessionDay } from './rules';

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
export function zielText(v: UnitItem, ex: Exercise | undefined): string {
  const seite = v.jeSeite ? ' je Seite' : '';
  if (ex?.messart === 'routen') return [v.zielMinuten ? `${v.zielMinuten} min` : '', v.zielHinweis ?? (v.zielMinuten ? '' : 'Routen')].filter(Boolean).join(' · ');
  const h = v.zielHinweis;
  const wdh = h ? (h.includes(' ') ? h : `${h} Wdh`) : `${v.zielWdh ?? 10} Wdh`;
  let inner: string;
  if (v.halteSekunden) inner = `${wdh}${seite} · ${v.halteSekunden} s halten`;
  else if (ex?.messart === 'zeit') inner = `${sek(v.zielSekunden ?? 20)}${seite}`;
  else if (ex?.messart === 'gewicht_zeit') inner = `${v.zielSekunden ?? 10} s${seite}${v.zielGewicht ? ` · ${v.zielGewicht > 0 ? '+' : '−'}${String(Math.abs(v.zielGewicht)).replace('.', ',')} kg` : ''}`;
  else inner = `${wdh}${seite}${v.zielGewicht ? ` · ${v.zielGewicht} kg` : ''}`;
  return `${v.saetze} × ${inner}`;
}

/** 45 → „45 s“, 1200 → „20 min“ */
function sek(s: number): string {
  return s >= 120 && s % 60 === 0 ? `${s / 60} min` : `${s} s`;
}
