import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { IntensitaetBalken } from '../components/Intensitaet';
import { NumField, Ring, Segmente } from '../components/ui';
import { beepDone, beepGo, beepRest, beepTick, unlockAudio } from '../components/sound';
import { exerciseParams, getSetValue, setParams, withSetValue } from '../logic/params';
import { fingerWarnung, istFingerHart, neuesItem, zielText } from '../logic/plan';
import { berechnePunkte, planPunkte, stundenPunkte, fmtPunkte, gesamtPunkte, sessionPunkte, levelInfo, PUNKTE_ARTEN, PUNKTE_FARBE, PUNKTE_HELL, PUNKTE_ICON, PUNKTE_NAME } from '../logic/points';
import { ABSCHLUSS } from '../seed';
import { V } from '../variant';
import {
  type Exercise, type Gefuehl, type ParamDef, type ParamWert, type Punkte, type Session, type SessionEintrag, type Settings, type Unit, type UnitItem
} from '../types';
import { formatDuration } from '../logic/dates';
import { saveSession, type SaveResult } from '../logic/engine';
import { KategorieText } from '../components/Punkte';
import { UebungWahl } from '../components/UebungWahl';
import { clearDraft, freiesTraining, FREI, loadDraft, offenerDraft, saveDraft, type Draft, type DraftEntry, type DraftSet } from './training-draft';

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
  const unit = unitId === FREI ? freiesTraining() : data.unit;
  if (!unit) return <Missing />;
  return <Trainer {...data} unit={unit} />;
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

const frischerEintrag = (item: UnitItem, ex: Exercise, last: SessionEintrag | undefined): DraftEntry =>
  ({ exerciseId: ex.id, sets: initialSets(item, ex, last), werte: { ...(last?.werte ?? {}) } });

function newDraft(unit: Unit, exercises: Exercise[], sessions: Session[]): Draft {
  const entries: Draft['entries'] = {};
  unit.items.forEach((item, i) => {
    const ex = exercises.find((e) => e.id === item.exerciseId);
    if (ex) entries[i] = frischerEintrag(item, ex, lastEntry(ex.id, sessions));
  });
  return { unitId: unit.id, startedAt: Date.now(), items: unit.items, current: 0, round: 0, mode: 'normal', phase: unit.id === FREI ? 'weiter' : 'start', entries };
}

/** Ein gespeichertes Training wieder öffnen, um daran weiterzumachen. Ohne `unit` (frei oder gelöscht) zählen nur seine Übungen. */
export function fortsetzenDraft(s: Session, unit: Unit | undefined, units: Unit[], exercises: Exercise[], sessions: Session[]): Draft {
  const rest = [...s.eintraege];
  const andere = sessions.filter((x) => x.id !== s.id);
  const items: UnitItem[] = [...(unit?.items ?? [])];
  const entries: Draft['entries'] = {};
  const uebernehmen = (i: number, ex: Exercise, alt: SessionEintrag) => {
    const done: DraftSet[] = alt.saetze.map((x) => ({ ...x, done: true }));
    const fertig = ex.messart === 'routen' || done.length >= items[i].saetze;
    entries[i] = {
      exerciseId: ex.id, sets: [...done, ...initialSets(items[i], ex, alt).slice(done.length)], werte: { ...(alt.werte ?? {}) },
      ...(alt.minuten !== undefined ? { minuten: alt.minuten } : {}),
      ...(alt.gefuehl ? { gefuehl: alt.gefuehl } : {}),
      ...(alt.schmerzWert !== undefined ? { schmerzWert: alt.schmerzWert } : {}),
      ...(fertig ? { feedback: alt.schmerzVeraenderung ?? 'gleich' } : {})
    };
  };
  items.forEach((item, i) => {
    const ex = exercises.find((e) => e.id === item.exerciseId);
    if (!ex) return;
    const k = rest.findIndex((e) => e.exerciseId === item.exerciseId);
    if (k >= 0) uebernehmen(i, ex, rest.splice(k, 1)[0]);
    else entries[i] = frischerEintrag(item, ex, lastEntry(ex.id, andere));
  });
  // Unterwegs ergänzte Übungen gehören mit dazu
  const extra = rest.filter((alt) => {
    const ex = exercises.find((e) => e.id === alt.exerciseId);
    if (!ex) return true;
    items.push(neuesItem(ex, units, alt));
    uebernehmen(items.length - 1, ex, alt);
    return false;
  });
  const idx = items.map((_, i) => i).filter((i) => entries[i]);
  const offen = idx.find((i) => !entries[i].feedback);
  return {
    unitId: unit?.id ?? FREI, startedAt: Date.now(), items, current: offen ?? idx[0] ?? 0, round: 0,
    mode: 'normal', phase: offen === undefined ? 'weiter' : 'sets', entries, sessionId: s.id, datum: s.datum, dauerVorher: s.dauer, extra
  };
}

