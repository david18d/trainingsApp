/** Alles, was in der Android-App (Capacitor) anders läuft als im Browser. */
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { KeepAwake } from '@capacitor-community/keep-awake';
import type { Erinnerung } from './logic/erinnerungen';

export const istAndroidApp = Capacitor.getPlatform() === 'android';

/** Zurück-Taste abfangen. Gibt die Aufräum-Funktion zurück. */
export function beiZurueck(fn: () => void): () => void {
  const griff = App.addListener('backButton', fn);
  return () => void griff.then((g) => g.remove());
}

/** In den Hintergrund statt beenden, wie bei Android üblich */
export const appVerlassen = () => void App.minimizeApp();

/** Bildschirm anlassen. Gibt die Aufräum-Funktion zurück. */
export function bildschirmAnlassen(): () => void {
  KeepAwake.keepAwake().catch(() => {});
  return () => void KeepAwake.allowSleep().catch(() => {});
}

/** Öffnet das Teilen-Menü mit der Datei. Gibt false zurück, wenn abgebrochen. */
export async function teileDatei(file: File, titel: string): Promise<boolean> {
  const { uri } = await Filesystem.writeFile({
    path: file.name,
    data: await file.text(),
    directory: Directory.Cache,
    encoding: Encoding.UTF8
  });
  try {
    await Share.share({ title: titel, files: [uri] });
    return true;
  } catch (e) {
    if (/cancel/i.test((e as Error).message)) return false;
    throw e;
  }
}

const KANAL = 'erinnerungen';

/** Fragt bei Bedarf nach der Erlaubnis. Gibt false zurück, wenn Mitteilungen nicht erlaubt sind. */
export async function mitteilungenErlauben(): Promise<boolean> {
  const { display } = await LocalNotifications.requestPermissions();
  return display === 'granted';
}

/** Ersetzt alle geplanten Mitteilungen */
export async function setzeMitteilungen(liste: Erinnerung[]): Promise<void> {
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
  if (!liste.length || (await LocalNotifications.checkPermissions()).display !== 'granted') return;
  await LocalNotifications.createChannel({ id: KANAL, name: 'Erinnerungen', importance: 4 });
  await LocalNotifications.schedule({
    // Nicht minutengenau: Sonst öffnet Android jedes Mal die Einstellung für exakte Wecker
    notifications: liste.map((e) => ({
      id: e.id, title: e.titel, body: e.text, channelId: KANAL, isExactNotification: false, schedule: { at: e.zeit, allowWhileIdle: true }
    }))
  });
}
