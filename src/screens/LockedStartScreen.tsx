import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { PunkteBalken, PunkteChips } from '../components/Punkte';
import { dayKey, daysBetween, formatMinuten, formatShort, weekStart } from '../logic/dates';
import { computeStreak, nextUnit, sessionDay, sessionsInWeek } from '../logic/rules';
import { shareBackup } from '../logic/backup';
import { fingerWarnung } from '../logic/plan';
import { formatTestWert, testVerlauf } from '../logic/tests';
import { fmtPunkte, gesamtPunkte, levelInfo, planPunkte, PUNKTE_ARTEN, PUNKTE_FARBE, PUNKTE_NAME, punkteVerlauf, sessionPunkte, summe, wochenPunkte } from '../logic/points';
import { V } from '../variant';
import { clearDraft, freiesTraining, FREI, offenerDraft } from './training-draft';
import { Sparkline } from './TestsScreen';

/** Start: immer zuerst das nächste (oder offene) Training. Wie viel danach kommt, legt die Ansicht fest. */
export function LockedStartScreen() {
  const app = useApp();
  const today = dayKey();
  const [verwerfen, setVerwerfen] = useState(false);
  const data = useLiveQuery(async () => {
    const [settings, stats, sessions, units, weeks, exercises, tests] = await Promise.all([
      db.settings.get('main'), db.stats.get('main'), db.sessions.toArray(), db.units.toArray(), db.weekStatus.toArray(), db.exercises.toArray(), db.tests.toArray()
    ]);
    return { settings: withDefaults(settings), stats, sessions, units, weeks, exercises, tests };
  }, [today]);
  if (!data) return <div className="screen" />;
  const { settings, stats, sessions, units, weeks, exercises, tests } = data;
  const ansicht = settings.startAnsicht ?? 'kompakt';

  const thisWeek = sessionsInWeek(sessions, weekStart(today));
  const streak = computeStreak(weeks, thisWeek >= settings.wochenziel);
  const beste = Math.max(stats?.besteSerie ?? 0, streak.beste);
  const gesamt = gesamtPunkte(sessions, exercises);
  const woche = wochenPunkte(sessions, exercises, weekStart(today));
  const level = levelInfo(summe(gesamt) / 3).level;
  const next = nextUnit(units, sessions);
  const finger = next?.fingerEinheit ? fingerWarnung(units, sessions).text : null;
  const draft = offenerDraft();
  const offen = draft ? (draft.unitId === FREI ? freiesTraining() : units.find((u) => u.id === draft.unitId)) : undefined;
  const backupDue = settings.letztesBackup
    ? daysBetween(dayKey(new Date(settings.letztesBackup)), today) >= settings.backupErinnerungTage
    : sessions.length > 0 && daysBetween(settings.startDatum, today) >= settings.backupErinnerungTage;

  const andereFavoriten = units.filter((u) => u.inRotation && u.id !== next?.id && u.id !== offen?.id);
  const letztes = [...sessions].sort((a, b) => b.datum.localeCompare(a.datum))[0];
  const test = V.tests
    .map((def) => ({ def, verlauf: testVerlauf(def, tests) }))
    .filter((t) => t.verlauf.length > 0)
    .sort((a, b) => b.verlauf[b.verlauf.length - 1].e.datum.localeCompare(a.verlauf[a.verlauf.length - 1].e.datum))[0];

  const kopf = (
    <div className="spread">
      <div className="row" style={{ gap: 10 }}>
        <LockLogo />
        <span className="wordmark">LOCKED</span>
      </div>
      <span className="lv-pill" aria-label={`Gesamtlevel ${level}`}>LV {level}</span>
    </div>
  );
  const auswahl = (
    <div className="grid2">
      <button className="btn small secondary" style={{ width: '100%', padding: 0 }} onClick={() => app.push({ name: 'training', unitId: FREI })}>Freies Training</button>
      <button className="btn small secondary" style={{ width: '100%', padding: 0 }} onClick={() => app.setTab('einheiten')}>Alle Trainings</button>
    </div>
  );
  const offenKarte = offen && (
        <section className="card stack" aria-label="Offenes Training">
          <p className="eyebrow" style={{ color: 'var(--orange)' }}>Noch offen</p>
          <h2 className="gross">{offen.name}</h2>
          <button className="btn" onClick={() => app.push({ name: 'training', unitId: offen.id })}>Weitermachen</button>
          {verwerfen ? (
            <div className="grid2">
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setVerwerfen(false)}>Behalten</button>
              <button className="btn small dark" style={{ width: '100%' }} onClick={() => { clearDraft(); setVerwerfen(false); app.toast('Offenes Training verworfen.'); }}>Ja, verwerfen</button>
            </div>
          ) : (
            <button className="btn ghost" style={{ marginBottom: -10 }} onClick={() => setVerwerfen(true)}>Verwerfen</button>
          )}
        </section>
  );
  const wahlKarte = (
        <section className="card stack">
          <h2 className="gross">Wähl deine Favoriten</h2>
          <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Markier Trainings mit dem Stern. Die App schlägt sie dir dann abwechselnd vor.</p>
          {auswahl}
        </section>
  );
  const backupHinweis = backupDue && (
        <div className="spread">
          <p className="small muted">Zeit, deine Daten zu sichern.</p>
          <button className="btn small ghost" onClick={() => shareBackup().then((ok) => ok && app.toast('Gesichert.')).catch(() => app.toast('Das hat nicht geklappt.'))}>Sichern</button>
        </div>
  );

  if (ansicht === 'fokus') {
    const punkte = next && planPunkte(next.items, exercises);
    return (
      <div className="screen">
        {kopf}
        <div className="fokus">
          {offenKarte || (next ? (
            <section className="stack" aria-label="Nächstes Training" style={{ gap: 14 }}>
              <p className="eyebrow">Nächstes Training{next.dauerMin ? ` · ${next.dauerMin} min` : ''}</p>
              <h2 className="riesig">{next.name}</h2>
              {punkte && <PunkteChips punkte={punkte} />}
              {finger && <p className="small muted" style={{ lineHeight: 1.45 }}>{finger}</p>}
              <button className="btn" style={{ minHeight: 64, marginTop: 6 }} onClick={() => app.push({ name: 'training', unitId: next.id })}>Los geht’s</button>
              {auswahl}
            </section>
          ) : wahlKarte)}
        </div>
        {andereFavoriten.length > 0 && (
          <section className="stack" style={{ gap: 8 }}>
            <span className="eyebrow">Oder lieber</span>
            <div className="card liste">
              {andereFavoriten.slice(0, 4).map((u) => (
                <button key={u.id} className="zeile" onClick={() => app.push({ name: 'training', unitId: u.id })}>
                  <span className="grow titel">{u.name}</span>{u.dauerMin && <span className="small muted">{u.dauerMin} min</span>}<Icon name="chevron" size={16} />
                </button>
              ))}
            </div>
          </section>
        )}
        <p className="small muted" style={{ textAlign: 'center' }}>Diese Woche {thisWeek} von {settings.wochenziel} Trainings · {fmtPunkte(summe(woche))} Punkte</p>
        {backupHinweis}
      </div>
    );
  }

  return (
    <div className="screen">
      {kopf}

      {offenKarte || (next ? (
        <section className="card stack" aria-label="Nächstes Training">
          <p className="eyebrow">Nächstes Training{next.dauerMin ? ` · ${next.dauerMin} min` : ''}</p>
          <h2 className="gross">{next.name}</h2>
          {finger && <p className="small muted" style={{ lineHeight: 1.45 }}>{finger}</p>}
          <button className="btn" onClick={() => app.push({ name: 'training', unitId: next.id })}>Los geht’s</button>
          {auswahl}
        </section>
      ) : wahlKarte)}

      <section className="card stack" aria-label="Diese Woche" style={{ gap: 12 }}>
        <div className="kennzahlen">
          <div><b>{fmtPunkte(summe(woche))}</b><span>Punkte<br />diese Woche</span></div>
          <div><b>{thisWeek}<small>/{settings.wochenziel}</small></b><span>Trainings<br />diese Woche</span></div>
          <div><b>{streak.aktuell}</b><span>{streak.aktuell === 1 ? 'Woche' : 'Wochen'}<br />{beste > streak.aktuell ? `Serie · beste ${beste}` : 'Serie'}</span></div>
        </div>
        {summe(woche) > 0 && <PunkteChips punkte={woche} />}
      </section>

      {ansicht === 'ausfuehrlich' && sessions.length > 0 && (
        <section className="card stack">
          <h2>Letzte 8 Wochen</h2>
          <PunkteBalken daten={punkteVerlauf(sessions, exercises, today, 8).map((w) => ({ label: formatShort(w.woche), punkte: w.punkte }))} />
        </section>
      )}

      <div className={ansicht === 'ausfuehrlich' ? 'grid2' : 'grid3'} style={{ gap: 8 }}>
        {PUNKTE_ARTEN.map((a) => {
          const info = levelInfo(gesamt[a] ?? 0);
          return (
            <button key={a} className="cat-tile" aria-label={`${PUNKTE_NAME[a]} Level ${info.level}`} onClick={() => app.push({ name: 'kategorie', art: a })}>
              {ansicht === 'ausfuehrlich' ? (
                <span className="spread" style={{ gap: 6 }}>
                  <span className="kuerzen" style={{ fontWeight: 600, fontSize: 14 }}>{PUNKTE_NAME[a]}</span>
                  <b className="display" style={{ color: PUNKTE_FARBE[a], fontSize: 18 }}>L{info.level}</b>
                </span>
              ) : (
                <>
                  <b className="display" style={{ display: 'block', color: PUNKTE_FARBE[a], fontSize: 22, lineHeight: 1 }}>L{info.level}</b>
                  <span className="kuerzen" style={{ display: 'block', fontWeight: 600, fontSize: 12, marginTop: 4 }}>{PUNKTE_NAME[a]}</span>
                </>
              )}
              <span className="bar" style={{ height: 6, marginTop: 8 }}><span style={{ width: `${(info.imLevel / info.spanne) * 100}%`, background: PUNKTE_FARBE[a] }} /></span>
              {ansicht === 'ausfuehrlich' && <span className="small muted" style={{ display: 'block', marginTop: 8 }}>noch {fmtPunkte(info.bisNaechstes)}{(woche[a] ?? 0) > 0 && <span style={{ color: PUNKTE_FARBE[a], fontWeight: 600 }}> · +{fmtPunkte(woche[a])}</span>}</span>}
            </button>
          );
        })}
      </div>

      {ansicht === 'ausfuehrlich' && (letztes || test) && (
        <div className="card liste">
          {letztes && (
            <button className="zeile" onClick={() => app.setTab('verlauf')}>
              <span className="grow">
                <span className="small muted">Letztes Training · {formatShort(sessionDay(letztes))} · {formatMinuten(letztes.dauer)}</span>
                <span className="titel">{units.find((u) => u.id === letztes.unitId)?.name ?? letztes.unitName ?? 'Training'}</span>
              </span>
              <b className="wert">+{fmtPunkte(summe(sessionPunkte(letztes, exercises)))}</b><Icon name="chevron" size={16} />
            </button>
          )}
          {test && (
            <button className="zeile" onClick={() => app.push({ name: 'test', testId: test.def.id })}>
              <span className="grow">
                <span className="small muted">Letzter Test · {test.def.name}</span>
                <span className="titel">{formatTestWert(test.def, test.verlauf[test.verlauf.length - 1].wert)}</span>
              </span>
              <Sparkline werte={test.verlauf.map((v) => v.wert)} w={64} h={28} /><Icon name="chevron" size={16} />
            </button>
          )}
        </div>
      )}

      {backupHinweis}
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