/** Dasselbe Training noch einmal von vorn, mit genau den Übungen von damals. */
export function wiederholenDraft(s: Session, unit: Unit | undefined, units: Unit[], exercises: Exercise[], sessions: Session[]): Draft {
  const items = s.eintraege.flatMap((e) => {
    const ex = exercises.find((x) => x.id === e.exerciseId);
    if (!ex) return [];
    return [{ ...(unit?.items.find((i) => i.exerciseId === ex.id) ?? neuesItem(ex, units, e)), saetze: ex.messart === 'routen' ? 0 : Math.max(1, e.saetze.length) }];
  });
  const d = newDraft({ ...(unit ?? freiesTraining()), items }, exercises, sessions);
  return uhrStarten({ ...d, phase: items.length ? 'sets' : 'weiter' }, exercises);
}

/** Startet die Uhr der aktuellen Übung, wenn sie nach Zeit zählt. Es läuft immer nur eine. */
function uhrStarten(d: Draft, exercises: Exercise[], erneut = false): Draft {
  const e = d.entries[d.current];
  if (!e || e.laeuftSeit || (!erneut && (e.minuten ?? 0) > 0) || !stundenPunkte(exercises.find((x) => x.id === e.exerciseId))) return d;
  Object.values(d.entries).forEach(uhrAnhalten);
  e.laeuftSeit = Date.now();
  return d;
}

function uhrAnhalten(e: DraftEntry): void {
  if (!e.laeuftSeit) return;
  e.minuten = minutenVon(e, Date.now());
  delete e.laeuftSeit;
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
  return Object.values(d.entries).some((e) => !e.skipped && !e.entfernt && (e.sets.some((s) => s.done) || minutenVon(e, Date.now()) >= 0.5));
}

