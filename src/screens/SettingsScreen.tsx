import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, werkseinstellungen, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { Segmente, Stepper, Switch } from '../components/ui';
import type { Settings } from '../types';
import { formatLong, dayKey } from '../logic/dates';
import { readBackup, restoreBackup, RestoreError, shareBackup } from '../logic/backup';
import { refresh } from '../logic/engine';
import { ERINNERUNG_STUNDE } from '../logic/erinnerungen';
import { istAndroidApp, mitteilungenErlauben } from '../native';
import { STANDARD_KOERPERGEWICHT } from '../logic/volumen';
import { V } from '../variant';

const START_TEXT = {
  fokus: 'Nur das nächste Training und deine Favoriten.',
  kompakt: 'Nächstes Training, Woche und Level.',
  ausfuehrlich: 'Alles auf einen Blick, mit Wochenverlauf, Tests und letztem Training.'
};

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

  const row = (label: string, hint: string, wert: number, onChange: (v: number) => void, min: number, max: number, step = 1) => (
    <div className="zeile">
      <span className="grow"><span className="titel">{label}</span><span className="small muted" style={{ lineHeight: 1.35 }}>{hint}</span></span>
      <Stepper label={label} value={wert} min={min} max={max} step={step} onChange={onChange} />
    </div>
  );

  const setErinnern = async (feld: 'trainingErinnern' | 'sichernErinnern', an: boolean) => {
    if (an && !(await mitteilungenErlauben().catch(() => false))) {
      app.toast('Erlaube LOCKED zuerst Mitteilungen in den Handy-Einstellungen.');
      return;
    }
    await set({ [feld]: an });
  };

  const doBackup = async () => {
    setBusy(true);
    try {
      if (await shareBackup()) app.toast('Gesichert. Leg die Datei z. B. in Google Drive ab.');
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
      <h1>Einstellungen</h1>

      <section className="stack" style={{ gap: 8 }}>
        <span className="eyebrow">Training</span>
        <div className="card liste">
          {row('Wochenziel', 'Trainings pro Woche', settings.wochenziel, (v) => set({ wochenziel: v }), 1, 7)}
          {row('Joker', 'Pro Monat – rettet die Serie in einer Woche ohne Ziel', settings.jokerProMonat, (v) => set({ jokerProMonat: v }), 0, 4)}
          {row('Körpergewicht', 'In kg, für Tests in % Körpergewicht', settings.koerpergewicht ?? STANDARD_KOERPERGEWICHT, (v) => set({ koerpergewicht: v }), 30, 150, 0.5)}
        </div>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <span className="eyebrow">Ansicht</span>
        <div className="card stack" style={{ gap: 18 }}>
          <div className="stack" style={{ gap: 8 }}>
            <span className="label">Startseite</span>
            <Segmente label="Startseite" wert={settings.startAnsicht ?? 'kompakt'} onChange={(v) => set({ startAnsicht: v })}
              optionen={[{ id: 'fokus', name: 'Fokus' }, { id: 'kompakt', name: 'Kompakt' }, { id: 'ausfuehrlich', name: 'Ausführlich' }]} />
            <span className="small muted">{START_TEXT[settings.startAnsicht ?? 'kompakt']}</span>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <span className="label">Trainings</span>
            <Segmente label="Trainings" wert={settings.trainingsAnsicht ?? 'liste'} onChange={(v) => set({ trainingsAnsicht: v })}
              optionen={[{ id: 'liste', name: 'Liste' }, { id: 'karten', name: 'Karten' }]} />
          </div>
          <div className="stack" style={{ gap: 8 }}>
            <span className="label">Start-Reiter</span>
            <Segmente label="Start-Reiter" wert={settings.startMitte ? 'mitte' : 'links'} onChange={(v) => set({ startMitte: v === 'mitte' })}
              optionen={[{ id: 'links', name: 'Links' }, { id: 'mitte', name: 'Mitte' }]} />
          </div>
        </div>
      </section>

      {istAndroidApp && (
        <section className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">Mitteilungen</span>
          <div className="card stack" style={{ gap: 18 }}>
            <Switch label="Ans Training erinnern" hint="Wenn du ab heute jeden Tag trainieren musst, um dein Wochenziel zu schaffen"
              checked={!!settings.trainingErinnern} onChange={(v) => setErinnern('trainingErinnern', v)} />
            <Switch label="Ans Sichern erinnern" hint={`Nach ${settings.backupErinnerungTage} Tagen, einstellbar unter „Deine Daten“`}
              checked={!!settings.sichernErinnern} onChange={(v) => setErinnern('sichernErinnern', v)} />
            {(settings.trainingErinnern || settings.sichernErinnern) && (
              <div className="spread">
                <span className="label">Uhrzeit (volle Stunde)</span>
                <Stepper label="Uhrzeit" value={settings.erinnerungStunde ?? ERINNERUNG_STUNDE} min={6} max={22} onChange={(v) => set({ erinnerungStunde: v })} />
              </div>
            )}
          </div>
        </section>
      )}

      <section className="stack" style={{ gap: 8 }}>
        <span className="eyebrow">Deine Daten</span>
        <div className="card stack" style={{ gap: 14 }}>
          <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>
            Liegen nur auf diesem {V.geraet}. {settings.letztesBackup ? `Zuletzt gesichert: ${formatLong(dayKey(new Date(settings.letztesBackup)))}.` : 'Noch nie gesichert.'}
          </p>
          <button className="btn" disabled={busy} onClick={doBackup}><Icon name="save" size={20} /> Sichern</button>
        </div>
        <div className="card liste">
          {row('Ans Sichern erinnern', 'Nach so vielen Tagen', settings.backupErinnerungTage, (v) => set({ backupErinnerungTage: v }), 7, 90)}
          <input ref={fileRef} type="file" accept={istAndroidApp ? undefined : '.json,application/json'} style={{ display: 'none' }} onChange={(e) => pickFile(e.target.files?.[0])} />
          <button className="zeile" onClick={() => fileRef.current?.click()}><span className="grow titel">Sicherung wiederherstellen</span><Icon name="chevron" size={16} /></button>
          <button className="zeile" onClick={() => setReset(1)}><span className="grow titel" style={{ color: 'var(--alarm)' }}>App zurücksetzen</span><Icon name="chevron" size={16} /></button>
        </div>
      </section>

      <p className="small muted" style={{ textAlign: 'center', marginTop: 8 }}>LOCKED · Locked in. Send it.</p>

      {pending && (
        <Frage titel="Sicherung wiederherstellen?" text={`Alle Daten auf diesem ${V.geraet} werden durch die Sicherung ersetzt (${(pending.sessions ?? []).length} Trainings).`}
          ja="Ja, ersetzen" busy={busy} onJa={doRestore} onNein={() => setPending(null)} />
      )}
      {reset === 1 && (
        <Frage titel="App zurücksetzen?" text="Löscht alles: Trainings im Verlauf, Tests, Erfolge, eigene Übungen und Trainings, Favoriten und Einstellungen. Sichere vorher, wenn du etwas behalten willst."
          ja="Weiter" onJa={() => setReset(2)} onNein={() => setReset(0)} />
      )}
      {reset === 2 && (
        <Frage titel="Wirklich alles löschen?" text="Letzte Frage: Das lässt sich nicht rückgängig machen." ja="Ja, alles löschen" busy={busy} onNein={() => setReset(0)}
          onJa={async () => {
            setBusy(true);
            await werkseinstellungen();
            window.location.replace(import.meta.env.BASE_URL);
          }} />
      )}
    </div>
  );
}

function Frage({ titel, text, ja, busy = false, onJa, onNein }: { titel: string; text: string; ja: string; busy?: boolean; onJa: () => void; onNein: () => void }) {
  return (
    <div className="celebrate-backdrop" onClick={onNein}>
      <div className="celebrate" role="dialog" aria-modal="true" aria-label={titel} onClick={(e) => e.stopPropagation()} style={{ animation: 'none' }}>
        <h2>{titel}</h2>
        <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>{text}</p>
        <button className="btn secondary" onClick={onNein}>Abbrechen</button>
        <button className="btn ghost" style={{ color: 'var(--alarm)' }} disabled={busy} onClick={onJa}>{ja}</button>
      </div>
    </div>
  );
}
