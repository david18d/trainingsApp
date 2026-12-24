import { ALL_TABLES, db } from '../db';
import { dayKey } from './dates';
import { planeMitteilungen } from '../mitteilungen';
import { istAndroidApp, teileDatei } from '../native';
import { V } from '../variant';

const FORMAT = V.dbName;

export async function createBackupFile(): Promise<File> {
  const data: Record<string, unknown[]> = {};
  for (const t of ALL_TABLES) data[t] = await db.table(t).toArray();
  const payload = { format: FORMAT, version: 1, erstellt: new Date().toISOString(), data };
  const name = `${V.id === 'backup' ? 'training-backup' : 'locked-sicherung'}-${dayKey()}.json`;
  return new File([JSON.stringify(payload)], name, { type: 'application/json' });
}

function herunterladen(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Öffnet das Teilen-Menü oder lädt die Datei herunter. Gibt false zurück, wenn abgebrochen. */
export async function shareBackup(): Promise<boolean> {
  const file = await createBackupFile();
  if (istAndroidApp) {
    if (!(await teileDatei(file, `${V.name} – Sicherung`))) return false;
  } else if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `${V.name} – Sicherung` });
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return false;
      // Chrome auf Android lehnt das Teilen von JSON-Dateien ab, obwohl canShare zustimmt
      herunterladen(file);
    }
  } else {
    herunterladen(file);
  }
  await db.settings.update('main', { letztesBackup: new Date().toISOString() });
  planeMitteilungen();
  return true;
}

export class RestoreError extends Error {}

export async function readBackup(file: File): Promise<Record<string, unknown[]>> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new RestoreError(`Diese Datei ist keine Sicherung von ${V.name}.`);
  }
  const p = parsed as { format?: string; data?: Record<string, unknown[]> };
  if (p?.format !== FORMAT || !p.data || !Array.isArray(p.data.sessions) || !Array.isArray(p.data.settings)) {
    throw new RestoreError(`Diese Datei ist keine Sicherung von ${V.name}.`);
  }
  return p.data;
}

export async function restoreBackup(data: Record<string, unknown[]>): Promise<void> {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) {
      await db.table(t).clear();
      const rows = data[t];
      if (Array.isArray(rows) && rows.length) await db.table(t).bulkPut(rows);
    }
  });
}
