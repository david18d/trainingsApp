// Volumen einer Übung in einem Training: Gewicht × Wiederholungen, bei Hangs die Hängezeit, sonst alle Wiederholungen oder Sekunden.
import type { Exercise, SessionEintrag } from '../types';

export type VolumenEinheit = 'kg' | 's' | 'Wdh.';
/** Woran der Fortschritt gemessen wird */
export type Mass = 'gewicht' | 'volumen';

/** Gilt, solange in den Einstellungen keins eingetragen ist (dort steht derselbe Wert) */
export const STANDARD_KOERPERGEWICHT = 70;

/** Hier hebt man sich selbst, eingetragen wird nur das Zusatzgewicht */
const MIT_KOERPERGEWICHT = new Set(['klimmzug_gewicht', 'chinup_gewicht', 'hangboard_klimmzug', 'einarm_klimmzug', 'dips']);
/** Hangs, die als Wiederholungen gezählt werden: Sekunden je Wiederholung */
const SEKUNDEN_JE_WDH: Record<string, number> = { repeaters: 7 };

type Ex = Pick<Exercise, 'id' | 'messart'>;

export const zaehltKoerpergewicht = (ex: Ex) => MIT_KOERPERGEWICHT.has(ex.id);

/** `eintraege`: alle Einträge der Übung. Wurde nie Gewicht eingetragen, zählen die Wiederholungen. */
export function volumenEinheit(ex: Ex, eintraege: SessionEintrag[]): VolumenEinheit {
  if (ex.messart === 'zeit' || ex.messart === 'gewicht_zeit' || SEKUNDEN_JE_WDH[ex.id]) return 's';
  if (ex.messart !== 'gewicht_wdh') return 'Wdh.';
  return zaehltKoerpergewicht(ex) || eintraege.some((e) => e.saetze.some((s) => (s.gewicht ?? 0) > 0)) ? 'kg' : 'Wdh.';
}

export function volumen(ex: Ex, e: SessionEintrag, einheit: VolumenEinheit, koerpergewicht: number = STANDARD_KOERPERGEWICHT): number {
  const basis = zaehltKoerpergewicht(ex) ? koerpergewicht : 0;
  const summe = e.saetze.reduce((sum, s) => {
    const wdh = s.wdh ?? 0;
    if (einheit === 's') return sum + (SEKUNDEN_JE_WDH[ex.id] ? wdh * SEKUNDEN_JE_WDH[ex.id] : s.sekunden ?? 0);
    return sum + (einheit === 'kg' ? wdh * Math.max(0, basis + (s.gewicht ?? 0)) : wdh);
  }, 0);
  return Math.round(summe);
}

export function formatVolumen(v: number, einheit: VolumenEinheit): string {
  if (einheit === 's' && v >= 60) return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')} min`;
  return `${v.toLocaleString('de-DE')} ${einheit}`;
}
