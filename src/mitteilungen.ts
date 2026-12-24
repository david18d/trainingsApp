// Plant die Mitteilungen der Android-App. Im Browser passiert hier nichts.
import { db, getSettings } from './db';
import { sichernErinnerungen, trainingsErinnerungen } from './logic/erinnerungen';
import { istAndroidApp, setzeMitteilungen } from './native';

let laufend: Promise<void> = Promise.resolve();

async function planen(): Promise<void> {
  const [settings, sessions] = await Promise.all([getSettings(), db.sessions.toArray()]);
  const jetzt = new Date();
  await setzeMitteilungen([
    ...(settings.trainingErinnern ? trainingsErinnerungen(settings, sessions, jetzt) : []),
    ...(settings.sichernErinnern ? sichernErinnerungen(settings, sessions, jetzt) : [])
  ]);
}

/** Alle Mitteilungen nach dem aktuellen Stand neu planen, immer nacheinander. Fehler stören die App nicht. */
export function planeMitteilungen(): void {
  if (!istAndroidApp) return;
  laufend = laufend.then(planen).catch(() => {});
}
