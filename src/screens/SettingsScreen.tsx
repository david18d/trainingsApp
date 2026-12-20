import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, werkseinstellungen, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { ScreenHeader, Stepper, Switch } from '../components/ui';
import type { Settings } from '../types';
import { formatLong, dayKey } from '../logic/dates';
import { readBackup, restoreBackup, RestoreError, shareBackup } from '../logic/backup';
import { refresh } from '../logic/engine';
import { V } from '../variant';

export function SettingsScreen() {
  const app = useApp();
  const settings = useLiveQuery(() => db.settings.get('main').then((s) => (s ? withDefaults(s) : undefined)), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Record<string, unknown[]> | null>(null);
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState<0 | 1 | 2>(0);

  if (!settings) return <div className="screen" />;
  const set = async (patch: Partial<Settings>) => {
    await db.settings.update('main', patch);
    await refresh();
  };

  const row = (label: string, hint: string, key: keyof Settings, min: number, max: number) => (
    <div className="stack" style={{ gap: 4, padding: '10px 0', borderTop: '1px solid var(--set-border)' }}>
      <div className="spread">
        <span className="label" style={{ flex: 1 }}>{label}</span>
        <Stepper label={label} value={settings[key] as number} min={min} max={max} onChange={(v) => set({ [key]: v })} />
      </div>
      <span className="small muted" style={{ lineHeight: 1.4 }}>{hint}</span>
    </div>
  );

  const doBackup = async () => {
    setBusy(true);
    try {
      if (await shareBackup()) app.toast(V.id === 'backup' ? 'Gesichert. Speichere die Datei am besten in iCloud Drive.' : 'Gesichert.');
    } catch {
      app.toast('Das Sichern hat nicht geklappt. Versuch es bitte noch einmal.');
    } finally {
      setBusy(false);
    }
  };

  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setPending(await readBackup(f));
    } catch (e) {
      app.toast(e instanceof RestoreError ? e.message : 'Die Datei konnte nicht gelesen werden.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const doRestore = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await restoreBackup(pending);
      await refresh();
      setPending(null);
      app.toast('Wiederhergestellt. Willkommen zurück!');
    } catch {
      app.toast('Das Wiederherstellen hat nicht geklappt. Deine bisherigen Daten sind unverändert.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <ScreenHeader title="Einstellungen" onBack={app.pop} />

      {V.schmerz && <section className="card stack" style={{ gap: 12 }}>
        <h2>Abschluss</h2>
        <Switch checked={settings.physioSchritteZeigen} onChange={(v) => set({ physioSchritteZeigen: v })} label="Physio-Übungen im Abschluss anzeigen" />
        <span className="small muted" style={{ lineHeight: 1.4 }}>Nervengleiten und McKenzie Press-up – nur, wenn dein Physio sie dir gezeigt hat.</span>
      </section>}

      <section className="card" style={{ paddingTop: 8, paddingBottom: 8 }}>
        {row('Wochenziel', 'So viele Einheiten pro Woche (Montag bis Sonntag).', 'wochenziel', 1, 7)}
        {row('Joker pro Monat', 'Rettet die Serie in einer Woche ohne Ziel. Nicht ansparbar.', 'jokerProMonat', 0, 4)}
        {!V.schmerz && (
          <div className="stack" style={{ gap: 4, padding: '10px 0', borderTop: '1px solid var(--set-border)' }}>
            <div className="spread">
              <span className="label" style={{ flex: 1 }}>Körpergewicht (kg)</span>
              <Stepper label="Körpergewicht" value={settings.koerpergewicht ?? 70} min={30} max={150} step={0.5} onChange={(v) => set({ koerpergewicht: v })} />
            </div>
            <span className="small muted" style={{ lineHeight: 1.4 }}>Für Tests in % Körpergewicht (Max Hang, Klimmzug).</span>
          </div>
        )}
      </section>

      {V.schmerz && <section className="card stack" style={{ paddingTop: 14, paddingBottom: 8, gap: 0 }}>
        <p className="notice peach" style={{ marginBottom: 6 }}>Diese Werte bitte mit Arzt/Physio abstimmen.</p>
        {row('Ruhetag vorschlagen ab', 'Tagesschmerz ab diesem Wert: BackUp schlägt einen Ruhetag vor, die Woche zählt dann als Schutzwoche.', 'schwelleRuhetag', 1, 10)}
        {row('Übung pausieren ab', 'Schmerzwert nach einer Übung, ab dem sie automatisch pausiert wird.', 'schwelleUebungPausieren', 1, 10)}
        {row('„Schlimmer“ in Folge', 'So oft hintereinander „schlimmer“, dann wird die Übung pausiert.', 'anzahlSchlimmerBisPause', 1, 10)}
      </section>}

      <section className="card stack" style={{ gap: 12 }}>
        <h2>Sichern</h2>
        <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>
          Deine Daten liegen nur auf diesem {V.geraet}. Sichere sie ab und zu und lege die Datei {V.id === 'backup' ? 'in iCloud Drive' : 'z. B. in Google Drive'} ab.
          {settings.letztesBackup ? ` Zuletzt gesichert: ${formatLong(dayKey(new Date(settings.letztesBackup)))}.` : ' Noch nie gesichert.'}
        </p>
        <button className="btn" disabled={busy} onClick={doBackup}><Icon name="save" size={20} /> Sichern</button>
        {row('Erinnern nach (Tagen)', 'Auf dem Start-Bildschirm erscheint dann ein kurzer Hinweis.', 'backupErinnerungTage', 7, 90)}
      </section>

      <section className="card stack" style={{ gap: 12 }}>
        <h2>Wiederherstellen</h2>
        <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Holt eine Sicherung zurück, z. B. auf einem neuen {V.geraet}.</p>
        <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(e) => pickFile(e.target.files?.[0])} />
        {pending ? (
          <div className="stack">
            <p className="notice warn">Alle Daten auf diesem {V.geraet} werden durch die Sicherung ersetzt ({(pending.sessions ?? []).length} Einheiten). Fortfahren?</p>
            <div className="grid2">
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setPending(null)}>Abbrechen</button>
              <button className="btn small dark" style={{ width: '100%' }} disabled={busy} onClick={doRestore}>Ja, ersetzen</button>
            </div>
          </div>
        ) : (
          <button className="btn secondary" onClick={() => fileRef.current?.click()}><Icon name="restore" size={20} /> Sicherung auswählen</button>
        )}
      </section>

      {!V.schmerz && <section className="card stack" style={{ gap: 12 }}>
        <h2>App zurücksetzen</h2>
        <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Löscht alles: Trainings im Verlauf, Tests, Erfolge, eigene Übungen und Trainings, Favoriten und Einstellungen. Danach ist die App wie neu.</p>
        {reset === 0 && <button className="btn ghost" onClick={() => setReset(1)}>App zurücksetzen</button>}
        {reset === 1 && (
          <div className="stack">
            <p className="notice warn">Wirklich alles löschen? Sichere vorher, wenn du deine Daten behalten willst.</p>
            <div className="grid2">
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setReset(0)}>Abbrechen</button>
              <button className="btn small dark" style={{ width: '100%' }} onClick={() => setReset(2)}>Weiter</button>
            </div>
          </div>
        )}
        {reset === 2 && (
          <div className="stack">
            <p className="notice warn"><b>Letzte Frage:</b> Das lässt sich nicht rückgängig machen. Alles endgültig löschen?</p>
            <div className="grid2">
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setReset(0)}>Abbrechen</button>
              <button className="btn small dark" style={{ width: '100%' }} disabled={busy} onClick={async () => {
                setBusy(true);
                await werkseinstellungen();
                window.location.replace(import.meta.env.BASE_URL);
              }}>Ja, alles löschen</button>
            </div>
          </div>
        )}
      </section>}
    </div>
  );
}
