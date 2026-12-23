import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { refresh } from '../logic/engine';
import { Icon } from '../components/Icon';
import { Segmente } from '../components/ui';
import type { Exercise, Session, Unit, WeekStatus } from '../types';
import { useApp } from '../app-context';
import { fortsetzenDraft, wiederholenDraft } from './TrainingScreen';
import { clearDraft, FREI, loadDraft, saveDraft } from './training-draft';
import { addDays, dayKey, formatMinuten, formatShort, weekStart } from '../logic/dates';
import { sessionDay } from '../logic/rules';
import { fmtPunkte, punkteVerlauf, sessionPunkte, summe, wochenPunkte } from '../logic/points';
import { PunkteBalken, PunkteChips, PunkteLegende } from '../components/Punkte';
import { bestwerte, UebungsFortschritt } from '../components/UebungsFortschritt';
import { TestsListe } from './TestsScreen';
import { ErfolgeListe } from './AchievementsScreen';
import { V } from '../variant';

const BEREICHE = [
  { id: 'trainings', name: 'Trainings' },
  { id: 'fortschritt', name: 'Fortschritt' },
  { id: 'tests', name: 'Tests' },
  { id: 'erfolge', name: 'Erfolge' }
] as const;
type Bereich = (typeof BEREICHE)[number]['id'];

/** Alles, was war: Trainings, Fortschritt pro Übung, Tests und Erfolge. */
export function HistoryScreen() {
  const [bereich, setBereich] = useState<Bereich>('trainings');
  const data = useLiveQuery(async () => {
    const [sessions, weeks, units, exercises] = await Promise.all([
      db.sessions.orderBy('datum').toArray(), db.weekStatus.toArray(), db.units.toArray(), db.exercises.toArray()
    ]);
    return { sessions, weeks, units, exercises };
  }, []);
  if (!data) return <div className="screen" />;
  return (
    <div className="screen">
      <h1>Verlauf</h1>
      <Segmente label="Bereich" optionen={BEREICHE} wert={bereich} onChange={(b) => { setBereich(b); window.scrollTo(0, 0); }} />
      {bereich === 'trainings' && <TrainingsVerlauf {...data} />}
      {bereich === 'fortschritt' && <Fortschritt sessions={data.sessions} exercises={data.exercises} />}
      {bereich === 'tests' && <TestsListe />}
      {bereich === 'erfolge' && <ErfolgeListe />}
    </div>
  );
}

const WOCHEN = 8;

function TrainingsVerlauf({ sessions, weeks, units, exercises }: { sessions: Session[]; weeks: WeekStatus[]; units: Unit[]; exercises: Exercise[] }) {
  const [offen, setOffen] = useState<Session | null>(null);
  const [alle, setAlle] = useState(false);
  const today = dayKey();
  const current = weekStart(today);
  if (sessions.length === 0) return <p className="muted">Hier erscheinen deine Trainings, Woche für Woche.</p>;
  // Nur Wochen mit Trainings, neueste zuerst
  const wochen = [...new Set(sessions.map((s) => weekStart(sessionDay(s))))].sort().reverse();
  return (
    <>
      <section className="card stack">
        <h2>Punkte pro Woche</h2>
        <PunkteBalken daten={punkteVerlauf(sessions, exercises, today, 12).map((w) => ({ label: formatShort(w.woche), punkte: w.punkte }))} />
        <PunkteLegende />
      </section>

      {(alle ? wochen : wochen.slice(0, WOCHEN)).map((w) => {
        const status = weeks.find((x) => x.wocheStart === w)?.status;
        const inWeek = sessions.filter((x) => weekStart(sessionDay(x)) === w).reverse();
        return (
          <section key={w} className="stack" style={{ gap: 8 }}>
            <div className="spread">
              <span className="row" style={{ gap: 6 }}>
                <span className="eyebrow">{w === current ? 'Diese Woche' : `${formatShort(w)} – ${formatShort(addDays(w, 6))}`}</span>
                {status === 'erreicht' && <span style={{ color: 'var(--orange)', display: 'flex' }} role="img" aria-label="Wochenziel erreicht"><Icon name="check" size={16} stroke={3} /></span>}
                {status === 'joker' && <span className="small muted">Joker</span>}
              </span>
              <span className="small muted">{fmtPunkte(summe(wochenPunkte(sessions, exercises, w)))} Punkte</span>
            </div>
            <div className="card liste">
              {inWeek.map((x) => (
                <button key={x.id} className="zeile" aria-label={`Training vom ${formatShort(sessionDay(x))} öffnen`} onClick={() => setOffen(x)}>
                  <span className="grow">
                    <span className="titel">{units.find((u) => u.id === x.unitId)?.name ?? x.unitName ?? 'Training'}</span>
                    <span className="small muted">{formatShort(sessionDay(x))} · {formatMinuten(x.dauer)}</span>
                  </span>
                  <b className="wert">+{fmtPunkte(summe(sessionPunkte(x, exercises)))}</b>
                  <Icon name="chevron" size={16} />
                </button>
              ))}
            </div>
          </section>
        );
      })}
      {!alle && wochen.length > WOCHEN && <button className="btn ghost" onClick={() => setAlle(true)}>Ältere Wochen zeigen</button>}
      {offen && <TrainingDetail s={offen} units={units} exercises={exercises} sessions={sessions} onClose={() => setOffen(null)} />}
    </>
  );
}