function Trainer({ unit, units, exercises, sessions, settings }: Data & { unit: Unit }) {
  const app = useApp();
  const exById = (id: string) => exercises.find((e) => e.id === id);

  const [draft, setDraft] = useState<Draft>(() => {
    const d = loadDraft();
    if (d && d.unitId === unit.id && d.phase !== 'start') return { ...d, items: d.items ?? unit.items };
    return newDraft(unit, exercises, sessions);
  });
  const items = draft.items ?? unit.items;
  const frei = unit.id === FREI;
  const isActive = (i: number) => {
    const e = draft.entries[i];
    const ex = e && exById(e.exerciseId);
    return !!ex && !ex.pausiert && !e.entfernt;
  };
  const activeIdx = items.map((_, i) => i).filter(isActive);
  /** Übungsauswahl ist über dem Training geöffnet */
  const [wahl, setWahl] = useState(false);
  const wahlRef = useRef(false);
  wahlRef.current = wahl;
  const [entfernen, setEntfernen] = useState(false);
  const [sessionId] = useState(() => draft.sessionId ?? newId());

  const [confirmExit, setConfirmExit] = useState(false);
  const [result, setResult] = useState<SaveResult | 'empty' | null>(null);
  const [gewinn, setGewinn] = useState<{ punkte: Punkte; vorher: Punkte } | null>(null);
  const [satzPause, setSatzPause] = useState<number | null>(null);
  const saving = useRef(false);
  const wischStart = useRef<{ x: number; y: number } | null>(null);
  const phaseRef = useRef(draft.phase);
  phaseRef.current = draft.phase;
  const leer = activeIdx.length === 0;
  const leerRef = useRef(leer);
  leerRef.current = leer;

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
      if (wahlRef.current) { setWahl(false); return true; }
      if (phaseRef.current === 'start' || phaseRef.current === 'summary') return false;
      if (leerRef.current) { clearDraft(); return false; }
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
      const offen = (i: number) => !d.entries[i].skipped && !d.entries[i].feedback && !d.entries[i].entfernt;
      const nextIdx = activeIdx.slice(k + 1).find(offen) ?? activeIdx.slice(0, k).find(offen);
      if (nextIdx !== undefined) {
        d.current = nextIdx;
        d.phase = 'sets';
        return uhrStarten(d, exercises);
      }
    }
    // Frei: weiter aussuchen statt automatisch beenden; ebenso, wenn noch gar nichts gemacht wurde
    d.phase = frei || !hasDone(d) ? 'weiter' : unit.abschluss ? 'abschluss' : 'summary';
    return d;
  };

  /** Übung abschließen: Gefühl antippen genügt, dann geht es direkt weiter. */
  const abschliessen = (gefuehl: Gefuehl) => {
    setSatzPause(null);
    update((d) => {
      const e = d.entries[d.current];
      uhrAnhalten(e);
      e.gefuehl = gefuehl;
      e.feedback = 'gleich';
      return advance(d);
    });
    window.scrollTo(0, 0);
  };

  /** Übung dazunehmen und gleich damit anfangen. */
  const dazu = (ex: Exercise) => {
    const last = lastEntry(ex.id, sessions);
    const item = neuesItem(ex, units, last);
    unlockAudio();
    setSatzPause(null);
    setWahl(false);
    update((d) => {
      const liste = d.items ?? unit.items;
      if (Object.keys(d.entries).length === 0) d.startedAt = Date.now();
      d.items = [...liste, item];
      d.entries[liste.length] = frischerEintrag(item, ex, last);
      d.current = liste.length;
      d.round = 0;
      d.phase = 'sets';
      return uhrStarten(d, [...exercises, ex]);
    });
    window.scrollTo(0, 0);
  };

  /** Übung aus dem Training nehmen (auch für das spätere Speichern). */
  const raus = () => {
    setSatzPause(null);
    setEntfernen(false);
    update((d) => {
      const e = d.entries[d.current];
      uhrAnhalten(e);
      e.entfernt = true;
      return advance(d);
    });
    window.scrollTo(0, 0);
  };

  /** Satz anhängen oder den letzten offenen wegnehmen. */
  const satzAnzahl = (mehr: boolean) => update((d) => {
    const e = d.entries[d.current];
    if (mehr) e.sets.push({ ...(e.sets[e.sets.length - 1] ?? {}), done: false });
    else if (e.sets.length > 1 && !e.sets[e.sets.length - 1].done) e.sets.pop();
    d.items = (d.items ?? unit.items).map((it, i) => (i === d.current ? { ...it, saetze: e.sets.length } : it));
    return d;
  });

  const beenden = () => {
    if (hasDone(draft)) { update((d) => ({ ...d, phase: unit.abschluss ? 'abschluss' : 'summary' })); window.scrollTo(0, 0); }
    else { clearDraft(); app.pop(); }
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
      if (!e || e.skipped || e.entfernt || (done.length === 0 && minuten === 0)) continue;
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
      id: sessionId,
      datum: draft.datum ?? new Date().toISOString(),
      unitId: unit.id,
      ...(frei ? { unitName: sessions.find((x) => x.id === draft.sessionId)?.unitName ?? unit.name } : {}),
      finger: eintraege.some((e) => istFingerHart(exById(e.exerciseId))),
      eintraege,
      // Nachgetragene Session-Zeit kann länger sein als die gemessene
      dauer: Math.max((draft.dauerVorher ?? 0) + Math.round((Date.now() - draft.startedAt) / 1000), 60 * eintraege.reduce((sum, e) => sum + (e.minuten ?? 0), 0)),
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
            return uhrStarten(d, exercises);
          });
          window.scrollTo(0, 0);
        }} />
    );
  }

  if (draft.phase === 'summary') return <Summary unit={unit} units={units} exercises={exercises} sessionId={sessionId} result={result} draft={draft} gewinn={gewinn} />;

  if (draft.phase === 'abschluss' && unit.abschluss) {
    return (
      <AbschlussView id={unit.abschluss} settings={settings} checked={draft.abschluss ?? {}}
        onToggle={(id) => update((d) => { d.abschluss = { ...(d.abschluss ?? {}), [id]: !d.abschluss?.[id] }; return d; })}
        onDone={() => update((d) => ({ ...d, phase: 'summary' }))} />
    );
  }

  /** Frei zu einer anderen Übung springen. */
  const springe = (i: number) => {
    if (i === draft.current && draft.phase === 'sets' && !wahl) return;
    setSatzPause(null);
    setWahl(false);
    setEntfernen(false);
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

  const beendenDialog = confirmExit && (
    <div className="celebrate-backdrop" onClick={() => setConfirmExit(false)}>
      <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="exit-title" onClick={(e) => e.stopPropagation()} style={{ animation: 'none' }}>
        <h2 id="exit-title">Training beenden?</h2>
        {hasDone(draft) && <button className="btn" onClick={beenden}>Beenden und speichern</button>}
        <button className="btn secondary" onClick={() => { saveDraft(draft); app.pop(); }}>Später weitermachen</button>
        <button className="btn ghost" onClick={() => { clearDraft(); app.pop(); }}>{draft.sessionId ? 'Neue Sätze verwerfen' : 'Training verwerfen'}</button>
      </div>
    </div>
  );

  const leiste = activeIdx.length > 0 && (
    <div className="row" style={{ gap: 8 }}>
      <div className="row chip-scroll" style={{ gap: 8, flex: 1, minWidth: 0, marginRight: 0, paddingRight: 0 }} role="group" aria-label="Zu Übung springen">
        {activeIdx.map((i, k) => {
          const e = draft.entries[i];
          const n = e.sets.filter((x) => x.done).length;
          const aktuell = i === draft.current && draft.phase !== 'weiter' && !wahl;
          return (
            <button key={i} className="chip" aria-pressed={aktuell} onClick={() => springe(i)}
              ref={aktuell ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'center' }) : undefined}
              style={{ minHeight: 40, fontSize: 13, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 6, flex: 'none', opacity: e.skipped && !aktuell ? 0.5 : 1 }}>
              {e.feedback ? <Icon name="check" size={14} stroke={3} /> : <span style={{ fontWeight: 800 }}>{k + 1}</span>}
              <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>{exById(e.exerciseId)?.name}</span>
              {e.sets.length > 0 && !e.feedback && <span style={{ opacity: 0.7 }}>{n}/{e.sets.length}</span>}
            </button>
          );
        })}
      </div>
      {!wahl && draft.phase !== 'weiter' && (
        <button className="icon-btn" style={{ width: 40, height: 40, borderRadius: 14, color: 'var(--orange)' }} aria-label="Übung hinzufügen" onClick={() => { setWahl(true); window.scrollTo(0, 0); }}><Icon name="plus" size={20} stroke={2.6} /></button>
      )}
    </div>
  );

  if (wahl || draft.phase === 'weiter') {
    return (
      <div className="screen">
        <div className="row">
          <button className="icon-btn" aria-label={wahl ? 'Zurück zur Übung' : 'Training beenden'}
            onClick={() => { if (wahl) setWahl(false); else if (leer) { clearDraft(); app.pop(); } else setConfirmExit(true); }}>
            <Icon name={wahl ? 'back' : 'close'} size={20} stroke={2.5} />
          </button>
          <h2>{wahl ? 'Übung hinzufügen' : leer ? 'Womit fängst du an?' : 'Was kommt als Nächstes?'}</h2>
        </div>
        {leiste}
        <UebungWahl exercises={exercises} sessions={sessions} ohne={activeIdx.map((i) => draft.entries[i].exerciseId)} onPick={dazu} />
        {!wahl && hasDone(draft) && <div className="unten-fest"><button className="btn secondary" onClick={beenden}>Training beenden</button></div>}
        {beendenDialog}
      </div>
    );
  }

  const variant = items[draft.current];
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
  const hatZeit = isRouten && minutenVon(entry, Date.now()) >= 0.5;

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

  /** Wischen: links = nächste Übung, rechts = vorige. */
  const wischen = {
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

  /** Heute auslassen; im Zirkel nach begonnenen Sätzen erst das Gefühl abfragen. */
  const skip = () => {
    setEntfernen(false);
    update((d) => {
      if (doneCount > 0) return { ...d, phase: 'feedback' };
      const e = d.entries[d.current];
      uhrAnhalten(e);
      e.skipped = true;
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
                <span key={i} style={{ background: (!!draft.entries[i].feedback || draft.entries[i].skipped) ? 'var(--orange)' : k === pos ? 'var(--accent-2)' : undefined }} />
              ))}
            </div>
          )}
        </div>
      </div>

      {leiste}

      <div>
        <span className="row" style={{ gap: 10 }}>
          <KategorieText kategorie={ex.kategorie} />
          <IntensitaetBalken wert={ex.intensitaet} />
        </span>
        <h1 style={{ marginTop: 8, fontSize: 32 }}>{ex.name}</h1>
        <p className="muted" style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>{zielText(variant, ex)}</p>
        <LetztesMal gefuehl={lastEntry(ex.id, sessions)?.gefuehl} />
        {ex.beschreibung && <details style={{ marginTop: 6 }}>
          <summary className="muted" style={{ fontSize: 15, cursor: 'pointer', minHeight: 32 }}>So geht’s</summary>
          <p style={{ fontSize: 15, lineHeight: 1.5, marginTop: 6 }}>{ex.beschreibung}</p>
        </details>}
      </div>

      {draft.phase === 'sets' && isRouten && stundenPunkte(ex) && (
        <ZeitKarte entry={entry} ex={ex}
          onStart={() => update((d) => uhrStarten(d, exercises, true))}
          onStop={() => update((d) => { uhrAnhalten(d.entries[d.current]); return d; })}
          onAendern={(delta) => update((d) => { const e = d.entries[d.current]; const jetzt = Date.now(); e.minuten = Math.max(0, minutenVon(e, jetzt) + delta); if (e.laeuftSeit) e.laeuftSeit = jetzt; return d; })} />
      )}

      {draft.phase === 'sets' && isRouten && (
        <GradView entry={entry} ex={ex}
          onAdd={(werte) => update((d) => { d.entries[d.current].sets.push({ done: true, werte }); return d; })}
          onRemoveLast={() => update((d) => { d.entries[d.current].sets.pop(); return d; })} />
      )}

      {draft.phase === 'sets' && !isRouten && (
        <>
          <EinmalWerte key={draft.current} params={exerciseParams(ex)} werte={entry.werte ?? {}} onChange={(id, v) => update((d) => {
            const werte = { ...(d.entries[d.current].werte ?? {}) };
            if (v === undefined || v === '') delete werte[id];
            else werte[id] = v;
            d.entries[d.current].werte = werte;
            return d;
          })} />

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

          {!zirkel && (
            <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
              <button className="chip klein" disabled={entry.sets.length <= 1 || entry.sets[entry.sets.length - 1].done} onClick={() => satzAnzahl(false)}>− Satz</button>
              <button className="chip klein" onClick={() => satzAnzahl(true)}>+ Satz</button>
            </div>
          )}

          <PausedHint unit={{ ...unit, items }} exById={exById} />

          {zirkel && (
            <div className="stack unten-fest" style={{ gap: 6 }}>
              {next && <span className="small muted">Als Nächstes: {next}</span>}
              <button className="btn" onClick={zirkelWeiter}>{entry.sets[draft.round]?.done ? 'Weiter' : 'Satz geschafft'}</button>
              <button className="btn ghost" onClick={skip}>{doneCount > 0 ? 'Übung für heute beenden' : 'Übung überspringen'}</button>
            </div>
          )}
        </>
      )}

      {(draft.phase === 'feedback' || !zirkel) && (
        <div className="unten-fest">
          {draft.phase === 'feedback' || doneCount > 0 || hatZeit ? (
            <WieLiefs fertig={isRouten || doneCount === entry.sets.length} onWahl={abschliessen}
              text={[!isRouten && doneCount < entry.sets.length ? `${doneCount} von ${entry.sets.length} Sätzen` : '', next ? `weiter: ${next}` : frei ? '' : 'danach ist das Training fertig'].filter(Boolean).join(' · ')} />
          ) : entfernen ? (
            <div className="grid2">
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setEntfernen(false)}>Behalten</button>
              <button className="btn small dark" style={{ width: '100%' }} onClick={raus}>Rausnehmen</button>
            </div>
          ) : (
            <div className={frei ? undefined : 'grid2'}>
              {!frei && <button className="btn small secondary" style={{ width: '100%' }} onClick={skip}>Heute auslassen</button>}
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => (frei ? raus() : setEntfernen(true))}>Rausnehmen</button>
            </div>
          )}
        </div>
      )}

      {beendenDialog}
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
  const offenId = offenerDraft()?.unitId;
  const anderes = offenId && offenId !== unit.id ? units.find((u) => u.id === offenId) : undefined;

  return (
    <div className="screen">
      <div className="row">
        <button className="icon-btn" aria-label="Zurück" onClick={app.pop}>
          <Icon name="back" size={20} stroke={2.5} />
        </button>
        <span className="small muted" style={{ fontWeight: 600 }}>{unit.dauerMin ? `ca. ${unit.dauerMin} min` : 'Training'}</span>
      </div>
      <h1>{unit.name}</h1>

      <>
          <PunkteVorschau punkte={planPunkte(unit.items.filter((_, i) => activeIdx.includes(i)), unit.items.map((it) => exById(it.exerciseId)).filter((e): e is Exercise => !!e))} />
          {unit.hinweis && <p className="notice peach">{unit.hinweis}</p>}
          {finger && <p className="notice warn" role="status">{finger}</p>}
          {anderes && <p className="notice warn" role="status">„{anderes.name}“ ist noch offen und wird verworfen, wenn du hier startest.</p>}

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

          <details className="card klapp">
            <summary>Grundregeln</summary>
            <ul className="stack" style={{ gap: 8, paddingLeft: 18, marginTop: 8, fontSize: 15, lineHeight: 1.45 }}>
              {[...V.grundregeln, ...(V.regelAbsteigen && !unit.items.some((i) => exById(i.exerciseId)?.messart === 'routen') ? [V.regelAbsteigen] : [])].map((r) => <li key={r}>{r}</li>)}
            </ul>
          </details>

          {!unit.keinZirkel && (
            <Segmente label="Ablauf" wert={mode} onChange={setMode} optionen={[{ id: 'normal', name: 'Übung für Übung' }, { id: 'zirkel', name: 'Als Zirkel' }]} />
          )}

          <div className="stack unten-fest">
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
      </span>
    </section>
  );
}

