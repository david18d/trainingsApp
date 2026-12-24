// Wann erinnert die App ans Training und ans Sichern? Reine Berechnung, geplant wird in src/mitteilungen.ts.
import type { Session, Settings } from '../types';
import { addDays, dayKey, daysBetween, parseDay, weekStart } from './dates';
import { sessionDay, sessionsInWeek } from './rules';

export interface Erinnerung {
  id: number;
  zeit: Date;
  titel: string;
  text: string;
}

/** So weit wird vorausgeplant. Wer die App länger nicht öffnet, bekommt danach Ruhe. */
const TAGE_VORAUS = 28;
export const ERINNERUNG_STUNDE = 17;

function um(tag: string, stunde: number): Date {
  const d = parseDay(tag);
  d.setHours(stunde, 0, 0, 0);
  return d;
}

function trainingText(fehlen: number, tage: number): string {
  const trainings = fehlen === 1 ? 'Noch 1 Training' : `Noch ${fehlen} Trainings`;
  if (fehlen > tage) return `${trainings} bis zum Wochenziel. Jedes davon zählt.`;
  if (tage === 1) return `${trainings} bis zum Wochenziel, und heute ist der letzte Tag.`;
  return `${trainings} bis zum Wochenziel, und die Woche hat noch ${tage} Tage.`;
}

/**
 * Erinnert an jedem Tag, an dem fürs Wochenziel kein Ruhetag mehr drin ist: Es fehlen mindestens so viele
 * Trainings, wie die Woche noch Tage hat (heute mitgezählt). Tage mit Training bleiben still.
 */
export function trainingsErinnerungen(settings: Settings, sessions: Session[], jetzt: Date): Erinnerung[] {
  const heute = dayKey(jetzt);
  const trainiert = new Set(sessions.map(sessionDay));
  const liste: Erinnerung[] = [];
  for (let i = 0; i < TAGE_VORAUS; i++) {
    const tag = addDays(heute, i);
    const zeit = um(tag, settings.erinnerungStunde ?? ERINNERUNG_STUNDE);
    const montag = weekStart(tag);
    const fehlen = settings.wochenziel - sessionsInWeek(sessions, montag);
    const tage = 7 - daysBetween(montag, tag);
    if (zeit <= jetzt || trainiert.has(tag) || fehlen <= 0 || fehlen < tage) continue;
    liste.push({ id: 100 + i, zeit, titel: 'Zeit fürs Training', text: trainingText(fehlen, tage) });
  }
  return liste;
}

/** Tag, ab dem Sichern fällig ist; null, solange es nichts zu sichern gibt */
export function sichernFaelligAm(settings: Settings, sessions: Session[]): string | null {
  if (settings.letztesBackup) return addDays(dayKey(new Date(settings.letztesBackup)), settings.backupErinnerungTage);
  return sessions.length > 0 ? addDays(settings.startDatum, settings.backupErinnerungTage) : null;
}

/** Am Tag der Fälligkeit und danach jede Woche, bis gesichert wurde */
export function sichernErinnerungen(settings: Settings, sessions: Session[], jetzt: Date): Erinnerung[] {
  const faellig = sichernFaelligAm(settings, sessions);
  if (!faellig) return [];
  const heute = dayKey(jetzt);
  let tag = addDays(faellig, 7 * Math.max(0, Math.floor(daysBetween(faellig, heute) / 7)));
  const liste: Erinnerung[] = [];
  while (liste.length < 4) {
    const zeit = um(tag, settings.erinnerungStunde ?? ERINNERUNG_STUNDE);
    if (zeit > jetzt) liste.push({ id: 200 + liste.length, zeit, titel: 'Zeit zum Sichern', text: 'Sichere deine Trainings, damit nichts verloren geht.' });
    tag = addDays(tag, 7);
  }
  return liste;
}
