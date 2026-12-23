/** Alles, was in der Android-App (Capacitor) anders läuft als im Browser. */
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { KeepAwake } from '@capacitor-community/keep-awake';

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