/** Ein Tap schließt die Übung ab: wie schwer war es? */
function WieLiefs({ text, fertig, onWahl }: { text: string; fertig: boolean; onWahl: (g: Gefuehl) => void }) {
  return (
    <div className="stack" style={{ gap: 8 }} role="group" aria-label="Wie lief’s?">
      <span className="small muted" style={{ textAlign: 'center' }}><b style={{ color: 'var(--ink)' }}>Wie lief’s?</b>{text ? ` ${text}` : ''}</span>
      <div className="grid3" style={{ gap: 8 }}>
        {([['leicht', 'Leicht'], ['passt', 'Passt'], ['hart', 'Hart']] as const).map(([k, label]) => (
          <button key={k} className={fertig ? 'btn' : 'btn secondary'} style={{ padding: 0, minHeight: 56 }} onClick={() => onWahl(k)}>{label}</button>
        ))}
      </div>
    </div>
  );
}

/** Werte, die einmal pro Übung gelten. Auswahlen sofort sichtbar, der Rest eingeklappt mit kurzer Zusammenfassung. */
function EinmalWerte({ params, werte, onChange }: { params: ParamDef[]; werte: Record<string, ParamWert>; onChange: (id: string, v: ParamWert | undefined) => void }) {
  const auswahl = params.filter((p) => p.typ === 'auswahl');
  const rest = params.filter((p) => p.typ !== 'auswahl');
  const kurz = rest.filter((p) => werte[p.id] !== undefined).map((p) => `${String(werte[p.id]).replace('.', ',')}${p.einheit ? ` ${p.einheit}` : ''}`).join(' · ');
  return (
    <>
      {auswahl.map((p) => <ParamInput key={p.id} p={p} value={werte[p.id]} onChange={(v) => onChange(p.id, v)} />)}
      {rest.length > 0 && (
        <details className="card klapp">
          <summary><span className="kuerzen">{rest.map((p) => p.name).join(', ')}{kurz && <span className="muted" style={{ fontWeight: 500 }}> · {kurz}</span>}</span></summary>
          <div className="stack" style={{ paddingTop: 10 }}>{rest.map((p) => <ParamInput key={p.id} p={p} value={werte[p.id]} onChange={(v) => onChange(p.id, v)} />)}</div>
        </details>
      )}
    </>
  );
}

