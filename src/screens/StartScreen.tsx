import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { Ring, painColors } from '../components/ui';
import { dayKey, daysBetween, formatLong, weekStart } from '../logic/dates';
import { computeStreak, jokerAvailable, nextUnit, sessionsInWeek } from '../logic/rules';
import { shareBackup } from '../logic/backup';
import { refresh } from '../logic/engine';
import { fingerWarnung, phaseHint, resolveItem } from '../logic/phase';
import { PHASE_NAME, type Exercise, type PainLog, type Session, type Settings, type Stats, type Unit, type WeekStatus } from '../types';

export function StartScreen() {
  const today = dayKey();
  const data = useLiveQuery(async () => {
    const [settings, stats, sessions, units, weeks, painToday, exercises, painLogs] = await Promise.all([
      db.settings.get('main').then((s) => (s ? withDefaults(s) : undefined)),
      db.stats.get('main'),
      db.sessions.toArray(),
      db.units.toArray(),
      db.weekStatus.toArray(),
      db.painLogs.get(today),
      db.exercises.toArray(),
      db.painLogs.toArray()
    ]);
    return { settings, stats, sessions, units, weeks, painToday, exercises, painLogs };
  }, [today]);

  if (!data || !data.settings) return <div className="screen" />;
  return <StartContent {...data} settings={data.settings} today={today} />;
}

interface StartData {
  settings: Settings;
  stats: Stats | undefined;
  sessions: Session[];
  units: Unit[];
  weeks: WeekStatus[];
  painToday: PainLog | undefined;
  exercises: Exercise[];
  painLogs: PainLog[];
}

const HINT_KEY = 'backup-phasen-hinweis-weg';

