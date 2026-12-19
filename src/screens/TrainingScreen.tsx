import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId } from '../db';
import { Icon } from '../components/Icon';
import { NumField, PainSlider, Ring } from '../components/ui';
import { exerciseParams, getSetValue, setParams, withSetValue } from '../logic/params';
import { KATEGORIE_NAME, type Exercise, type ParamDef, type ParamWert, type Session, type SessionEintrag, type Unit, type UnitItem } from '../types';
import { formatDuration } from '../logic/dates';
import { saveSession, type SaveResult } from '../logic/engine';
import { clearDraft, loadDraft, saveDraft, type Draft, type DraftSet } from './training-draft';

function lastEntry(exerciseId: string, sessions: Session[]): SessionEintrag | undefined {
  return [...sessions]
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .map((s) => s.eintraege.find((e) => e.exerciseId === exerciseId))
    .find((e) => e && e.saetze.length > 0);
}

/** Sätze vorausfüllen: letzter Wert, sonst Ziel der Einheit. */
function initialSets(item: UnitItem, ex: Exercise, last: SessionEintrag | undefined): DraftSet[] {
  const ziel: Record<string, number | undefined> = {
    wdh: item.zielWdh ?? (ex.messart !== 'zeit' ? 10 : undefined),
    sekunden: item.zielSekunden ?? (ex.messart === 'zeit' ? 20 : undefined),
    gewicht: item.zielGewicht ?? (ex.messart === 'gewicht_wdh' ? 5 : undefined)
  };
  return Array.from({ length: item.saetze }, (_, i) => {
    const prev = last ? last.saetze[Math.min(i, last.saetze.length - 1)] : undefined;
    let set: DraftSet = { done: false };
    for (const p of setParams(ex)) {
      const v = (prev && getSetValue(prev, p.id)) ?? ziel[p.id];
      if (v !== undefined) set = withSetValue(set, p.id, v);
    }
    return set;
  });
}

export function TrainingScreen({ unitId }: { unitId: string }) {
  const data = useLiveQuery(async () => {
    const [unit, exercises, sessions] = await Promise.all([db.units.get(unitId), db.exercises.toArray(), db.sessions.toArray()]);
    return { unit, exercises, sessions };
  }, [unitId]);
  if (!data) return <div className="screen" />;
  if (!data.unit) return <Missing />;
  return <Trainer unit={data.unit} exercises={data.exercises} sessions={data.sessions} />;
}

function Missing() {
  const app = useApp();
  useEffect(() => clearDraft(), []);
  return (
    <div className="screen">
      <p>Diese Einheit gibt es nicht mehr.</p>
      <button className="btn" onClick={app.pop}>Zurück</button>
    </div>
  );
}

