import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { IntensitaetBalken } from '../components/Intensitaet';
import { NumField, PainSlider, Ring } from '../components/ui';
import { beepDone, beepGo, beepRest, beepTick, unlockAudio } from '../components/sound';
import { exerciseParams, getSetValue, setParams, withSetValue } from '../logic/params';
import { fingerWarnung, zielText } from '../logic/plan';
import { berechnePunkte, planPunkte, stundenPunkte, fmtPunkte, gesamtPunkte, sessionPunkte, levelInfo, PUNKTE_ARTEN, PUNKTE_FARBE, PUNKTE_HELL, PUNKTE_ICON, PUNKTE_NAME } from '../logic/points';
import { ABSCHLUSS } from '../seed';
import { V } from '../variant';
import {
  type Exercise, type Gefuehl, type ParamDef, type ParamWert, type Punkte, type Session, type SessionEintrag, type Settings, type Unit, type UnitItem
} from '../types';
import { formatDuration } from '../logic/dates';
import { saveSession, type SaveResult } from '../logic/engine';
import { clearDraft, loadDraft, saveDraft, type Draft, type DraftEntry, type DraftSet } from './training-draft';

function lastEntry(exerciseId: string, sessions: Session[]): SessionEintrag | undefined {
  return [...sessions]
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .map((s) => s.eintraege.find((e) => e.exerciseId === exerciseId))
    .find((e) => e && e.saetze.length > 0);
}

/** Sätze vorausfüllen: letzter Wert, sonst Ziel der Einheit. */
function initialSets(v: UnitItem, ex: Exercise, last: SessionEintrag | undefined): DraftSet[] {
  if (ex.messart === 'routen') return [];
  const ziel: Record<string, number | undefined> = {
    wdh: v.zielWdh ?? (ex.messart !== 'zeit' && ex.messart !== 'gewicht_zeit' ? 10 : undefined),
    sekunden: v.zielSekunden ?? (ex.messart === 'zeit' ? 20 : ex.messart === 'gewicht_zeit' ? 10 : undefined),
    gewicht: v.zielGewicht ?? (ex.messart === 'gewicht_wdh' ? 5 : ex.messart === 'gewicht_zeit' ? 0 : undefined)
  };
  return Array.from({ length: v.saetze }, (_, i) => {
    const prev = last ? last.saetze[Math.min(i, last.saetze.length - 1)] : undefined;
    let set: DraftSet = { done: false };
    for (const p of setParams(ex)) {
      const val = (prev && getSetValue(prev, p.id)) ?? ziel[p.id];
      if (val !== undefined) set = withSetValue(set, p.id, val);
    }
    return set;
  });
}

interface Data {
  unit: Unit | undefined;
  units: Unit[];
  exercises: Exercise[];
  sessions: Session[];
  settings: Settings;
}

export function TrainingScreen({ unitId }: { unitId: string }) {
  const data = useLiveQuery(async (): Promise<Data> => {
    const [unit, units, exercises, sessions, settings] = await Promise.all([
      db.units.get(unitId), db.units.toArray(), db.exercises.toArray(), db.sessions.toArray(), db.settings.get('main')
    ]);
    return { unit, units, exercises, sessions, settings: withDefaults(settings) };
  }, [unitId]);
  if (!data) return <div className="screen" />;
  if (!data.unit) return <Missing />;
  return <Trainer {...data} unit={data.unit} />;
}

function Missing() {
  const app = useApp();
  useEffect(() => clearDraft(), []);
  return (
    <div className="screen">
      <p>Dieses Training gibt es nicht mehr.</p>
      <button className="btn" onClick={app.pop}>Zurück</button>
    </div>
  );
}

function newDraft(unit: Unit, exercises: Exercise[], sessions: Session[]): Draft {
  const entries: Draft['entries'] = {};
  unit.items.forEach((item, i) => {
    const v = item;
    const ex = exercises.find((e) => e.id === v.exerciseId);
    if (!ex) return;
    const last = lastEntry(v.exerciseId, sessions);
    entries[i] = { exerciseId: v.exerciseId, sets: initialSets(v, ex, last), werte: { ...(last?.werte ?? {}) } };
  });
  return { unitId: unit.id, startedAt: Date.now(), current: 0, round: 0, mode: 'normal', phase: 'start', entries };
}

/** Ein gespeichertes Training wieder öffnen, um daran weiterzumachen. */
export function fortsetzenDraft(s: Session, unit: Unit, exercises: Exercise[], sessions: Session[]): Draft {
  const rest = [...s.eintraege];
  const andere = sessions.filter((x) => x.id !== s.id);
  const entries: Draft['entries'] = {};
  unit.items.forEach((item, i) => {
    const ex = exercises.find((e) => e.id === item.exerciseId);
    if (!ex) return;
    const k = rest.findIndex((e) => e.exerciseId === item.exerciseId);
    const alt = k >= 0 ? rest.splice(k, 1)[0] : undefined;
    if (!alt) {
      const last = lastEntry(item.exerciseId, andere);
      entries[i] = { exerciseId: item.exerciseId, sets: initialSets(item, ex, last), werte: { ...(last?.werte ?? {}) } };
      return;
    }
    const done: DraftSet[] = alt.saetze.map((x) => ({ ...x, done: true }));
    const sets = [...done, ...initialSets(item, ex, alt).slice(done.length)];
    const fertig = ex.messart === 'routen' || done.length >= item.saetze;
    entries[i] = {
      exerciseId: item.exerciseId, sets, werte: { ...(alt.werte ?? {}) },
      ...(alt.minuten !== undefined ? { minuten: alt.minuten } : {}),
      ...(alt.gefuehl ? { gefuehl: alt.gefuehl } : {}),
      ...(alt.schmerzWert !== undefined ? { schmerzWert: alt.schmerzWert } : {}),
      ...(fertig ? { feedback: alt.schmerzVeraenderung ?? 'gleich' } : {})
    };
  });
  const idx = unit.items.map((_, i) => i).filter((i) => entries[i]);
  return {
    unitId: unit.id, startedAt: Date.now(), current: idx.find((i) => !entries[i].feedback) ?? idx[0] ?? 0, round: 0,
    mode: 'normal', phase: 'sets', entries, sessionId: s.id, datum: s.datum, dauerVorher: s.dauer, extra: rest
  };
}

/** Nächster offener Schritt im Zirkel: Runde für Runde je ein Satz jeder Übung. */
function nextZirkel(d: Draft, active: number[]): { i: number; r: number } | null {
  const maxR = Math.max(0, ...active.map((i) => d.entries[i]?.sets.length ?? 0));
  const seq: Array<[number, number]> = [];
  for (let r = 0; r < maxR; r++) for (const i of active) if ((d.entries[i]?.sets.length ?? 0) > r) seq.push([i, r]);
  const pos = seq.findIndex(([i, r]) => i === d.current && r === d.round);
  for (let k = pos + 1; k < seq.length; k++) {
    const [i, r] = seq[k];
    const e = d.entries[i];
    if (!e || e.skipped || e.feedback || e.sets[r].done) continue;
    return { i, r };
  }
  return null;
}