function StartContent({ settings, stats, sessions, units, weeks, painToday, exercises, painLogs, today }: StartData & { today: string }) {
  const app = useApp();
  const phase = settings.aktuellePhase;
  const empfohlen = phaseHint(phase, painLogs, today);
  const [hintWeg, setHintWeg] = useState(() => localStorage.getItem(HINT_KEY) === String(empfohlen));

  const thisWeek = sessionsInWeek(sessions, weekStart(today));
  const reached = thisWeek >= settings.wochenziel;
  const streak = computeStreak(weeks, reached);
  const beste = Math.max(stats?.besteSerie ?? 0, streak.beste);
  const joker = jokerAvailable(weeks, settings, today);
  const next = nextUnit(units, sessions, phase);
  const activeCount = next
    ? next.items.map((i) => resolveItem(i, phase)).filter((v) => v && !exercises.find((e) => e.id === v.exerciseId)?.pausiert).length
    : 0;
  const finger = next?.fingerEinheit ? fingerWarnung(units, sessions).text : null;
  const restSuggested = painToday && painToday.stufe >= settings.schwelleRuhetag;
  const backupDue = settings.letztesBackup
    ? daysBetween(dayKey(new Date(settings.letztesBackup)), today) >= settings.backupErinnerungTage
    : sessions.length > 0 && daysBetween(settings.startDatum, today) >= settings.backupErinnerungTage;

  const takeRestDay = async () => {
    await db.painLogs.update(today, { ruhetag: true });
    await refresh();
    app.toast('Ruhetag eingetragen. Gute Entscheidung – deine Serie ist geschützt.');
  };

  const fehlend = settings.wochenziel - thisWeek;

  return (
    <div className="screen">
      <div>
        <p className="muted" style={{ fontSize: 15 }}>{formatLong(today)}</p>
        <h1 style={{ marginTop: 2 }}>{sessions.length === 0 ? 'Willkommen bei BackUp' : 'Schön, dass du da bist'}</h1>
      </div>

      {backupDue && (
        <div className="card tight spread">
          <p style={{ fontSize: 15 }}>Zeit für ein Backup?</p>
          <button className="btn small secondary" onClick={() => shareBackup().then((ok) => ok && app.toast('Gesichert. Danke!')).catch(() => app.toast('Das hat nicht geklappt. Versuch es noch einmal.'))}>Jetzt sichern</button>
        </div>
      )}

      <section className="hero">
        <svg className="deco" aria-hidden="true" width="150" height="110" viewBox="0 0 190 140"><path d="M0 140 L60 50 L95 90 L135 20 L190 100 L190 140 Z" fill="#fff" /></svg>
        <p style={{ fontSize: 15, fontWeight: 600 }}>Deine Einheiten insgesamt</p>
        <p className="big">{sessions.length}</p>
        <p style={{ fontSize: 15, fontWeight: 500, marginTop: 8, position: 'relative' }}>
          {sessions.length === 0 ? 'Die erste ist die wichtigste. Los geht’s!' : 'Jede Einheit zählt. Diese Zahl wächst nur.'}
        </p>
      </section>

      <section className="card row" style={{ gap: 18, padding: '16px 18px' }}>
        <Ring value={thisWeek} max={settings.wochenziel} label={`${thisWeek} von ${settings.wochenziel} Einheiten diese Woche`}>
          <span className="display" style={{ fontWeight: 700, fontSize: 24, lineHeight: 1 }}>{thisWeek}/{settings.wochenziel}</span>
          <span className="small muted">Woche</span>
        </Ring>
        <div className="stack" style={{ gap: 8, flex: 1 }}>
          <p style={{ fontWeight: 600, fontSize: 16 }}>
            {reached ? 'Wochenziel geschafft!' : `Noch ${fehlend} ${fehlend === 1 ? 'Einheit' : 'Einheiten'} bis zum Wochenziel`}
          </p>
          <div className="row small muted" style={{ gap: 12, flexWrap: 'wrap' }}>
            <span><b style={{ color: 'var(--ink)', fontSize: 15 }}>{streak.aktuell}</b> Wo. Serie</span>
            <span><b style={{ color: 'var(--ink)', fontSize: 15 }}>{beste}</b> beste</span>
            <span><b style={{ color: 'var(--ink)', fontSize: 15 }}>{joker}</b> Joker</span>
          </div>
        </div>
      </section>

      {streak.aktuell === 0 && streak.gebrochen && beste > 0 && (
        <p className="notice peach">Neue Serie startet – deine beste bleibt {beste} {beste === 1 ? 'Woche' : 'Wochen'}.</p>
      )}

      {restSuggested && (
        <section className="card stack" style={{ background: 'var(--green-soft)' }}>
          <div className="row">
            <Icon name="moon" />
            <h3>Heute lieber Ruhetag?</h3>
          </div>
          {painToday?.ruhetag ? (
            <p style={{ fontSize: 15, lineHeight: 1.45 }}>Ruhetag ist eingetragen. Erholung ist auch Training – deine Serie ist geschützt.</p>
          ) : (
            <>
              <p style={{ fontSize: 15, lineHeight: 1.45 }}>Dein Rücken meldet sich heute deutlich. Ein Ruhetag ist völlig okay und schützt deine Serie. Trainieren kannst du trotzdem, wenn es sich gut anfühlt.</p>
              <button className="btn dark" onClick={takeRestDay}>Ja, Ruhetag nehmen</button>
            </>
          )}
        </section>
      )}

      {empfohlen && !hintWeg && (
        <section className="card stack" style={{ gap: 10, background: 'var(--green-soft)' }}>
          <div className="row">
            <Icon name="leaf" />
            <h3>Starke Entwicklung!</h3>
          </div>
          <p style={{ fontSize: 15, lineHeight: 1.45 }}>
            Deine Schmerzwerte sind seit {empfohlen === 2 ? '2 Wochen' : '4 Wochen'} niedrig. Besprich mit deinem Physio, ob du in Phase {empfohlen} ({PHASE_NAME[empfohlen]}) wechseln kannst.
          </p>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn small dark" onClick={() => app.push({ name: 'settings' })}>Zur Phase</button>
            <button className="btn small ghost" onClick={() => { localStorage.setItem(HINT_KEY, String(empfohlen)); setHintWeg(true); }}>Später</button>
          </div>
        </section>
      )}

      {next && (
        <section className="card stack" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 14 }}>
            <div className="display" style={{ width: 52, height: 52, borderRadius: 16, background: 'var(--peach)', color: 'var(--orange-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 24, flex: 'none' }}>
              {next.name.trim().charAt(0).toUpperCase()}
            </div>
            <div style={{ minWidth: 0 }}>
              <p className="small muted" style={{ fontWeight: 500 }}>Nächste Einheit</p>
              <p className="display" style={{ fontWeight: 700, fontSize: 20, marginTop: 2 }}>{next.name}</p>
              <p className="small muted" style={{ marginTop: 2 }}>{activeCount} {activeCount === 1 ? 'Übung' : 'Übungen'}{next.dauerMin ? ` · ca. ${next.dauerMin} Min.` : ''}</p>
            </div>
          </div>
          {finger && <p className="notice warn">{finger}</p>}
          <button className="btn" onClick={() => app.push({ name: 'training', unitId: next.id })}>
            Los geht’s <Icon name="arrow" size={20} stroke={2.5} />
          </button>
          <button className="btn ghost" onClick={() => app.setTab('einheiten')}>Andere Einheit wählen</button>
        </section>
      )}

      {painToday ? (
        <button className="link-row" onClick={() => app.push({ name: 'pain', datum: today })}>
          <span className="pain-bubble" style={{ width: 36, height: 36, fontSize: 18, borderWidth: 2, background: painColors(painToday.stufe).bg, borderColor: painColors(painToday.stufe).border }}>{painToday.stufe}</span>
          <span className="grow">Schmerz heute eingetragen</span>
          <span className="small" style={{ color: 'var(--orange-dark)' }}>Ändern</span>
        </button>
      ) : (
        <button className="link-row" style={{ border: '2px dashed var(--peach-line)', background: 'transparent' }} onClick={() => app.push({ name: 'pain', datum: today })}>
          <span style={{ color: 'var(--orange-dark)', display: 'flex' }}><Icon name="heart" /></span>
          <span className="grow">Schmerz heute eintragen</span>
          <span className="small" style={{ color: 'var(--orange-dark)' }}>10 Sek.</span>
        </button>
      )}
    </div>
  );
}