function Trainer({ unit, exercises, sessions }: { unit: Unit; exercises: Exercise[]; sessions: Session[] }) {
  const app = useApp();
  const exById = (id: string) => exercises.find((e) => e.id === id);
  const isActive = (i: number) => {
    const ex = exById(unit.items[i].exerciseId);
    return !!ex && !ex.pausiert;
  };
  const activeIdx = unit.items.map((_, i) => i).filter(isActive);

  const [draft, setDraft] = useState<Draft>(() => {
    const d = loadDraft();
    if (d && d.unitId === unit.id) return d;
    const entries: Draft['entries'] = {};
    unit.items.forEach((item, i) => {
      const ex = exById(item.exerciseId);
      if (!ex) return;
      const last = lastEntry(item.exerciseId, sessions);
      entries[i] = { sets: initialSets(item, ex, last), werte: { ...(last?.werte ?? {}) } };
    });
    return { unitId: unit.id, startedAt: Date.now(), current: activeIdx[0] ?? 0, phase: activeIdx.length ? 'sets' : 'summary', entries };
  });
  const [confirmExit, setConfirmExit] = useState(false);
  const [result, setResult] = useState<SaveResult | 'empty' | null>(null);
  const [showPainScale, setShowPainScale] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    if (!result) saveDraft(draft);
  }, [draft, result]);

  // Bildschirm während des Trainings anlassen
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    return () => {
      lock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    app.setBackHandler(() => {
      setConfirmExit((open) => !open);
      return true;
    });
    return () => app.setBackHandler(null);
  }, [app]);

  const update = (fn: (d: Draft) => Draft) => setDraft((d) => fn(structuredClone(d)));
  const item = unit.items[draft.current];
  const ex = item ? exById(item.exerciseId) : undefined;
  const entry = draft.entries[draft.current];
  const pos = activeIdx.indexOf(draft.current);

  const goNext = () => {
    setShowPainScale(false);
    update((d) => {
      const nextIdx = activeIdx[activeIdx.indexOf(d.current) + 1];
      if (nextIdx === undefined) d.phase = 'summary';
      else {
        d.current = nextIdx;
        d.phase = 'sets';
      }
      return d;
    });
    window.scrollTo(0, 0);
  };

  const finish = async () => {
    if (saving.current) return;
    saving.current = true;
    const eintraege: Session['eintraege'] = [];
    for (const i of activeIdx) {
      const e = draft.entries[i];
      const done = e?.sets.filter((s) => s.done) ?? [];
      if (!e || e.skipped || done.length === 0) continue;
      eintraege.push({
        exerciseId: unit.items[i].exerciseId,
        saetze: done.map(({ wdh, sekunden, gewicht, werte }) => ({ wdh, sekunden, gewicht, ...(werte && Object.keys(werte).length ? { werte } : {}) })),
        schmerzVeraenderung: e.feedback ?? 'gleich',
        schmerzWert: e.schmerzWert,
        ...(e.werte && Object.keys(e.werte).length ? { werte: e.werte } : {})
      });
    }
    clearDraft();
    if (eintraege.length === 0) {
      setResult('empty');
      return;
    }
    const session: Session = {
      id: newId(),
      datum: new Date().toISOString(),
      unitId: unit.id,
      eintraege,
      dauer: Math.round((Date.now() - draft.startedAt) / 1000)
    };
    const res = await saveSession(session);
    setResult(res);
    app.celebrate(res.celebrations);
  };

  useEffect(() => {
    if (draft.phase === 'summary' && !result) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.phase]);

  if (draft.phase === 'summary') {
    return <Summary unit={unit} result={result} draft={draft} />;
  }

  if (!item || !ex || !entry) return <div className="screen" />;

  const doneCount = entry.sets.filter((s) => s.done).length;
  const currentSet = entry.sets.findIndex((s) => !s.done);

  return (
    <div className="screen">
      <div className="row">
        <button className="icon-btn" aria-label="Training beenden" onClick={() => setConfirmExit(true)}>
          <Icon name="close" size={20} stroke={2.5} />
        </button>
        <div className="stack" style={{ gap: 6, flex: 1 }}>
          <span className="small muted" style={{ fontWeight: 600 }}>Übung {pos + 1} von {activeIdx.length} · {unit.name}</span>
          <div className="segments" style={{ gridTemplateColumns: `repeat(${activeIdx.length}, minmax(0, 1fr))` }}>
            {activeIdx.map((i, k) => (
              <span key={i} style={{ background: k < pos ? 'var(--orange)' : k === pos ? '#F5A46E' : undefined }} />
            ))}
          </div>
        </div>
      </div>

      <div>
        <span className="tag">{KATEGORIE_NAME[ex.kategorie]}</span>
        <h1 style={{ marginTop: 8, fontSize: 32 }}>{ex.name}</h1>
        <details style={{ marginTop: 6 }}>
          <summary className="muted" style={{ fontSize: 15, cursor: 'pointer', minHeight: 32 }}>So geht’s</summary>
          <p style={{ fontSize: 15, lineHeight: 1.5, marginTop: 6 }}>{ex.beschreibung}</p>
        </details>
      </div>

      {draft.phase === 'sets' && (
        <>
          {exerciseParams(ex).length > 0 && (
            <section className="card stack" style={{ gap: 10, padding: '14px 16px' }}>
              {exerciseParams(ex).map((p) => (
                <ParamInput key={p.id} p={p} value={entry.werte?.[p.id]} onChange={(v) => update((d) => {
                  const werte = { ...(d.entries[d.current].werte ?? {}) };
                  if (v === undefined || v === '') delete werte[p.id];
                  else werte[p.id] = v;
                  d.entries[d.current].werte = werte;
                  return d;
                })} />
              ))}
            </section>
          )}

          {ex.messart === 'zeit' && currentSet >= 0 && (
            <HoldTimer
              key={`${draft.current}-${currentSet}`}
              target={item.zielSekunden ?? entry.sets[currentSet].sekunden ?? 20}
              onStop={(sec) => update((d) => {
                d.entries[d.current].sets[currentSet] = { ...d.entries[d.current].sets[currentSet], sekunden: sec, done: true };
                return d;
              })}
            />
          )}

          <div className="stack" style={{ gap: 8 }}>
            {entry.sets.map((s, si) => (
              <SetRow
                key={si}
                n={si + 1}
                set={s}
                ex={ex}
                current={si === currentSet}
                onChange={(next) => update((d) => {
                  const sets = d.entries[d.current].sets;
                  // Geänderte Werte in die folgenden, noch offenen Sätze übernehmen
                  for (const p of setParams(ex)) {
                    const alt = getSetValue(sets[si], p.id);
                    const neu = getSetValue(next, p.id);
                    if (alt === neu) continue;
                    for (let k = si + 1; k < sets.length; k++) {
                      const v = getSetValue(sets[k], p.id);
                      if (!sets[k].done && (v === undefined || v === alt)) sets[k] = withSetValue(sets[k], p.id, neu);
                    }
                  }
                  sets[si] = next;
                  return d;
                })}
              />
            ))}
          </div>

          <PausedHint unit={unit} exById={exById} />

          <div className="stack" style={{ marginTop: 'auto' }}>
            <button className="btn" disabled={doneCount === 0} onClick={() => update((d) => ({ ...d, phase: 'feedback' }))}>
              {doneCount === entry.sets.length ? 'Übung geschafft' : doneCount > 0 ? `Weiter mit ${doneCount} von ${entry.sets.length} Sätzen` : 'Hake mindestens einen Satz ab'}
            </button>
            <button className="btn ghost" onClick={() => { update((d) => { d.entries[d.current].skipped = true; return d; }); goNext(); }}>
              Übung überspringen
            </button>
          </div>
        </>
      )}

      {draft.phase === 'feedback' && (
        <div className="stack" style={{ gap: 14, flex: 1 }}>
          <section className="card stack" style={{ gap: 14 }}>
            <h2 style={{ fontSize: 22 }}>Geschafft! Wie hat sich der Rücken angefühlt?</h2>
            <div className="grid3" style={{ gap: 8 }}>
              {([['besser', 'Besser', 'up'], ['gleich', 'Gleich', 'equal'], ['schlimmer', 'Schlimmer', 'down']] as const).map(([k, label, icon]) => (
                <button key={k} className="chip" aria-pressed={entry.feedback === k} style={{ height: 92, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={() => update((d) => { d.entries[d.current].feedback = k; return d; })}>
                  <Icon name={icon} size={26} stroke={2.5} />
                  {label}
                </button>
              ))}
            </div>
            {!showPainScale ? (
              <button className="btn ghost" style={{ justifyContent: 'flex-start', padding: 0 }} onClick={() => {
                setShowPainScale(true);
                update((d) => { d.entries[d.current].schmerzWert = d.entries[d.current].schmerzWert ?? 0; return d; });
              }}>Optional: Schmerz genauer angeben</button>
            ) : (
              <div className="stack">
                <PainSlider value={entry.schmerzWert ?? 0} onChange={(v) => update((d) => { d.entries[d.current].schmerzWert = v; return d; })} />
                <button className="btn ghost" onClick={() => { setShowPainScale(false); update((d) => { delete d.entries[d.current].schmerzWert; return d; }); }}>Doch keinen Wert angeben</button>
              </div>
            )}
          </section>
          {entry.feedback === 'schlimmer' && (
            <p className="notice warn" role="status">Danke, dass du ehrlich bist. Wenn das öfter passiert, pausiert BackUp die Übung für dich – du kannst sie jederzeit wieder aktivieren.</p>
          )}
          <div className="stack" style={{ marginTop: 'auto', gap: 6 }}>
            {pos + 1 < activeIdx.length && (
              <span className="small muted">Als Nächstes: {exById(unit.items[activeIdx[pos + 1]].exerciseId)?.name}</span>
            )}
            <button className="btn" disabled={!entry.feedback} onClick={goNext}>
              {pos + 1 < activeIdx.length ? 'Weiter' : 'Training abschließen'}
            </button>
          </div>
        </div>
      )}

      {confirmExit && (
        <div className="celebrate-backdrop" onClick={() => setConfirmExit(false)}>
          <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="exit-title" onClick={(e) => e.stopPropagation()} style={{ animation: 'none' }}>
            <h2 id="exit-title">Training unterbrechen?</h2>
            <p className="muted">Du kannst später genau hier weitermachen.</p>
            <button className="btn" onClick={() => { saveDraft(draft); app.pop(); }}>Später weitermachen</button>
            {draft.current !== activeIdx[0] || doneCount > 0 ? (
              <button className="btn secondary" onClick={() => update((d) => ({ ...d, phase: 'summary' }))}>Jetzt beenden und speichern</button>
            ) : null}
            <button className="btn ghost" onClick={() => { clearDraft(); app.pop(); }}>Training verwerfen</button>
          </div>
        </div>
      )}
    </div>
  );
}

function PausedHint({ unit, exById }: { unit: Unit; exById: (id: string) => Exercise | undefined }) {
  const paused = unit.items.map((i) => exById(i.exerciseId)).filter((e): e is Exercise => !!e && e.pausiert);
  if (paused.length === 0) return null;
  return (
    <div className="stack" style={{ gap: 6 }}>
      {[...new Map(paused.map((p) => [p.id, p])).values()].map((p) => (
        <p key={p.id} className="small" style={{ color: 'var(--soft)', display: 'flex', alignItems: 'center', gap: 8, opacity: 0.85 }}>
          <Icon name="pause" size={16} /> {p.name} ist pausiert und wird übersprungen
        </p>
      ))}
    </div>
  );
}

/** Eingabe für einen Parameter, der einmal pro Übung gilt. */
function ParamInput({ p, value, onChange }: { p: ParamDef; value: ParamWert | undefined; onChange: (v: ParamWert | undefined) => void }) {
  return (
    <div className="spread">
      <span className="label">{p.name}</span>
      <span className="row" style={{ gap: 6 }}>
        {p.typ === 'zahl' ? (
          <NumField label={p.name} value={typeof value === 'number' ? value : undefined} step={p.schritt ?? 1} onChange={onChange} style={{ width: 76 }} />
        ) : (
          <input className="num-input" style={{ width: 150, textAlign: 'left', padding: '0 10px' }} aria-label={p.name} value={typeof value === 'string' ? value : ''}
            placeholder="z. B. …" onChange={(e) => onChange(e.target.value)} />
        )}
        {p.einheit && <span className="small muted" style={{ minWidth: 28 }}>{p.einheit}</span>}
      </span>
    </div>
  );
}

function SetRow({ n, set, ex, current, onChange }: { n: number; set: DraftSet; ex: Exercise; current: boolean; onChange: (s: DraftSet) => void }) {
  const params = setParams(ex);
  return (
    <div className={`set-row${set.done ? ' done' : ''}${current ? ' current' : ''}`}>
      <button className="set-check" aria-pressed={set.done} aria-label={`Satz ${n} ${set.done ? 'erledigt' : 'abhaken'}`} onClick={() => onChange({ ...set, done: !set.done })}>
        {set.done ? <Icon name="check" size={22} stroke={3} /> : <span style={{ fontWeight: 700 }}>{n}</span>}
      </button>
      {params.length <= 1 && <span style={{ flex: 1, fontWeight: 600 }}>Satz {n}</span>}
      <div className="row" style={{ gap: 8, flex: params.length > 1 ? 1 : undefined, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {params.map((p) => {
          const v = getSetValue(set, p.id);
          return (
            <label key={p.id} className="row" style={{ gap: 4 }}>
              {p.typ === 'zahl' ? (
                <NumField label={`Satz ${n} ${p.name}`} value={typeof v === 'number' ? v : undefined} step={p.schritt ?? 1}
                  onChange={(nv) => onChange(withSetValue(set, p.id, nv))} />
              ) : (
                <input className="num-input" style={{ width: 90 }} aria-label={`Satz ${n} ${p.name}`} value={typeof v === 'string' ? v : ''}
                  onChange={(e) => onChange(withSetValue(set, p.id, e.target.value))} />
              )}
              <span className="small muted">{p.einheit || p.name}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.25, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.6);
  } catch {
    /* ohne Ton */
  }
  navigator.vibrate?.(300);
}

function HoldTimer({ target, onStop }: { target: number; onStop: (sec: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const beeped = useRef(false);
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;

  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [startedAt]);

  useEffect(() => {
    if (startedAt && elapsed >= target && !beeped.current) {
      beeped.current = true;
      beep();
    }
  }, [elapsed, target, startedAt]);

  return (
    <div className="stack" style={{ alignItems: 'center', gap: 12 }}>
      <Ring value={elapsed} max={target} size={188} stroke={14} label={`Haltezeit ${elapsed} von ${target} Sekunden`}>
        <span className="display" style={{ fontWeight: 800, fontSize: 46, lineHeight: 1 }}>{formatDuration(elapsed)}</span>
        <span className="muted" style={{ fontSize: 14, marginTop: 4 }}>{elapsed >= target ? 'Ziel erreicht!' : `von ${formatDuration(target)} halten`}</span>
      </Ring>
      {startedAt ? (
        <button className="btn dark" onClick={() => { onStop(elapsed); setStartedAt(null); beeped.current = false; }}>
          <Icon name="pause" size={20} stroke={2.5} /> Stopp – Satz fertig
        </button>
      ) : (
        <button className="btn secondary" onClick={() => { setStartedAt(Date.now()); setNow(Date.now()); }}>
          <Icon name="play" size={20} /> Timer starten
        </button>
      )}
    </div>
  );
}

function Summary({ unit, result, draft }: { unit: Unit; result: SaveResult | 'empty' | null; draft: Draft }) {
  const app = useApp();
  const minutes = Math.max(1, Math.round((Date.now() - draft.startedAt) / 60000));
  return (
    <div className="screen" style={{ justifyContent: 'center' }}>
      {result === null && <p className="muted" style={{ textAlign: 'center' }}>Einen Moment …</p>}
      {result === 'empty' && (
        <>
          <h1>Heute keine Übung gemacht</h1>
          <p className="muted" style={{ fontSize: 16, lineHeight: 1.5 }}>Das ist völlig in Ordnung. Es wurde nichts gespeichert.</p>
          <button className="btn" onClick={app.pop}>Zurück zum Start</button>
        </>
      )}
      {result && result !== 'empty' && (
        <>
          <div style={{ width: 88, height: 88, borderRadius: 44, background: 'var(--peach)', color: 'var(--orange-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
            <Icon name="check" size={44} stroke={3} />
          </div>
          <h1 style={{ textAlign: 'center' }}>Stark gemacht!</h1>
          <p className="muted" style={{ textAlign: 'center', fontSize: 16 }}>{unit.name} · {minutes} Min.</p>
          {result.paused.map((p) => (
            <p key={p.exercise.id} className="notice warn">
              <b>{p.exercise.name}</b> pausiert, weil sie zuletzt Schmerzen verursacht hat. Du kannst sie jederzeit wieder aktivieren.
            </p>
          ))}
          <button className="btn" onClick={() => app.setTab('start')}>Fertig</button>
        </>
      )}
    </div>
  );
}
