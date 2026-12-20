import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db } from '../db';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ui';
import { PunkteBalken } from '../components/Punkte';
import { dayKey, formatShort, weekStart } from '../logic/dates';
import { berechnePunkte, fmtPunkte, gesamtPunkte, levelInfo, punkteVerlauf, PUNKTE_FARBE, PUNKTE_HELL, PUNKTE_ICON, PUNKTE_NAME, summe, wochenPunkte } from '../logic/points';
import { formatTestWert, testVerlauf } from '../logic/tests';
import { zielText } from '../logic/plan';
import { GRUPPEN } from '../variants/locked/units';
import { V } from '../variant';
import type { Exercise, Unit } from '../types';
import { Sparkline } from './TestsScreen';

const GRUPPEN_NAME: Record<string, string> = Object.fromEntries(GRUPPEN.map((g) => [g.id, g.name]));

/** Punkte, die ein Training höchstens bringt (alle Sätze erledigt). */
function unitPunkte(u: Unit, exercises: Exercise[]) {
  return berechnePunkte(u.items.map((i) => ({ exerciseId: i.exerciseId, schmerzVeraenderung: 'gleich' as const, saetze: Array.from({ length: i.saetze }, () => ({})) })), exercises);
}

/** LOCKED: eine Kategorie im Detail – Level, Verlauf, passende Tests und Trainings. */
export function KategorieScreen({ art }: { art: string }) {
  const app = useApp();
  const today = dayKey();
  const [alle, setAlle] = useState(false);
  const [offenesTraining, setOffenesTraining] = useState<string | null>(null);
  const [offeneUebung, setOffeneUebung] = useState<number | null>(null);
  const data = useLiveQuery(async () => {
    const [sessions, exercises, units, tests] = await Promise.all([db.sessions.toArray(), db.exercises.toArray(), db.units.toArray(), db.tests.toArray()]);
    return { sessions, exercises, units, tests };
  }, []);
  if (!data) return <div className="screen" />;
  const { sessions, exercises, units, tests } = data;
  const farbe = PUNKTE_FARBE[art];
  const gesamt = gesamtPunkte(sessions, exercises)[art] ?? 0;
  const woche = wochenPunkte(sessions, exercises, weekStart(today))[art] ?? 0;
  const info = levelInfo(gesamt);
  const verlauf = punkteVerlauf(sessions, exercises, today, 12).map((w) => ({ label: formatShort(w.woche), punkte: { [art]: w.punkte[art] ?? 0 } }));

  const passendeTests = V.tests.filter((t) => t.kategorie === art).map((def) => ({ def, verlauf: testVerlauf(def, tests) }));

  // Trainings mit Anteil an dieser Kategorie: Favoriten zuerst, dann nach Anteil
  const trainings = units
    .filter((u) => u.items.length > 0)
    .map((u) => {
      const p = unitPunkte(u, exercises);
      return { u, p: p[art] ?? 0, anteil: (p[art] ?? 0) / Math.max(1, summe(p)) };
    })
    .filter((t) => t.p > 0)
    .sort((a, b) => Number(b.u.inRotation) - Number(a.u.inRotation) || b.anteil - a.anteil || b.p - a.p);
  const sichtbar = alle ? trainings : trainings.slice(0, 6);

  return (
    <div className="screen">
      <ScreenHeader title={PUNKTE_NAME[art]} onBack={app.pop} />

      <section className="card stack" style={{ gap: 10 }}>
        <div className="spread">
          <span className="row" style={{ gap: 10 }}>
            <span className="week-dot" style={{ background: PUNKTE_HELL[art], color: farbe }}><Icon name={PUNKTE_ICON[art]} size={20} stroke={2.4} /></span>
            <span className="display" style={{ fontWeight: 800, fontSize: 28, color: farbe }}>Level {info.level}</span>
          </span>
          {woche > 0 && <span className="small" style={{ color: farbe, fontWeight: 700 }}>+{fmtPunkte(woche)} diese Woche</span>}
        </div>
        <p className="display" style={{ fontWeight: 800, fontSize: 48, lineHeight: 1 }}>
          {fmtPunkte(gesamt)}<span className="muted" style={{ fontSize: 20, fontWeight: 700 }}> Pkt insgesamt</span>
        </p>
        <span className="bar" style={{ height: 8 }}><span style={{ width: `${(info.imLevel / info.spanne) * 100}%`, background: farbe }} /></span>
        <p className="small muted">Noch {fmtPunkte(info.bisNaechstes)} bis Level {info.level + 1}</p>
      </section>

      <section className="card stack">
        <h2>Punkte pro Woche</h2>
        <PunkteBalken daten={verlauf} />
      </section>

      {passendeTests.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <h2>Tests</h2>
          {passendeTests.map(({ def, verlauf: v }) => (
            <button key={def.id} className="link-row" onClick={() => app.push({ name: 'test', testId: def.id })}>
              <span className="grow" style={{ minWidth: 0 }}>
                <span className="eyebrow" style={{ display: 'block' }}>{def.name}</span>
                {v.length
                  ? <span className="display" style={{ fontWeight: 800, fontSize: 22 }}>{formatTestWert(def, v[v.length - 1].wert)}</span>
                  : <span className="muted" style={{ fontSize: 15 }}>Noch nicht getestet</span>}
              </span>
              {v.length > 1 && <Sparkline werte={v.map((x) => x.wert)} farbe={farbe} />}
              <span style={{ color: 'var(--soft)', display: 'flex' }}><Icon name="chevron" size={18} /></span>
            </button>
          ))}
        </section>
      )}

      <section className="stack" style={{ gap: 8 }}>
        <h2>Passende Trainings</h2>
        {trainings.length === 0 && <p className="muted">Noch kein Training mit {PUNKTE_NAME[art]}-Punkten.</p>}
        {sichtbar.map(({ u, p }) => {
          const auf = offenesTraining === u.id;
          return (
          <div key={u.id} className="card tight stack" style={{ gap: 10 }}>
          <div className="spread" style={{ gap: 10 }}>
            <div style={{ minWidth: 0, flex: 1, cursor: 'pointer' }} role="button" tabIndex={0} aria-expanded={auf} aria-label={`Übungen von ${u.name}`}
              onClick={() => { setOffenesTraining(auf ? null : u.id); setOffeneUebung(null); }}>
              <span className="eyebrow">{GRUPPEN_NAME[u.gruppe ?? ''] ?? 'Eigenes'}{u.dauerMin ? ` · ${u.dauerMin} min` : ''}</span>
              <p className="row" style={{ gap: 6, fontWeight: 700, marginTop: 2 }}>
                {u.inRotation && <span style={{ color: 'var(--orange)', display: 'flex' }} aria-label="Favorit"><Icon name="star" size={16} filled /></span>}
                {u.name}
              </p>
              <span className="punkte-chip" style={{ background: PUNKTE_HELL[art], color: farbe, padding: '2px 8px', fontSize: 12, marginTop: 6, display: 'inline-flex' }}>
                <Icon name={PUNKTE_ICON[art]} size={13} stroke={2.4} />bis zu +{fmtPunkte(p)}
              </span>
              <span className="small muted" style={{ marginLeft: 8 }}>{u.items.length} {u.items.length === 1 ? 'Übung' : 'Übungen'} {auf ? '▴' : '▾'}</span>
            </div>
            <button className="btn small" onClick={() => app.push({ name: 'training', unitId: u.id })}>Starten</button>
          </div>
          {auf && (
            <div className="stack" style={{ gap: 10, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
              {u.items.map((it, i) => {
                const ex = exercises.find((e) => e.id === it.exerciseId);
                if (!ex) return null;
                const offen = offeneUebung === i;
                return (
                  <div key={i} className="stack" style={{ gap: 2, cursor: 'pointer' }} role="button" tabIndex={0} aria-expanded={offen}
                    onClick={() => setOffeneUebung(offen ? null : i)}>
                    <span className="spread" style={{ gap: 8 }}>
                      <span style={{ fontWeight: 600 }}>{ex.name}</span>
                      <span style={{ color: 'var(--soft)', display: 'flex', transform: offen ? 'rotate(-90deg)' : 'rotate(90deg)', transition: 'transform .15s' }}><Icon name="chevron" size={14} /></span>
                    </span>
                    <span className="small muted">{zielText(it, ex)} · {V.kategorieName(ex.kategorie)}</span>
                    {offen && <p style={{ fontSize: 14, lineHeight: 1.5, marginTop: 4 }}>{ex.beschreibung}</p>}
                  </div>
                );
              })}
            </div>
          )}
          </div>
          );
        })}
        {trainings.length > sichtbar.length && (
          <button className="btn ghost" onClick={() => setAlle(true)}>Alle {trainings.length} zeigen</button>
        )}
      </section>
    </div>
  );
}