function hasDone(d: Draft): boolean {
  return Object.values(d.entries).some((e) => !e.skipped && e.sets.some((s) => s.done));
}

function Trainer({ unit, units, exercises, sessions, settings }: Data & { unit: Unit }) {
  const app = useApp();
  const exById = (id: string) => exercises.find((e) => e.id === id);

  const [draft, setDraft] = useState<Draft>(() => {
    const d = loadDraft();
    if (d && d.unitId === unit.id && d.phase !== 'start') return d;
    return newDraft(unit, exercises, sessions);
  });
  const variants = unit.items;
  const isActive = (i: number) => {
    const e = draft.entries[i];
    const ex = e && exById(e.exerciseId);
    return !!ex && !ex.pausiert;
  };
  const activeIdx = unit.items.map((_, i) => i).filter(isActive);

  const [confirmExit, setConfirmExit] = useState(false);
  const [result, setResult] = useState<SaveResult | 'empty' | null>(null);
  const [gewinn, setGewinn] = useState<{ punkte: Punkte; vorher: Punkte } | null>(null);
  const [satzPause, setSatzPause] = useState<number | null>(null);
  const saving = useRef(false);
  const wischStart = useRef<{ x: number; y: number } | null>(null);
  const phaseRef = useRef(draft.phase);
  phaseRef.current = draft.phase;

  useEffect(() => {
    if (!result && draft.phase !== 'start') saveDraft(draft);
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
      if (phaseRef.current === 'start' || phaseRef.current === 'summary') return false;
      setConfirmExit((open) => !open);
      return true;
    });
    return () => app.setBackHandler(null);
  }, [app]);

  const update = (fn: (d: Draft) => Draft) => setDraft((d) => fn(structuredClone(d)));

  /** Zum nächsten Schritt; danach Abschluss oder Zusammenfassung. */
  const advance = (d: Draft): Draft => {
    if (d.mode === 'zirkel') {
      const n = nextZirkel(d, activeIdx);
      if (n) {
        d.current = n.i;
        d.round = n.r;
        d.phase = 'sets';
        return d;
      }
    } else {
      // Nächste offene Übung nach der aktuellen, danach von vorn (wichtig, wenn frei gesprungen wurde)
      const k = activeIdx.indexOf(d.current);
      const offen = (i: number) => !d.entries[i].skipped && !d.entries[i].feedback;
      const nextIdx = activeIdx.slice(k + 1).find(offen) ?? activeIdx.slice(0, k).find(offen);
      if (nextIdx !== undefined) {
        d.current = nextIdx;
        d.phase = 'sets';
        return d;
      }
    }
    d.phase = hasDone(d) && unit.abschluss ? 'abschluss' : 'summary';
    return d;
  };

  const goNext = () => {
    setSatzPause(null);
    update(advance);
    window.scrollTo(0, 0);
  };

  /** Was kommt als Nächstes? (nur zur Anzeige) */
  const peekNext = (): string | null => {
    const d = structuredClone(draft);
    const e = d.entries[d.current];
    if (!e) return null;
    if (d.mode === 'zirkel' && d.phase === 'sets') {
      e.sets[d.round] = { ...e.sets[d.round], done: true };
      if (d.round >= e.sets.length - 1) e.feedback = 'gleich';
    } else e.feedback = e.feedback ?? 'gleich';
    const n = advance(d);
    if (n.phase !== 'sets') return null;
    const name = exById(n.entries[n.current].exerciseId)?.name ?? null;
    return n.mode === 'zirkel' && name ? `${name} · Runde ${n.round + 1}` : name;
  };

  const finish = async () => {
    if (saving.current) return;
    saving.current = true;
    const eintraege: Session['eintraege'] = [];
    const jetzt = Date.now();
    for (const i of activeIdx) {
      const e = draft.entries[i];
      const done = e?.sets.filter((s) => s.done) ?? [];
      const nachZeit = !!e && !!stundenPunkte(exById(e.exerciseId));
      const minuten = e && nachZeit ? Math.round(minutenVon(e, jetzt)) : 0;
      if (!e || e.skipped || (done.length === 0 && minuten === 0)) continue;
      eintraege.push({
        exerciseId: e.exerciseId,
        ...(nachZeit ? { minuten } : {}),
        saetze: done.map(({ wdh, sekunden, gewicht, werte }) => ({ wdh, sekunden, gewicht, ...(werte && Object.keys(werte).length ? { werte } : {}) })),
        schmerzVeraenderung: e.feedback ?? 'gleich',
        schmerzWert: e.schmerzWert,
        ...(e.gefuehl ? { gefuehl: e.gefuehl } : {}),
        ...(e.werte && Object.keys(e.werte).length ? { werte: e.werte } : {})
      });
    }
    eintraege.push(...(draft.extra ?? []));
    clearDraft();
    if (eintraege.length === 0) {
      setResult('empty');
      return;
    }
    const abschlussSchritte = unit.abschluss ? sichtbareSchritte(unit.abschluss, settings) : [];
    const session: Session = {
      id: draft.sessionId ?? newId(),
      datum: draft.datum ?? new Date().toISOString(),
      unitId: unit.id,
      eintraege,
      dauer: (draft.dauerVorher ?? 0) + Math.round((Date.now() - draft.startedAt) / 1000),
      modus: draft.mode,
      ...(unit.abschluss ? { abschlussErledigt: abschlussSchritte.length > 0 && abschlussSchritte.every((s) => draft.abschluss?.[s.id]) } : {})
    };
    const vorher = gesamtPunkte(sessions, exercises);
    const alt = sessions.find((x) => x.id === draft.sessionId);
    const altPunkte = alt ? sessionPunkte(alt, exercises) : {};
    const res = await saveSession(session);
    const neu = session.punkte ?? berechnePunkte(eintraege, exercises);
    // Beim Weitertrainieren nur den Zuwachs zeigen
    setGewinn({ punkte: Object.fromEntries(Object.entries(neu).map(([k, v]) => [k, Math.max(0, v - (altPunkte[k] ?? 0))])), vorher });
    setResult(res);
    app.celebrate(res.celebrations);
  };

  useEffect(() => {
    if (draft.phase === 'summary' && !result) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.phase]);

  if (draft.phase === 'start') {
    return (
      <StartView unit={unit} units={units} sessions={sessions} exById={exById} activeIdx={activeIdx}
        onStart={(mode) => {
          unlockAudio();
          update((d) => {
            d.mode = mode;
            d.startedAt = Date.now();
            d.round = 0;
            d.current = activeIdx[0];
            d.phase = 'sets';
            return d;
          });
          window.scrollTo(0, 0);
        }} />
    );
  }

  if (draft.phase === 'summary') return <Summary unit={unit} result={result} draft={draft} gewinn={gewinn} />;

  if (draft.phase === 'abschluss' && unit.abschluss) {
    return (
      <AbschlussView id={unit.abschluss} settings={settings} checked={draft.abschluss ?? {}}
        onToggle={(id) => update((d) => { d.abschluss = { ...(d.abschluss ?? {}), [id]: !d.abschluss?.[id] }; return d; })}
        onDone={() => update((d) => ({ ...d, phase: 'summary' }))} />
    );
  }

  const variant = variants[draft.current];
  const entry = draft.entries[draft.current];
  const ex = entry ? exById(entry.exerciseId) : undefined;
  if (!variant || !ex || !entry) return <div className="screen" />;

  const zirkel = draft.mode === 'zirkel';
  const pos = activeIdx.indexOf(draft.current);
  const doneCount = entry.sets.filter((s) => s.done).length;
  const setIdx = zirkel ? draft.round : entry.sets.findIndex((s) => !s.done);
  const openSet = setIdx >= 0 && entry.sets[setIdx] && !entry.sets[setIdx].done ? entry.sets[setIdx] : null;
  const rounds = Math.max(0, ...activeIdx.map((i) => draft.entries[i]?.sets.length ?? 0));
  const isRouten = ex.messart === 'routen';
  const zeitArt = ex.messart === 'zeit' || ex.messart === 'gewicht_zeit';
  const guided = !!variant.halteSekunden || (zeitArt && !!variant.jeSeite);
  const next = peekNext();

  /** Satz abhaken und ggf. Satzpause starten */
  const markDone = (si: number, patch: Partial<DraftSet> = {}) => {
    update((d) => {
      const sets = d.entries[d.current].sets;
      sets[si] = { ...sets[si], ...patch, done: true };
      return d;
    });
    if (!zirkel && variant.satzPauseSekunden && entry.sets.some((s, k) => k !== si && !s.done)) {
      setSatzPause(Date.now() + variant.satzPauseSekunden * 1000);
    }
  };

  const zirkelWeiter = () => {
    const last = draft.round >= entry.sets.length - 1;
    update((d) => {
      const e = d.entries[d.current];
      e.sets[d.round] = { ...e.sets[d.round], done: true };
      if (last) {
        d.phase = 'feedback';
        return d;
      }
      return advance(d);
    });
    window.scrollTo(0, 0);
  };

  /** Frei zu einer anderen Übung springen (LOCKED). */
  const springe = (i: number) => {
    if (i === draft.current && draft.phase === 'sets') return;
    setSatzPause(null);
    update((d) => {
      const e = d.entries[i];
      e.skipped = false;
      d.current = i;
      if (d.mode === 'zirkel') {
        const r = e.sets.findIndex((x) => !x.done);
        d.round = r >= 0 ? r : Math.max(0, e.sets.length - 1);
      }
      d.phase = 'sets';
      return d;
    });
    window.scrollTo(0, 0);
  };

  /** Wischen: links = nächste Übung, rechts = vorige (LOCKED). */
  const wischen = V.schmerz ? {} : {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      // Nicht in der Übungsleiste (die scrollt selbst) und nicht mit mehreren Fingern
      wischStart.current = e.touches.length === 1 && !(e.target as HTMLElement).closest('.chip-scroll, input, .celebrate') ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const st = wischStart.current;
      wischStart.current = null;
      if (!st || (draft.phase !== 'sets' && draft.phase !== 'feedback')) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - st.x, dy = t.clientY - st.y;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const ziel = activeIdx[pos + (dx < 0 ? 1 : -1)];
      if (ziel !== undefined) springe(ziel);
    }
  };

  const skip = () => {
    if (doneCount > 0) {
      update((d) => ({ ...d, phase: 'feedback' }));
      return;
    }
    update((d) => {
      d.entries[d.current].skipped = true;
      return advance(d);
    });
    window.scrollTo(0, 0);
  };

  return (
    <div className="screen" {...wischen}>
      <div className="row">
        <button className="icon-btn" aria-label="Training beenden" onClick={() => setConfirmExit(true)}>
          <Icon name="close" size={20} stroke={2.5} />
        </button>
        <div className="stack" style={{ gap: 6, flex: 1 }}>
          <span className="small muted" style={{ fontWeight: 600 }}>
            {zirkel ? `Runde ${draft.round + 1} von ${rounds} · Übung ${pos + 1} von ${activeIdx.length}` : `Übung ${pos + 1} von ${activeIdx.length} · ${unit.name}`}
          </span>
          {zirkel ? (
            <div className="segments" style={{ gridTemplateColumns: `repeat(${rounds}, minmax(0, 1fr))` }}>
              {Array.from({ length: rounds }, (_, k) => (
                <span key={k} style={{ background: k < draft.round ? 'var(--orange)' : k === draft.round ? 'var(--accent-2)' : undefined }} />
              ))}
            </div>
          ) : (
            <div className="segments" style={{ gridTemplateColumns: `repeat(${activeIdx.length}, minmax(0, 1fr))` }}>
              {activeIdx.map((i, k) => (
                <span key={i} style={{ background: (V.schmerz ? k < pos : !!draft.entries[i].feedback || draft.entries[i].skipped) ? 'var(--orange)' : k === pos ? 'var(--accent-2)' : undefined }} />
              ))}
            </div>
          )}
        </div>
      </div>

      {!V.schmerz && activeIdx.length > 1 && (
        <div className="row chip-scroll" style={{ gap: 8 }} role="group" aria-label="Zu Übung springen">
          {activeIdx.map((i, k) => {
            const e = draft.entries[i];
            const fertig = !!e.feedback;
            const n = e.sets.filter((x) => x.done).length;
            return (
              <button key={i} className="chip" aria-pressed={i === draft.current} onClick={() => springe(i)}
                ref={i === draft.current ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'center' }) : undefined}
                style={{ minHeight: 40, fontSize: 13, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 6, flex: 'none', opacity: e.skipped && i !== draft.current ? 0.5 : 1 }}>
                {fertig ? <Icon name="check" size={14} stroke={3} /> : <span style={{ fontWeight: 800 }}>{k + 1}</span>}
                <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>{exById(e.exerciseId)?.name}</span>
                {e.sets.length > 0 && !fertig && <span style={{ opacity: 0.7 }}>{n}/{e.sets.length}</span>}
              </button>
            );
          })}
        </div>
      )}

      <div>
        <span className="row" style={{ gap: 10 }}>
          <span className="tag">{V.kategorieName(ex.kategorie)}</span>
          <IntensitaetBalken wert={ex.intensitaet} text />
        </span>
        <h1 style={{ marginTop: 8, fontSize: 32 }}>{ex.name}</h1>
        <p className="muted" style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>{zielText(variant, ex)}</p>
        {!V.schmerz && <LetztesMal gefuehl={lastEntry(ex.id, sessions)?.gefuehl} />}
        <details style={{ marginTop: 6 }}>
          <summary className="muted" style={{ fontSize: 15, cursor: 'pointer', minHeight: 32 }}>So geht’s</summary>
          <p style={{ fontSize: 15, lineHeight: 1.5, marginTop: 6 }}>{ex.beschreibung}</p>
        </details>
      </div>

      {draft.phase === 'sets' && isRouten && stundenPunkte(ex) && (
        <ZeitKarte entry={entry} ex={ex}
          onStart={() => update((d) => { d.entries[d.current].laeuftSeit = Date.now(); return d; })}
          onStop={() => update((d) => { const e = d.entries[d.current]; e.minuten = minutenVon(e, Date.now()); delete e.laeuftSeit; return d; })}
          onAendern={(delta) => update((d) => { const e = d.entries[d.current]; const jetzt = Date.now(); e.minuten = Math.max(0, minutenVon(e, jetzt) + delta); if (e.laeuftSeit) e.laeuftSeit = jetzt; return d; })} />
      )}

      {draft.phase === 'sets' && isRouten && (
        <RoutenView entry={entry} ex={ex} schwelle={settings.schwelleUebungPausieren}
          onAdd={(werte) => update((d) => { d.entries[d.current].sets.push({ done: true, werte }); return d; })}
          onRemoveLast={() => update((d) => { d.entries[d.current].sets.pop(); return d; })}
          onFinish={() => update((d) => {
            const e = d.entries[d.current];
            if (e.laeuftSeit) { e.minuten = minutenVon(e, Date.now()); delete e.laeuftSeit; }
            const werte = e.sets.map((s) => Number(s.werte?.schmerz ?? 0));
            if (V.schmerz && werte.length) e.schmerzWert = Math.max(...werte);
            d.phase = 'feedback';
            return d;
          })}
          onSkip={skip} />
      )}

      {draft.phase === 'sets' && !isRouten && (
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

          {satzPause && !zirkel && <SatzPause until={satzPause} onEnd={() => setSatzPause(null)} />}

          {openSet && !satzPause && guided && (
            <GuidedTimer
              key={`${draft.current}-${setIdx}`}
              reps={variant.halteSekunden ? Number(getSetValue(openSet, 'wdh') ?? variant.zielWdh ?? 5) : 1}
              hold={variant.halteSekunden ?? Number(getSetValue(openSet, 'sekunden') ?? variant.zielSekunden ?? 10)}
              pause={variant.halteSekunden ? (variant.pauseSekunden ?? 5) : 0}
              sides={variant.jeSeite ? 2 : 1}
              onDone={(reps) => markDone(setIdx, variant.halteSekunden && reps !== undefined ? { wdh: reps } : {})}
            />
          )}

          {openSet && !satzPause && !guided && zeitArt && (
            <HoldTimer
              key={`${draft.current}-${setIdx}`}
              target={Number(getSetValue(openSet, 'sekunden') ?? variant.zielSekunden ?? 20)}
              onStop={(sec) => markDone(setIdx, { sekunden: sec })}
            />
          )}

          <div className="stack" style={{ gap: 8 }}>
            {entry.sets.map((s, si) => (
              <SetRow
                key={si}
                n={si + 1}
                set={s}
                ex={ex}
                current={si === setIdx}
                onChange={(nextSet) => {
                  if (nextSet.done && !s.done) {
                    markDone(si, nextSet);
                    return;
                  }
                  update((d) => {
                    const sets = d.entries[d.current].sets;
                    // Geänderte Werte in die folgenden, noch offenen Sätze übernehmen
                    for (const p of setParams(ex)) {
                      const alt = getSetValue(sets[si], p.id);
                      const neu = getSetValue(nextSet, p.id);
                      if (alt === neu) continue;
                      for (let k = si + 1; k < sets.length; k++) {
                        const v = getSetValue(sets[k], p.id);
                        if (!sets[k].done && (v === undefined || v === alt)) sets[k] = withSetValue(sets[k], p.id, neu);
                      }
                    }
                    sets[si] = nextSet;
                    return d;
                  });
                }}
              />
            ))}
          </div>

          <PausedHint unit={unit} exById={exById} />

          <div className="stack" style={{ marginTop: 'auto', gap: 6 }}>
            {zirkel ? (
              <>
                {next && <span className="small muted">Als Nächstes: {next}</span>}
                <button className="btn" onClick={zirkelWeiter}>
                  {entry.sets[draft.round]?.done ? 'Weiter' : 'Satz geschafft'}
                </button>
                <button className="btn ghost" onClick={skip}>{doneCount > 0 ? 'Übung für heute beenden' : 'Übung überspringen'}</button>
              </>
            ) : (
              <>
                <button className="btn" disabled={doneCount === 0} onClick={() => { setSatzPause(null); update((d) => ({ ...d, phase: 'feedback' })); }}>
                  {doneCount === entry.sets.length ? 'Übung geschafft' : doneCount > 0 ? `Weiter mit ${doneCount} von ${entry.sets.length} Sätzen` : 'Hake mindestens einen Satz ab'}
                </button>
                <button className="btn ghost" onClick={skip}>Übung überspringen</button>
              </>
            )}
          </div>
        </>
      )}

      {draft.phase === 'feedback' && !V.schmerz && (
        <div className="stack" style={{ gap: 14, flex: 1 }}>
          <section className="card stack" style={{ gap: 14 }}>
            <h2 style={{ fontSize: 22 }}>Geschafft! Wie lief’s?</h2>
            <div className="grid3" style={{ gap: 8 }}>
              {([['leicht', 'Leicht', 'down'], ['passt', 'Passt', 'equal'], ['hart', 'Hart', 'up']] as const).map(([k, label, icon]) => (
                <button key={k} className="chip" aria-pressed={entry.gefuehl === k} style={{ height: 92, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={() => update((d) => { d.entries[d.current].gefuehl = k; d.entries[d.current].feedback = 'gleich'; return d; })}>
                  <Icon name={icon} size={26} stroke={2.5} />
                  {label}
                </button>
              ))}
            </div>
            <p className="small muted">{entry.gefuehl === 'leicht' ? 'Dann nächstes Mal etwas mehr Gewicht oder eine kleinere Leiste.' : entry.gefuehl === 'hart' ? 'Gut am Limit. Achte auf volle Pausen und saubere Ausführung.' : 'Merkt sich die App und zeigt es dir beim nächsten Mal.'}</p>
          </section>
          <div className="stack" style={{ marginTop: 'auto', gap: 6 }}>
            {next && <span className="small muted">Als Nächstes: {next}</span>}
            <button className="btn" disabled={!entry.gefuehl} onClick={goNext}>
              {next ? 'Weiter' : 'Training abschließen'}
            </button>
            <button className="btn ghost" onClick={() => { update((d) => { d.entries[d.current].feedback = 'gleich'; return d; }); setTimeout(goNext, 0); }}>Überspringen</button>
          </div>
        </div>
      )}

      {draft.phase === 'feedback' && V.schmerz && (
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
            {entry.schmerzWert === undefined ? (
              <button className="btn ghost" style={{ justifyContent: 'flex-start', padding: 0 }}
                onClick={() => update((d) => { d.entries[d.current].schmerzWert = 0; return d; })}>Optional: Schmerz genauer angeben</button>
            ) : (
              <div className="stack">
                <PainSlider value={entry.schmerzWert} onChange={(v) => update((d) => { d.entries[d.current].schmerzWert = v; return d; })} />
                <button className="btn ghost" onClick={() => update((d) => { delete d.entries[d.current].schmerzWert; return d; })}>Doch keinen Wert angeben</button>
              </div>
            )}
          </section>
          {entry.feedback === 'schlimmer' && (
            <p className="notice warn" role="status">Danke, dass du ehrlich bist. Wenn das öfter passiert, pausiert BackUp die Übung für dich – du kannst sie jederzeit wieder aktivieren.</p>
          )}
          <div className="stack" style={{ marginTop: 'auto', gap: 6 }}>
            {next && <span className="small muted">Als Nächstes: {next}</span>}
            <button className="btn" disabled={!entry.feedback} onClick={goNext}>
              {next ? 'Weiter' : unit.abschluss ? 'Weiter zum Abschluss' : 'Training abschließen'}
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
            {hasDone(draft) && (
              <button className="btn secondary" onClick={() => update((d) => ({ ...d, phase: 'summary' }))}>Jetzt beenden und speichern</button>
            )}
            <button className="btn ghost" onClick={() => { clearDraft(); app.pop(); }}>{draft.sessionId ? 'Neue Sätze verwerfen' : 'Training verwerfen'}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function StartView({ unit, units, sessions, exById, activeIdx, onStart }: {
  unit: Unit; units: Unit[]; sessions: Session[]; exById: (id: string) => Exercise | undefined;
  activeIdx: number[]; onStart: (mode: Draft['mode']) => void;
}) {
  const app = useApp();
  const [mode, setMode] = useState<Draft['mode']>('normal');
  const [offen, setOffen] = useState<number | null>(null);
  const finger = unit.fingerEinheit ? fingerWarnung(units, sessions).text : null;

  return (
    <div className="screen">
      <div className="row">
        <button className="icon-btn" aria-label="Zurück" onClick={app.pop}>
          <Icon name="back" size={20} stroke={2.5} />
        </button>
        <span className="small muted" style={{ fontWeight: 600 }}>Training</span>
      </div>
      <div>
        <h1 style={{ fontSize: 30 }}>{unit.name}</h1>
        {unit.dauerMin && <p className="muted" style={{ fontSize: 16, marginTop: 4 }}>ca. {unit.dauerMin} Min.</p>}
      </div>

      <>
          <PunkteVorschau punkte={planPunkte(unit.items.filter((_, i) => activeIdx.includes(i)), unit.items.map((it) => exById(it.exerciseId)).filter((e): e is Exercise => !!e))} />
          {unit.hinweis && <p className="notice peach">{unit.hinweis}</p>}
          {finger && <p className="notice warn" role="status">{finger}</p>}

          <section className="card stack" style={{ gap: 12 }}>
            {unit.items.map((v, i) => {
              const ex = exById(v.exerciseId);
              const aktiv = activeIdx.includes(i);
              const erklaerbar = !V.schmerz && !!ex?.beschreibung;
              const auf = erklaerbar && offen === i;
              return (
                <div key={i} className="stack" style={{ gap: 2, opacity: aktiv ? 1 : 0.5, cursor: erklaerbar ? 'pointer' : undefined }}
                  {...(erklaerbar ? { role: 'button', tabIndex: 0, 'aria-expanded': auf, onClick: () => setOffen(auf ? null : i) } : {})}>
                  <span className="spread" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <span style={{ fontWeight: 700, fontSize: 17 }}>{ex?.name ?? 'Unbekannte Übung'}{ex?.pausiert ? ' · pausiert' : ''}</span>
                    {erklaerbar && <span style={{ color: 'var(--soft)', display: 'flex', transform: auf ? 'rotate(-90deg)' : 'rotate(90deg)', transition: 'transform .15s', marginTop: 2 }}><Icon name="chevron" size={16} /></span>}
                  </span>
                  <span className="row small muted" style={{ gap: 8, flexWrap: 'wrap' }}>
                    {zielText(v, ex)}{ex ? ` · ${V.kategorieName(ex.kategorie)}` : ''}
                    {ex && <IntensitaetBalken wert={ex.intensitaet} />}
                  </span>
                  {auf && <p style={{ fontSize: 15, lineHeight: 1.5, marginTop: 6 }}>{ex.beschreibung}</p>}
                </div>
              );
            })}
          </section>

          <details className="card" style={{ padding: '12px 16px' }}>
            <summary style={{ fontWeight: 700, cursor: 'pointer', minHeight: 32 }}>Grundregeln</summary>
            <ul className="stack" style={{ gap: 8, paddingLeft: 18, marginTop: 8, fontSize: 15, lineHeight: 1.45 }}>
              {[...V.grundregeln, ...(V.regelAbsteigen && !unit.items.some((i) => exById(i.exerciseId)?.messart === 'routen') ? [V.regelAbsteigen] : [])].map((r) => <li key={r}>{r}</li>)}
            </ul>
          </details>

          {!unit.keinZirkel && (
            <section className="stack" style={{ gap: 8 }}>
              <span className="label">Wie möchtest du trainieren?</span>
              <div className="grid2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {([['normal', 'Normal', 'Übung für Übung'], ['zirkel', 'Zirkel', 'Runde für Runde']] as const).map(([k, label, sub]) => (
                  <button key={k} className="chip" aria-pressed={mode === k} onClick={() => setMode(k)}
                    style={{ height: 72, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                    <span style={{ fontWeight: 700 }}>{label}</span>
                    <span style={{ fontSize: 13, opacity: 0.8 }}>{sub}</span>
                  </button>
                ))}
              </div>
              {mode === 'zirkel' && <p className="small muted">Je ein Satz jeder Übung, dann die nächste Runde.</p>}
            </section>
          )}

          <div className="stack" style={{ marginTop: 'auto' }}>
            {activeIdx.length === 0 && <p className="small muted">Alle Übungen dieses Trainings sind gerade pausiert.</p>}
            <button className="btn" disabled={activeIdx.length === 0} onClick={() => onStart(unit.keinZirkel ? 'normal' : mode)}>Los geht’s</button>
          </div>
      </>
    </div>
  );
}

/** „Bis zu +20 Gesundheit · +5 Bouldern“ */
function PunkteVorschau({ punkte }: { punkte: Punkte }) {
  const arten = PUNKTE_ARTEN.filter((a) => punkte[a] > 0);
  if (arten.length === 0) return null;
  return (
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <span className="small muted">Bis zu</span>
      {arten.map((a) => (
        <span key={a} className="punkte-chip" style={{ background: PUNKTE_HELL[a], color: PUNKTE_FARBE[a] }}>
          <Icon name={PUNKTE_ICON[a]} size={15} stroke={2.4} /> +{fmtPunkte(punkte[a])} {PUNKTE_NAME[a]}
        </span>
      ))}
    </div>
  );
}

function sichtbareSchritte(id: NonNullable<Unit['abschluss']>, settings: Settings) {
  return ABSCHLUSS[id].schritte.filter((s) => !s.physio || settings.physioSchritteZeigen);
}

function AbschlussView({ id, settings, checked, onToggle, onDone }: {
  id: NonNullable<Unit['abschluss']>; settings: Settings; checked: Record<string, boolean>; onToggle: (id: string) => void; onDone: () => void;
}) {
  const schritte = sichtbareSchritte(id, settings);
  const alle = schritte.every((s) => checked[s.id]);
  return (
    <div className="screen">
      <div>
        <span className="tag">Abschluss</span>
        <h1 style={{ marginTop: 8, fontSize: 30 }}>{ABSCHLUSS[id].name}</h1>
        <p className="muted" style={{ fontSize: 16, marginTop: 4 }}>Ruhig dehnen, nicht wippen. Hak ab, was du gemacht hast.</p>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {schritte.map((s) => (
          <div key={s.id} className={`set-row${checked[s.id] ? ' done' : ''}`}>
            <button className="set-check" aria-pressed={!!checked[s.id]} aria-label={`${s.text} ${checked[s.id] ? 'erledigt' : 'abhaken'}`} onClick={() => onToggle(s.id)}>
              {checked[s.id] ? <Icon name="check" size={22} stroke={3} /> : null}
            </button>
            <div className="stack" style={{ gap: 2, flex: 1 }}>
              <span style={{ fontWeight: 600 }}>{s.text}</span>
              <span className="small muted">{s.dauer}{s.physio ? ` · ${s.physio}` : ''}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="stack" style={{ marginTop: 'auto' }}>
        <button className="btn" onClick={onDone}>{alle ? 'Training abschließen' : 'Fertig'}</button>
        {!alle && <button className="btn ghost" onClick={onDone}>Abschluss heute auslassen</button>}
      </div>
    </div>
  );
}

/** Minuten einer Übung nach Zeit, inklusive laufender Uhr. */
function minutenVon(e: DraftEntry, jetzt: number): number {
  return Math.max(0, (e.minuten ?? 0) + (e.laeuftSeit ? (jetzt - e.laeuftSeit) / 60000 : 0));
}

/** Uhr für Boulder-, Routen- und Board-Sessions: Punkte nach Zeit. */
function ZeitKarte({ entry, ex, onStart, onStop, onAendern }: {
  entry: DraftEntry; ex: Exercise; onStart: () => void; onStop: () => void; onAendern: (delta: number) => void;
}) {
  const [jetzt, setJetzt] = useState(Date.now());
  const laeuft = !!entry.laeuftSeit;
  useEffect(() => {
    if (!laeuft) return;
    const t = setInterval(() => setJetzt(Date.now()), 1000);
    return () => clearInterval(t);
  }, [laeuft]);
  const min = minutenVon(entry, laeuft ? jetzt : Date.now());
  const ganz = Math.floor(min);
  const sek = Math.floor((min - ganz) * 60);
  const proStunde = stundenPunkte(ex)!;
  const punkte = Object.entries(proStunde).filter(([, v]) => v > 0).map(([k, v]) => [k, Math.round((v * Math.round(min)) / 60 * 2) / 2] as const);
  return (
    <section className="card stack" style={{ gap: 12 }} aria-label="Session-Zeit">
      <div className="spread" style={{ alignItems: 'flex-end' }}>
        <span className="stack" style={{ gap: 2 }}>
          <span className="eyebrow">Session-Zeit</span>
          <span className="display" style={{ fontWeight: 800, fontSize: 44, lineHeight: 1 }}>{ganz}<span className="muted" style={{ fontSize: 20 }}> min</span>{laeuft && <span className="muted" style={{ fontSize: 20 }}> {String(sek).padStart(2, '0')} s</span>}</span>
        </span>
        <span className="row" style={{ gap: 6 }}>
          <button className="icon-btn" aria-label="5 Minuten weniger" onClick={() => onAendern(-5)}>−5</button>
          <button className="icon-btn" aria-label="5 Minuten mehr" onClick={() => onAendern(5)}>+5</button>
        </span>
      </div>
      <button className={laeuft ? 'btn secondary' : 'btn'} onClick={laeuft ? onStop : onStart}>{laeuft ? 'Uhr anhalten' : min > 0 ? 'Uhr weiterlaufen lassen' : 'Session starten'}</button>
      <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {punkte.map(([k, v]) => (
          <span key={k} className="punkte-chip" style={{ background: PUNKTE_HELL[k], color: PUNKTE_FARBE[k], padding: '2px 8px', fontSize: 12 }}>
            <Icon name={PUNKTE_ICON[k]} size={13} stroke={2.4} />+{fmtPunkte(v)}
          </span>
        ))}
        <span className="small muted">Punkte nach Zeit · 1 Stunde = {Object.entries(proStunde).filter(([, v]) => v > 0).map(([k, v]) => `${fmtPunkte(v)} ${PUNKTE_NAME[k]}`).join(', ')}</span>
      </span>
      <span className="small muted">Boulder eintragen ist freiwillig und bringt keine Extra-Punkte.</span>
    </section>
  );
}

function RoutenView({ entry, ex, schwelle, onAdd, onRemoveLast, onFinish, onSkip }: {
  entry: DraftEntry; ex: Exercise; schwelle: number; onAdd: (werte: Record<string, ParamWert>) => void; onRemoveLast: () => void; onFinish: () => void; onSkip: () => void;
}) {
  if (V.routen.param === 'grad') return <GradView entry={entry} ex={ex} onAdd={onAdd} onRemoveLast={onRemoveLast} onFinish={onFinish} onSkip={onSkip} />;
  return <SchmerzRoutenView entry={entry} schwelle={schwelle} onAdd={(schmerz) => onAdd({ schmerz })} onRemoveLast={onRemoveLast} onFinish={onFinish} onSkip={onSkip} />;
}

/** LOCKED: jeden Boulder bzw. jede Route mit Grad und Top/Versuch eintragen. */
function GradView({ entry, ex, onAdd, onRemoveLast, onFinish, onSkip }: {
  entry: DraftEntry; ex: Exercise; onAdd: (werte: Record<string, ParamWert>) => void; onRemoveLast: () => void; onFinish: () => void; onSkip: () => void;
}) {
  const skala = V.routen.skala?.(ex.name) ?? [];
  const route = /route/i.test(ex.name);
  const [top, setTop] = useState(true);
  const tops = entry.sets.filter((s) => s.werte?.top !== 'nein').length;
  const hatZeit = (entry.minuten ?? 0) > 0 || !!entry.laeuftSeit;
  return (
    <div className="stack" style={{ gap: 14, flex: 1 }}>
      <section className="card spread" style={{ gap: 4 }}>
        <div className="stack" style={{ gap: 2 }}>
          <span className="display" style={{ fontWeight: 800, fontSize: 48, lineHeight: 1 }}>{entry.sets.length}</span>
          <span className="muted small">{route ? 'Routen' : 'Boulder'} eingetragen</span>
        </div>
        <div className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
          <span className="display" style={{ fontWeight: 800, fontSize: 30, lineHeight: 1, color: 'var(--orange)' }}>{tops}</span>
          <span className="muted small">{route ? 'durchgestiegen' : 'Tops'}</span>
        </div>
      </section>

      <section className="card stack" style={{ gap: 10 }}>
        <div className="grid2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <button className="chip" aria-pressed={top} onClick={() => setTop(true)}>{route ? 'Durchstieg' : 'Top'}</button>
          <button className="chip" aria-pressed={!top} onClick={() => setTop(false)}>Versuch</button>
        </div>
        <span className="small muted">Grad antippen zum Eintragen:</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
          {skala.map((g) => (
            <button key={g} className="chip" style={{ minHeight: 44, padding: 0, fontSize: 14 }} aria-label={`${g} ${top ? 'Top' : 'Versuch'} eintragen`}
              onClick={() => onAdd({ grad: g, top: top ? 'ja' : 'nein' })}>{g}</button>
          ))}
        </div>
        <button className="btn ghost small" onClick={() => onAdd({ top: top ? 'ja' : 'nein' })}>Ohne Grad eintragen</button>
      </section>

      {entry.sets.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          {entry.sets.map((s, i) => (
            <div key={i} className="spread small" style={{ padding: '4px 4px' }}>
              <span>{route ? 'Route' : 'Boulder'} {i + 1}{s.werte?.grad ? ` · ${s.werte.grad}` : ''}</span>
              <span className="muted">{s.werte?.top === 'nein' ? 'Versuch' : route ? 'Durchstieg' : 'Top'}</span>
            </div>
          ))}
          <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={onRemoveLast}>Letzten Eintrag entfernen</button>
        </div>
      )}

      <div className="stack" style={{ marginTop: 'auto' }}>
        <button className="btn secondary" disabled={entry.sets.length === 0 && !hatZeit} onClick={onFinish}>Fertig</button>
        {entry.sets.length === 0 && !hatZeit && <button className="btn ghost" onClick={onSkip}>Heute auslassen</button>}
      </div>
    </div>
  );
}

function SchmerzRoutenView({ entry, schwelle, onAdd, onRemoveLast, onFinish, onSkip }: {
  entry: DraftEntry; schwelle: number; onAdd: (schmerz: number) => void; onRemoveLast: () => void; onFinish: () => void; onSkip: () => void;
}) {
  const [frage, setFrage] = useState(false);
  const werte = entry.sets.map((s) => Number(s.werte?.schmerz ?? 0));
  const zuViel = werte.length > 0 && werte[werte.length - 1] >= schwelle;
  return (
    <div className="stack" style={{ gap: 14, flex: 1 }}>
      <section className="card stack" style={{ alignItems: 'center', gap: 4 }}>
        <span className="display" style={{ fontWeight: 800, fontSize: 56, lineHeight: 1 }}>{werte.length}</span>
        <span className="muted">{werte.length === 1 ? 'Route geschafft' : 'Routen geschafft'}</span>
      </section>

      {frage ? (
        <section className="card stack" style={{ gap: 10 }}>
          <h2 style={{ fontSize: 20 }}>Wie stark ist der Rückenschmerz gerade?</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
            {Array.from({ length: 11 }, (_, n) => (
              <button key={n} className="chip" style={{ height: 52, padding: 0 }} aria-label={`Schmerz ${n}`} onClick={() => { onAdd(n); setFrage(false); }}>{n}</button>
            ))}
          </div>
          <button className="btn ghost" onClick={() => setFrage(false)}>Abbrechen</button>
        </section>
      ) : (
        <button className="btn" onClick={() => setFrage(true)}>Route geschafft</button>
      )}

      {zuViel && <p className="notice warn" role="status">Der Rücken meldet sich deutlich. Hör für heute lieber auf – das ist eine gute Entscheidung, keine Niederlage.</p>}

      {werte.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          {werte.map((w, i) => (
            <div key={i} className="spread small" style={{ padding: '4px 4px' }}>
              <span>Route {i + 1}</span>
              <span className="muted">Schmerz {w}</span>
            </div>
          ))}
          <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={onRemoveLast}>Letzte Route entfernen</button>
        </div>
      )}

      <div className="stack" style={{ marginTop: 'auto' }}>
        <button className="btn secondary" disabled={werte.length === 0} onClick={onFinish}>Fertig mit Klettern</button>
        {werte.length === 0 && <button className="btn ghost" onClick={onSkip}>Heute nicht klettern</button>}
      </div>
    </div>
  );
}

function LetztesMal({ gefuehl }: { gefuehl: Gefuehl | undefined }) {
  if (!gefuehl) return null;
  const text = { leicht: 'Letztes Mal leicht – heute etwas mehr?', passt: 'Letztes Mal: passte gut.', hart: 'Letztes Mal hart – Last halten, sauber bleiben.' }[gefuehl];
  return <p className="small" style={{ marginTop: 4, color: 'var(--orange-dark)', fontWeight: 600 }}>{text}</p>;
}

function PausedHint({ unit, exById }: { unit: Unit; exById: (id: string) => Exercise | undefined }) {
  const paused = unit.items
    .map((i) => exById(i.exerciseId))
    .filter((e): e is Exercise => !!e && e.pausiert);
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
  if (p.typ === 'auswahl') {
    return (
      <div className="spread">
        <span className="label">{p.name}</span>
        <span className="row" style={{ gap: 6 }}>
          {(p.optionen ?? []).map((o) => (
            <button key={o} className="chip" style={{ minHeight: 38, fontSize: 14 }} aria-pressed={value === o} onClick={() => onChange(value === o ? undefined : o)}>{o}</button>
          ))}
        </span>
      </div>
    );
  }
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
              ) : p.typ === 'auswahl' ? (
                <select className="num-input" style={{ width: 110 }} aria-label={`Satz ${n} ${p.name}`} value={typeof v === 'string' ? v : ''}
                  onChange={(e) => onChange(withSetValue(set, p.id, e.target.value))}>
                  <option value="">–</option>
                  {(p.optionen ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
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

function useNow(active: boolean, ms = 200): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [active, ms]);
  return now;
}

/** Pause zwischen zwei Sätzen mit Countdown. */
function SatzPause({ until, onEnd }: { until: number; onEnd: () => void }) {
  const now = useNow(true, 250);
  const rest = Math.max(0, Math.ceil((until - now) / 1000));
  const ended = useRef(false);
  const lastRest = useRef(-1);
  useEffect(() => {
    if (rest !== lastRest.current && rest <= 3 && rest > 0) beepTick();
    lastRest.current = rest;
    if (rest === 0 && !ended.current) {
      ended.current = true;
      beepGo();
      onEnd();
    }
  }, [rest, onEnd]);
  return (
    <section className="card stack" style={{ alignItems: 'center', gap: 8 }} role="timer" aria-label={`Pause, noch ${rest} Sekunden`}>
      <span className="label">Pause</span>
      <span className="display" style={{ fontWeight: 800, fontSize: 46, lineHeight: 1 }}>{formatDuration(rest)}</span>
      <button className="btn ghost small" onClick={onEnd}>Pause überspringen</button>
    </section>
  );
}

type Segment = { kind: 'vor' | 'halten' | 'pause' | 'wechsel'; dur: number; rep: number; side: number };

function buildSegments(reps: number, hold: number, pause: number, sides: number): Segment[] {
  const segs: Segment[] = [{ kind: 'vor', dur: 3, rep: 0, side: 0 }];
  for (let side = 0; side < sides; side++) {
    for (let rep = 0; rep < reps; rep++) {
      segs.push({ kind: 'halten', dur: hold, rep, side });
      if (rep < reps - 1 && pause > 0) segs.push({ kind: 'pause', dur: pause, rep, side });
    }
    if (side < sides - 1) segs.push({ kind: 'wechsel', dur: 8, rep: reps - 1, side });
  }
  return segs;
}

/** Geführter Timer: zählt Halten und Pause automatisch, Wiederholung für Wiederholung. */
function GuidedTimer({ reps, hold, pause, sides, onDone }: { reps: number; hold: number; pause: number; sides: number; onDone: (reps?: number) => void }) {
  const segs = buildSegments(Math.max(1, reps), hold, pause, sides);
  const total = segs.reduce((a, s) => a + s.dur, 0);
  const [acc, setAcc] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [started, setStarted] = useState(false);
  const now = useNow(startedAt !== null);
  const elapsed = acc + (startedAt !== null ? now - startedAt : 0) / 1000;

  let idx = 0;
  let segStart = 0;
  while (idx < segs.length && elapsed >= segStart + segs[idx].dur) {
    segStart += segs[idx].dur;
    idx++;
  }
  const fertig = idx >= segs.length;
  const seg = segs[Math.min(idx, segs.length - 1)];
  const rest = fertig ? 0 : Math.max(0, Math.ceil(segStart + seg.dur - elapsed));
  const lastIdx = useRef(-1);
  const lastRest = useRef(-1);

  useEffect(() => {
    if (!started) return;
    if (idx !== lastIdx.current) {
      lastIdx.current = idx;
      if (fertig) {
        beepDone();
        onDone(reps);
        return;
      }
      if (seg.kind === 'halten') beepGo();
      else if (seg.kind !== 'vor') beepRest();
    }
    if (!fertig && seg.kind !== 'halten' && rest !== lastRest.current && rest <= 3 && rest > 0) beepTick();
    lastRest.current = rest;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, rest, started]);

  const laeuft = startedAt !== null;
  const pauseToggle = () => {
    if (laeuft) {
      setAcc(elapsed);
      setStartedAt(null);
    } else {
      setStartedAt(Date.now());
    }
  };
  const abgeschlosseneWdh = segs.slice(0, idx).filter((s) => s.kind === 'halten' && s.side === sides - 1).length;

  const label = { vor: 'Gleich geht’s los', halten: 'Halten', pause: 'Pause', wechsel: 'Seite wechseln' }[seg.kind];
  const farbe = seg.kind === 'halten' ? 'var(--orange)' : 'var(--soft)';

  if (!started) {
    return (
      <div className="stack" style={{ alignItems: 'center', gap: 12 }}>
        <p className="muted small" style={{ textAlign: 'center' }}>
          Der Timer zählt {reps > 1 ? `${reps} × ${hold} s Halten mit ${pause} s Pause` : `${hold} s`}{sides > 1 ? ' je Seite' : ''} und piept bei jedem Wechsel.
        </p>
        <button className="btn secondary" onClick={() => { unlockAudio(); setStarted(true); setStartedAt(Date.now()); }}>
          <Icon name="play" size={20} /> Satz starten
        </button>
      </div>
    );
  }

  return (
    <div className="stack" style={{ alignItems: 'center', gap: 12 }}>
      <Ring value={fertig ? total : elapsed - segStart} max={fertig ? total : seg.dur} size={196} stroke={14} label={`${label}, noch ${rest} Sekunden`}>
        <span style={{ fontWeight: 700, fontSize: 18, color: farbe }}>{fertig ? 'Satz geschafft!' : label}</span>
        <span className="display" style={{ fontWeight: 800, fontSize: 52, lineHeight: 1 }}>{rest}</span>
        <span className="muted" style={{ fontSize: 14, marginTop: 4 }}>
          {reps > 1 ? `Wdh ${Math.min(seg.rep + 1, reps)} von ${reps}` : ''}{reps > 1 && sides > 1 ? ' · ' : ''}{sides > 1 ? `Seite ${seg.side + 1} von ${sides}` : ''}
        </span>
      </Ring>
      {!fertig && (
        <div className="row" style={{ gap: 8, width: '100%' }}>
          <button className="btn secondary" style={{ flex: 1 }} onClick={pauseToggle}>
            <Icon name={laeuft ? 'pause' : 'play'} size={20} /> {laeuft ? 'Anhalten' : 'Weiter'}
          </button>
          <button className="btn dark" style={{ flex: 1 }} onClick={() => onDone(Math.max(1, abgeschlosseneWdh))}>Satz beenden</button>
        </div>
      )}
    </div>
  );
}

function HoldTimer({ target, onStop }: { target: number; onStop: (sec: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const now = useNow(startedAt !== null);
  const beeped = useRef(false);
  const elapsed = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;

  useEffect(() => {
    if (startedAt && elapsed >= target && !beeped.current) {
      beeped.current = true;
      beepDone();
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
        <button className="btn secondary" onClick={() => { unlockAudio(); setStartedAt(Date.now()); }}>
          <Icon name="play" size={20} /> Timer starten
        </button>
      )}
    </div>
  );
}

function Summary({ unit, result, draft, gewinn }: { unit: Unit; result: SaveResult | 'empty' | null; draft: Draft; gewinn: { punkte: Punkte; vorher: Punkte } | null }) {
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
          <p className="muted" style={{ textAlign: 'center', fontSize: 16 }}>{unit.name} · {minutes} Min.{draft.mode === 'zirkel' ? ' · Zirkel' : ''}</p>
          {gewinn && <PunkteGewinn {...gewinn} />}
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

function useCountUp(ziel: number, ms = 1100): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      setV(ziel * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ziel, ms]);
  return v;
}

/** Gesammelte Punkte mit Hochzählen und Level-Balken. */
function PunkteGewinn({ punkte, vorher }: { punkte: Punkte; vorher: Punkte }) {
  const arten = PUNKTE_ARTEN.filter((a) => punkte[a] > 0);
  if (arten.length === 0) return null;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {arten.map((a) => <PunkteZeile key={a} art={a} plus={punkte[a]} vorher={vorher[a]} />)}
    </div>
  );
}

function PunkteZeile({ art, plus, vorher }: { art: (typeof PUNKTE_ARTEN)[number]; plus: number; vorher: number }) {
  const v = useCountUp(plus);
  const jetzt = vorher + v;
  const info = levelInfo(jetzt);
  const aufstieg = levelInfo(vorher + plus).level > levelInfo(vorher).level;
  return (
    <section className="card stack" style={{ gap: 8, padding: '14px 16px' }}>
      <div className="spread">
        <span className="row" style={{ gap: 8, color: PUNKTE_FARBE[art], fontWeight: 700 }}>
          <span className="punkte-icon" style={{ background: PUNKTE_HELL[art] }}><Icon name={PUNKTE_ICON[art]} size={20} stroke={2.4} /></span>
          {PUNKTE_NAME[art]}
        </span>
        <span className="display" style={{ fontWeight: 800, fontSize: 28, color: PUNKTE_FARBE[art] }}>+{fmtPunkte(Math.round(v * 2) / 2)}</span>
      </div>
      <div className="spread small muted">
        <span style={{ fontWeight: 700, color: 'var(--ink)' }}>Level {info.level}{aufstieg && v >= plus ? ' – aufgestiegen!' : ''}</span>
        <span>noch {fmtPunkte(Math.ceil(info.bisNaechstes * 2) / 2)} bis Level {info.level + 1}</span>
      </div>
      <span className="bar"><span style={{ width: `${(info.imLevel / info.spanne) * 100}%`, background: PUNKTE_FARBE[art], transition: 'none' }} /></span>
    </section>
  );
}