/** Alle schon trainierten Übungen mit Bestwert; Antippen zeigt die Kurve. */
function Fortschritt({ sessions, exercises }: { sessions: Session[]; exercises: Exercise[] }) {
  const [offen, setOffen] = useState<string | null>(null);
  const zuletzt = new Map(sessions.flatMap((s) => s.eintraege.map((e) => [e.exerciseId, s.datum] as const)));
  const trainiert = exercises.filter((e) => zuletzt.has(e.id)).sort((a, b) => zuletzt.get(b.id)!.localeCompare(zuletzt.get(a.id)!) || a.name.localeCompare(b.name, 'de'));
  if (trainiert.length === 0) return <p className="muted">Nach deinem ersten Training siehst du hier, wie du stärker wirst.</p>;
  return (
    <>
      <p className="small muted">Deine Bestwerte. Tipp eine Übung an, um die Kurve zu sehen.</p>
      <div className="card liste">
        {trainiert.map((ex) => {
          const auf = offen === ex.id;
          const best = bestwerte(ex, sessions);
          return (
            <div key={ex.id}>
              <button className="zeile" aria-expanded={auf} onClick={() => setOffen(auf ? null : ex.id)}>
                <span className="grow">
                  <span className="titel">{ex.name}</span>
                  {best.length > 1 && <span className="small muted">{best.map((b) => `${b.hantel || 'Ohne Angabe'} ${b.text}`).join(' · ')}</span>}
                </span>
                {best.length === 1 && <b className="wert">{best[0].text}</b>}
                <span className={auf ? 'pfeil auf' : 'pfeil'}><Icon name="chevron" size={16} /></span>
              </button>
              {auf && <div style={{ padding: '0 0 14px' }}><UebungsFortschritt ex={ex} sessions={sessions} /></div>}
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Gespeichertes Training ansehen, weitertrainieren oder löschen. */
function TrainingDetail({ s, units, exercises, sessions, onClose }: { s: Session; units: Unit[]; exercises: Exercise[]; sessions: Session[]; onClose: () => void }) {
  const app = useApp();
  const unit = units.find((u) => u.id === s.unitId);
  const laufend = loadDraft();
  const anderesOffen = !!laufend && laufend.sessionId !== s.id;
  const [loeschen, setLoeschen] = useState(false);
  const oeffnen = () => { onClose(); app.push({ name: 'training', unitId: unit?.id ?? FREI }); };
  const weiter = () => {
    saveDraft(laufend && laufend.sessionId === s.id ? laufend : fortsetzenDraft(s, unit, units, exercises, sessions));
    oeffnen();
  };
  const nochmal = () => {
    saveDraft(wiederholenDraft(s, unit, units, exercises, sessions));
    oeffnen();
  };
  // Heute: vermutlich zu früh beendet. Sonst: dasselbe noch einmal.
  const heute = sessionDay(s) === dayKey();
  return (
    <div className="celebrate-backdrop" onClick={onClose}>
      <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={(e) => e.stopPropagation()} style={{ animation: 'none', textAlign: 'left', alignItems: 'stretch', maxHeight: '85dvh', overflowY: 'auto' }}>
        <div>
          <h2 id="detail-title">{unit?.name ?? s.unitName ?? 'Training'}</h2>
          <p className="muted small">{formatShort(sessionDay(s))} · {formatMinuten(s.dauer)}</p>
        </div>
        <PunkteChips punkte={sessionPunkte(s, exercises)} />
        <div className="stack small" style={{ gap: 6 }}>
          {s.eintraege.map((e, i) => {
            const ex = exercises.find((x) => x.id === e.exerciseId);
            const n = e.saetze.length;
            return (
              <div key={i} className="spread">
                <span>{ex?.name ?? 'Übung'}</span>
                <span className="muted">{e.minuten !== undefined ? `${e.minuten} min${n ? ` · ${n} ${V.routen.mehrzahl}` : ''}` : `${n} ${ex?.messart === 'routen' ? V.routen.mehrzahl : n === 1 ? 'Satz' : 'Sätze'}`}</span>
              </div>
            );
          })}
        </div>
        {anderesOffen && <p className="notice warn small">Du hast noch ein anderes Training offen. Das wird dabei verworfen.</p>}
        <button className="btn" onClick={heute ? weiter : nochmal}>{heute ? 'Weitertrainieren' : 'Nochmal machen'}</button>
        <button className="btn secondary" onClick={heute ? nochmal : weiter}>{heute ? 'Nochmal machen' : 'Weitertrainieren'}</button>
        {loeschen ? (
          <div className="stack" style={{ gap: 8 }}>
            <p className="notice warn small">Dieses Training mit allen Sätzen und Punkten löschen?</p>
            <div className="grid2">
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setLoeschen(false)}>Behalten</button>
              <button className="btn small dark" style={{ width: '100%' }} onClick={async () => {
                await db.sessions.delete(s.id);
                if (laufend?.sessionId === s.id) clearDraft();
                await refresh();
                onClose();
                app.toast('Training gelöscht.');
              }}>Löschen</button>
            </div>
          </div>
        ) : (
          <div className="grid2">
            <button className="btn ghost" onClick={() => setLoeschen(true)}>Löschen</button>
            <button className="btn ghost" onClick={onClose}>Schließen</button>
          </div>
        )}
      </div>
    </div>
  );
}