/** Boulder bzw. Routen mit Grad und Top/Versuch eintragen – freiwillig, deshalb eingeklappt. */
function GradView({ entry, ex, onAdd, onRemoveLast }: { entry: DraftEntry; ex: Exercise; onAdd: (werte: Record<string, ParamWert>) => void; onRemoveLast: () => void }) {
  const skala = V.routen.skala?.(ex.name) ?? [];
  const route = /route/i.test(ex.name);
  const [top, setTop] = useState(true);
  const [auf, setAuf] = useState(entry.sets.length > 0);
  const tops = entry.sets.filter((s) => s.werte?.top !== 'nein').length;
  const n = entry.sets.length;
  return (
    <section className="card stack" style={{ gap: 12, padding: '12px 16px' }}>
      <button className="blank spread" style={{ width: '100%' }} aria-expanded={auf} onClick={() => setAuf(!auf)}>
        <span style={{ fontWeight: 600 }}>{route ? 'Routen' : 'Boulder'} eintragen <span className="muted" style={{ fontWeight: 500 }}>{n ? `· ${n}, davon ${tops} ${route ? 'durch' : 'Top'}` : '· freiwillig'}</span></span>
        <span className={auf ? 'pfeil auf' : 'pfeil'}><Icon name="chevron" size={16} /></span>
      </button>
      {auf && (
        <>
          <Segmente label="Ergebnis" wert={top ? 'top' : 'versuch'} onChange={(v) => setTop(v === 'top')} optionen={[{ id: 'top', name: route ? 'Durchstieg' : 'Top' }, { id: 'versuch', name: 'Versuch' }]} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
            {skala.map((g) => (
              <button key={g} className="chip" style={{ minHeight: 44, padding: 0, fontSize: 14 }} aria-label={`${g} ${top ? 'Top' : 'Versuch'} eintragen`}
                onClick={() => onAdd({ grad: g, top: top ? 'ja' : 'nein' })}>{g}</button>
            ))}
            <button className="chip" style={{ minHeight: 44, padding: 0, fontSize: 14 }} aria-label="Ohne Grad eintragen" onClick={() => onAdd({ top: top ? 'ja' : 'nein' })}>?</button>
          </div>
          {n > 0 && (
            <div className="spread small">
              <span className="muted">{entry.sets.slice(-6).map((s) => `${s.werte?.grad ?? '?'}${s.werte?.top === 'nein' ? ' ✗' : ''}`).join(' · ')}</span>
              <button className="btn ghost small" onClick={onRemoveLast}>Letzten löschen</button>
            </div>
          )}
        </>
      )}
    </section>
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

function Summary({ unit, units, exercises, sessionId, result, draft, gewinn }: { unit: Unit; units: Unit[]; exercises: Exercise[]; sessionId: string; result: SaveResult | 'empty' | null; draft: Draft; gewinn: { punkte: Punkte; vorher: Punkte } | null }) {
  const app = useApp();
  // Nachgetragene Session-Zeit kann länger sein als die gemessene
  const [minutes] = useState(() => Math.max(1, Math.round((draft.dauerVorher ?? 0) / 60 + (Date.now() - draft.startedAt) / 60000), Math.round(Object.values(draft.entries).reduce((sum, e) => sum + (e.entfernt ? 0 : minutenVon(e, Date.now())), 0))));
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
          <Merken unit={unit} units={units} exercises={exercises} draft={draft} sessionId={sessionId} minuten={minutes} />
          {gewinn && <PunkteGewinn {...gewinn} />}
          {result.paused.map((p) => (
            <p key={p.exercise.id} className="notice warn">
              <b>{p.exercise.name}</b> pausiert, weil sie zuletzt Schmerzen verursacht hat. Du kannst sie jederzeit wieder aktivieren.
            </p>
          ))}
          <div className="unten-fest"><button className="btn" onClick={() => app.setTab('start')}>Fertig</button></div>
        </>
      )}
    </div>
  );
}

