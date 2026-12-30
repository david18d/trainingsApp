import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { refresh, verschiebeTraining } from '../logic/engine';
import { Icon } from '../components/Icon';
import { Segmente } from '../components/ui';
import type { Exercise, Session, Unit, WeekStatus } from '../types';
import { useApp } from '../app-context';
import { fortsetzenDraft, wiederholenDraft } from './TrainingScreen';
import { clearDraft, FREI, loadDraft, saveDraft } from './training-draft';
import { addDays, dayKey, formatMinuten, formatShort, weekStart } from '../logic/dates';
import { sessionDay } from '../logic/rules';
import { fmtPunkte, sessionPunkte, summe, wochenPunkte } from '../logic/points';
import { PunkteDiagramm, PunkteChips } from '../components/Punkte';
import { bestwerte, MassWahl, UebungsFortschritt, UebungStern, useMass } from '../components/UebungsFortschritt';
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
    const [sessions, weeks, units, exercises, settings] = await Promise.all([
      db.sessions.orderBy('datum').toArray(), db.weekStatus.toArray(), db.units.toArray(), db.exercises.toArray(), db.settings.get('main')
    ]);
    return { sessions, weeks, units, exercises, koerpergewicht: settings?.koerpergewicht };
  }, []);
  if (!data) return <div className="screen" />;
  return (
    <div className="screen">
      <h1>Verlauf</h1>
      <Segmente label="Bereich" optionen={BEREICHE} wert={bereich} onChange={(b) => { setBereich(b); window.scrollTo(0, 0); }} />
      {bereich === 'trainings' && <TrainingsVerlauf {...data} />}
      {bereich === 'fortschritt' && <Fortschritt sessions={data.sessions} exercises={data.exercises} koerpergewicht={data.koerpergewicht} />}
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
        <PunkteDiagramm sessions={sessions} exercises={exercises} />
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
      {offen && <TrainingDetail s={offen} units={units} exercises={exercises} sessions={sessions} onVerschoben={setOffen} onClose={() => setOffen(null)} />}
    </>
  );
}

/** Übungen mit Bestwert, Favoriten oder alle trainierten; Antippen zeigt die Kurve. */
function Fortschritt({ sessions, exercises, koerpergewicht }: { sessions: Session[]; exercises: Exercise[]; koerpergewicht?: number }) {
  const [offen, setOffen] = useState<string | null>(null);
  const [mass, setMass] = useMass();
  const [filter, setFilter] = useState<'fav' | 'alle'>(() => (exercises.some((e) => e.favorit) ? 'fav' : 'alle'));
  const zuletzt = new Map(sessions.flatMap((s) => s.eintraege.map((e) => [e.exerciseId, s.datum] as const)));
  if (zuletzt.size === 0) return <p className="muted">Nach deinem ersten Training siehst du hier, wie du stärker wirst.</p>;
  // Zuletzt trainierte zuerst; Favoriten stehen auch ohne Training schon da
  const datum = (e: Exercise) => zuletzt.get(e.id) ?? '';
  const liste = exercises.filter((e) => (filter === 'fav' ? e.favorit && !e.geloescht : zuletzt.has(e.id)))
    .sort((a, b) => datum(b).localeCompare(datum(a)) || a.name.localeCompare(b.name, 'de'));
  return (
    <>
      <div className="row" style={{ gap: 6 }}>
        <button className="chip klein" aria-pressed={filter === 'fav'} onClick={() => setFilter('fav')}>Favoriten</button>
        <button className="chip klein" aria-pressed={filter === 'alle'} onClick={() => setFilter('alle')}>Alle</button>
      </div>
      <MassWahl wert={mass} onChange={setMass} />
      <p className="small muted">{mass === 'gewicht' ? 'Dein bester Satz.' : 'Dein stärkstes Training, alle Sätze zusammen.'} Tipp eine Übung an, um die Kurve zu sehen.</p>
      {liste.length === 0 && <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Noch keine Favoriten. Tipp unter „Alle“ auf den Stern bei Übungen, die dir wichtig sind.</p>}
      {liste.length > 0 && (
        <div className="card liste">
          {liste.map((ex) => {
            const auf = offen === ex.id;
            const best = bestwerte(ex, sessions, mass, koerpergewicht);
            return (
              <div key={ex.id}>
                <div className="zeile">
                  <button className="grow blank row" style={{ gap: 8 }} aria-expanded={auf} onClick={() => setOffen(auf ? null : ex.id)}>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="titel">{ex.name}</span>
                      {best.length > 1 && <span className="small muted">{best.map((b) => `${b.hantel || 'Ohne Angabe'} ${b.text}`).join(' · ')}</span>}
                      {!zuletzt.has(ex.id) && <span className="small muted">Noch nicht trainiert</span>}
                    </span>
                    {best.length === 1 && <b className="wert">{best[0].text}</b>}
                    <span className={auf ? 'pfeil auf' : 'pfeil'}><Icon name="chevron" size={16} /></span>
                  </button>
                  <UebungStern ex={ex} />
                </div>
                {auf && <div style={{ padding: '0 0 14px' }}><UebungsFortschritt ex={ex} sessions={sessions} mass={mass} koerpergewicht={koerpergewicht} /></div>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/** Gespeichertes Training ansehen, weitertrainieren oder löschen. */
function TrainingDetail({ s, units, exercises, sessions, onVerschoben, onClose }: { s: Session; units: Unit[]; exercises: Exercise[]; sessions: Session[]; onVerschoben: (s: Session) => void; onClose: () => void }) {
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
  const verschieben = async (tag: string) => {
    // Beim Tippen am Computer kommen auch halbfertige Jahreszahlen an
    if (tag < '2000' || tag > dayKey() || tag === sessionDay(s)) return;
    const neu = await verschiebeTraining(s, tag);
    if (laufend?.sessionId === s.id) saveDraft({ ...laufend, datum: neu.datum });
    onVerschoben(neu);
    app.toast(`Training steht jetzt am ${formatShort(tag)}`);
  };
  // Heute: vermutlich zu früh beendet. Sonst: dasselbe noch einmal.
  const heute = sessionDay(s) === dayKey();
  return (
    <div className="celebrate-backdrop" onClick={onClose}>
      <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={(e) => e.stopPropagation()} style={{ animation: 'none', textAlign: 'left', alignItems: 'stretch', maxHeight: '85dvh', overflowY: 'auto' }}>
        <div>
          <h2 id="detail-title">{unit?.name ?? s.unitName ?? 'Training'}</h2>
          <div className="row small muted" style={{ gap: 6 }}>
            <label className="datum-wahl">
              <Icon name="edit" size={15} />{formatShort(sessionDay(s))}
              <input type="date" aria-label="Datum ändern" value={sessionDay(s)} max={dayKey()} onChange={(e) => void verschieben(e.target.value)}
                onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* öffnet sich dann von selbst */ } }} />
            </label>
            <span>· {formatMinuten(s.dauer)}</span>
          </div>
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
