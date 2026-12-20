import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { dayKey, daysBetween, weekStart } from '../logic/dates';
import { computeStreak, nextUnit, sessionsInWeek } from '../logic/rules';
import { shareBackup } from '../logic/backup';
import { fingerWarnung } from '../logic/plan';
import { gesamtPunkte, levelInfo, PUNKTE_ARTEN, PUNKTE_FARBE, PUNKTE_NAME, summe, wochenPunkte, fmtPunkte } from '../logic/points';
import { formatTestWert, testVerlauf } from '../logic/tests';
import { V } from '../variant';
import { Sparkline } from './TestsScreen';

/** Start von LOCKED: Wochenpunkte, Level je Kategorie, nächster Favorit, Test-Highlight. */
export function LockedStartScreen() {
  const app = useApp();
  const today = dayKey();
  const data = useLiveQuery(async () => {
    const [settings, stats, sessions, units, weeks, exercises, tests] = await Promise.all([
      db.settings.get('main'), db.stats.get('main'), db.sessions.toArray(), db.units.toArray(), db.weekStatus.toArray(), db.exercises.toArray(), db.tests.toArray()
    ]);
    return { settings: withDefaults(settings), stats, sessions, units, weeks, exercises, tests };
  }, [today]);
  if (!data) return <div className="screen" />;
  const { settings, stats, sessions, units, weeks, exercises, tests } = data;

  const thisWeek = sessionsInWeek(sessions, weekStart(today));
  const streak = computeStreak(weeks, thisWeek >= settings.wochenziel);
  const beste = Math.max(stats?.besteSerie ?? 0, streak.beste);
  const gesamt = gesamtPunkte(sessions, exercises);
  const woche = wochenPunkte(sessions, exercises, weekStart(today));
  const level = levelInfo(summe(gesamt) / 3).level;
  const next = nextUnit(units, sessions);
  const favoriten = units.filter((u) => u.inRotation).length;
  const finger = next?.fingerEinheit ? fingerWarnung(units, sessions).text : null;
  const backupDue = settings.letztesBackup
    ? daysBetween(dayKey(new Date(settings.letztesBackup)), today) >= settings.backupErinnerungTage
    : sessions.length > 0 && daysBetween(settings.startDatum, today) >= settings.backupErinnerungTage;

  // Test mit dem jüngsten Ergebnis hervorheben
  const highlight = V.tests
    .map((def) => ({ def, verlauf: testVerlauf(def, tests) }))
    .filter((t) => t.verlauf.length > 0)
    .sort((a, b) => b.verlauf[b.verlauf.length - 1].e.datum.localeCompare(a.verlauf[a.verlauf.length - 1].e.datum))[0];

  return (
    <div className="screen">
      <div className="spread">
        <div className="row" style={{ gap: 10 }}>
          <LockLogo />
          <span className="wordmark">LOCKED</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="lv-pill" aria-label={`Gesamtlevel ${level}`}>LV {level}</span>
          <button className="icon-btn" aria-label="Mehr" onClick={() => app.push({ name: 'mehr' })}><Icon name="settings" size={20} /></button>
        </div>
      </div>

      {backupDue && (
        <div className="card tight spread">
          <p style={{ fontSize: 15 }}>Zeit, deine Daten zu sichern?</p>
          <button className="btn small secondary" onClick={() => shareBackup().then((ok) => ok && app.toast('Gesichert.')).catch(() => app.toast('Das hat nicht geklappt.'))}>Sichern</button>
        </div>
      )}

      <div className="spread" style={{ alignItems: 'flex-end' }}>
        <div>
          <p className="eyebrow">Diese Woche</p>
          <p className="display" style={{ fontWeight: 800, fontSize: 64, lineHeight: 0.95 }}>
            {fmtPunkte(summe(woche))}<span className="muted" style={{ fontSize: 22, fontWeight: 700 }}> Pkt</span>
          </p>
          <p className="small muted" style={{ marginTop: 4 }}>{thisWeek} von {settings.wochenziel} Trainings</p>
        </div>
        <div className="streak-box">
          <span className="display" style={{ color: 'var(--orange)', fontWeight: 800, fontSize: 30, lineHeight: 1 }}>{streak.aktuell}</span>
          <span className="small muted" style={{ lineHeight: 1.2 }}>Wochen<br />am Stück</span>
        </div>
      </div>

      <div className="grid2">
        {PUNKTE_ARTEN.map((a) => {
          const info = levelInfo(gesamt[a] ?? 0);
          return (
            <button key={a} className="cat-tile" style={{ textAlign: 'left', width: '100%', cursor: 'pointer', font: 'inherit', color: 'inherit' }} aria-label={`${PUNKTE_NAME[a]} Level ${info.level}`} onClick={() => app.push({ name: 'kategorie', art: a })}>
              <div className="spread" style={{ gap: 6 }}>
                <span style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{PUNKTE_NAME[a]}</span>
                <b className="display" style={{ color: PUNKTE_FARBE[a], fontSize: 18 }}>L{info.level}</b>
              </div>
              <span className="bar" style={{ height: 6, marginTop: 8 }}><span style={{ width: `${(info.imLevel / info.spanne) * 100}%`, background: PUNKTE_FARBE[a] }} /></span>
              {(woche[a] ?? 0) > 0 && <span className="small" style={{ color: PUNKTE_FARBE[a], fontWeight: 600, marginTop: 4, display: 'block' }}>+{fmtPunkte(woche[a])} diese Woche</span>}
            </button>
          );
        })}
      </div>

      {streak.aktuell === 0 && streak.gebrochen && beste > 0 && (
        <p className="notice peach">Neue Serie startet – deine beste bleibt {beste} {beste === 1 ? 'Woche' : 'Wochen'}.</p>
      )}

      {next ? (
        <section className="card stack" style={{ gap: 10 }}>
          <p className="eyebrow">Nächstes Training</p>
          <div className="spread">
            <h2 className="display" style={{ fontSize: 28, textTransform: 'uppercase' }}>{next.name}</h2>
            <span style={{ color: 'var(--orange)', display: 'flex' }}><Icon name="star" size={22} filled /></span>
          </div>
          <p className="small muted">{next.items.length} {next.items.length === 1 ? 'Übung' : 'Übungen'}{next.dauerMin ? ` · ca. ${next.dauerMin} Min.` : ''}</p>
          {finger && <p className="notice warn">{finger}</p>}
          <button className="btn" onClick={() => app.push({ name: 'training', unitId: next.id })}>Los geht’s</button>
          <button className="btn ghost" onClick={() => app.setTab('einheiten')}>Anderes Training wählen</button>
        </section>
      ) : (
        <section className="card stack" style={{ gap: 10 }}>
          <p className="eyebrow">Los geht’s</p>
          <h2 className="display" style={{ fontSize: 26, textTransform: 'uppercase' }}>Wähl deine Favoriten</h2>
          <p className="small muted" style={{ lineHeight: 1.45 }}>Markier im Katalog deine Trainings mit dem Stern. Die App schlägt sie dir dann abwechselnd vor.</p>
          <button className="btn" onClick={() => app.setTab('einheiten')}>Zum Katalog <Icon name="arrow" size={20} stroke={2.5} /></button>
        </section>
      )}
      {next && favoriten < 2 && <p className="small muted" style={{ textAlign: 'center' }}>Tipp: Markier mehrere Trainings mit dem Stern, dann wechselt die App ab.</p>}

      {highlight ? (
        <button className="card spread" style={{ border: 0, textAlign: 'left', width: '100%' }} onClick={() => app.setTab('tests')}>
          <div>
            <p className="eyebrow">{highlight.def.name}</p>
            <p className="display" style={{ fontWeight: 800, fontSize: 32, lineHeight: 1.05 }}>{formatTestWert(highlight.def, highlight.verlauf[highlight.verlauf.length - 1].wert)}</p>
          </div>
          <Sparkline werte={highlight.verlauf.map((v) => v.wert)} w={120} h={40} />
        </button>
      ) : (
        <button className="link-row" style={{ border: '2px dashed var(--line)', background: 'transparent' }} onClick={() => app.setTab('tests')}>
          <span style={{ color: 'var(--orange)', display: 'flex' }}><Icon name="gauge" /></span>
          <span className="grow">Ersten Test machen – z. B. Max Hang</span>
          <span style={{ color: 'var(--soft)', display: 'flex' }}><Icon name="chevron" size={18} /></span>
        </button>
      )}
    </div>
  );
}

export function LockLogo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect x="3" y="13" width="24" height="15" rx="4" fill="var(--orange)" />
      <path d="M9 13V9a6 6 0 0 1 12 0v4" stroke="var(--orange)" strokeWidth="3.4" fill="none" />
    </svg>
  );
}