/** Nach einem freien oder umgebauten Training: für nächstes Mal speichern. */
function Merken({ unit, units, exercises, draft, sessionId, minuten }: { unit: Unit; units: Unit[]; exercises: Exercise[]; draft: Draft; sessionId: string; minuten: number }) {
  const frei = unit.id === FREI;
  const exById = (id: string) => exercises.find((e) => e.id === id);
  // Frei: was gemacht wurde. Sonst: der Plan ohne rausgenommene und mit ergänzten Übungen.
  const [items] = useState(() => (draft.items ?? unit.items).filter((_, i) => {
    const e = draft.entries[i];
    if (!e) return !frei;
    return !e.entfernt && (!frei || e.sets.some((s) => s.done) || minutenVon(e, Date.now()) >= 0.5);
  }).map((it) => ({ ...it })));
  const [geaendert] = useState(() => frei || items.map((i) => `${i.exerciseId}:${i.saetze}`).join() !== unit.items.map((i) => `${i.exerciseId}:${i.saetze}`).join());
  const [vorschlag] = useState(() => {
    if (!frei) return `${unit.name} (meins)`;
    const p = planPunkte(items.map((i) => (stundenPunkte(exById(i.exerciseId)) ? { ...i, zielMinuten: i.zielMinuten ?? 30 } : i)), exercises);
    const top = PUNKTE_ARTEN.filter((a) => p[a] > 0).sort((a, b) => p[b] - p[a]).slice(0, 2).map((a) => PUNKTE_NAME[a]);
    return top.join(' + ') || 'Mein Training';
  });
  const [name, setName] = useState(vorschlag);
  const [fertig, setFertig] = useState<string | null>(null);
  if (fertig) return <p className="notice peach" role="status">{fertig}</p>;
  if (!geaendert || items.length === 0) return null;

  const neu = async () => {
    const id = newId();
    await db.transaction('rw', [db.units, db.sessions], async () => {
      await db.units.put({
        id, name: name.trim(), vordefiniert: false, gruppe: 'eigene', items, reihenfolge: Math.max(0, ...units.map((u) => u.reihenfolge)) + 1, inRotation: true,
        dauerMin: Math.max(5, Math.round((frei ? minuten : unit.dauerMin ?? minuten) / 5) * 5),
        fingerEinheit: items.some((i) => istFingerHart(exById(i.exerciseId))), keinZirkel: items.some((i) => exById(i.exerciseId)?.messart === 'routen') || unit.keinZirkel
      });
      await db.sessions.update(sessionId, { unitId: id, unitName: undefined });
    });
    setFertig(`„${name.trim()}“ ist gespeichert und liegt bei deinen Favoriten.`);
  };
  if (!frei && !unit.vordefiniert) {
    return (
      <section className="card stack" aria-label="Training speichern">
        <p style={{ fontWeight: 600 }}>Du hast „{unit.name}“ umgebaut.</p>
        <button className="btn secondary" onClick={async () => { await db.units.update(unit.id, { items }); setFertig('Übernommen. Nächstes Mal startet es genau so.'); }}>Für nächstes Mal übernehmen</button>
      </section>
    );
  }
  return (
    <section className="card stack" aria-label="Training speichern">
      <label htmlFor="merken-name" style={{ fontWeight: 600 }}>{frei ? 'Nächstes Mal wieder?' : 'So umgebaut behalten?'}</label>
      <input id="merken-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn secondary" disabled={!name.trim()} onClick={neu}>Als Training speichern</button>
    </section>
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
