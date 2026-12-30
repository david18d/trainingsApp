// Verknüpft Regeln mit der Datenbank: Wochen auswerten, Serie, Erfolge, Pausieren.
import { db, getSettings } from '../db';
import type { Achievement, Exercise, Session, TestErgebnis } from '../types';
import { pbAchievementId, type AchievementContext } from './achievements';
import { V } from '../variant';
import { besterWert, formatTestWert, testBestwerte, testWert } from './tests';
import { planeMitteilungen } from '../mitteilungen';
import { dayKey, daysBetween, weekStart } from './dates';
import { berechnePunkte, gesamtPunkte, levelInfo, PUNKTE_ARTEN, PUNKTE_ICON, PUNKTE_NAME } from './points';
import {
  computeStreak,
  datumAmTag,
  evaluateWeeks,
  formatScore,
  hasPainFreeWeek,
  longestPainLogRun,
  newPersonalBests,
  pauseReason,
  schmerzarmeWochen,
  sessionDay,
  sessionsInWeek,
  wochenNachUmzug
} from './rules';

export interface Celebration {
  titel: string;
  text: string;
  icon: string;
}

export async function buildContext(): Promise<AchievementContext> {
  const [sessions, painLogs, stats, exercises, tests] = await Promise.all([
    db.sessions.toArray(), db.painLogs.toArray(), db.stats.get('main'), db.exercises.toArray(), db.tests.toArray()
  ]);
  const today = dayKey();
  const first = sessions.map(sessionDay).sort()[0];
  const p = gesamtPunkte(sessions, exercises);
  return {
    punkte: p,
    testBest: testBestwerte(V.tests, tests),
    testsGesamt: tests.length,
    schmerzarmeWochen: schmerzarmeWochen(painLogs, today),
    einheitenGesamt: sessions.length,
    besteSerie: stats?.besteSerie ?? 0,
    tagebuchSerie: longestPainLogRun(painLogs),
    schmerzfreieWoche: hasPainFreeWeek(painLogs, today),
    wochenSeitStart: first ? Math.floor(daysBetween(first, today) / 7) : 0
  };
}

async function unlock(a: Omit<Achievement, 'freigeschaltetAm'>): Promise<Achievement | null> {
  if (await db.achievements.get(a.id)) return null;
  const full = { ...a, freigeschaltetAm: new Date().toISOString() };
  await db.achievements.put(full);
  return full;
}

/** Aktualisiert Wochenstatus, Serie, Statistik und Erfolge. Gibt Gründe zum Feiern zurück. */
export async function refresh(): Promise<Celebration[]> {
  const celebrations: Celebration[] = [];
  const today = dayKey();
  const settings = await getSettings();
  const [sessions, painLogs, existing, stats] = await Promise.all([
    db.sessions.toArray(),
    db.painLogs.toArray(),
    db.weekStatus.toArray(),
    db.stats.get('main')
  ]);

  const added = evaluateWeeks({ sessions, painLogs, settings, existing, today });
  if (added.length) await db.weekStatus.bulkPut(added);
  const statuses = [...existing, ...added];

  const currentReached = sessionsInWeek(sessions, weekStart(today)) >= settings.wochenziel;
  const streak = computeStreak(statuses, currentReached);
  const vorherBeste = stats?.besteSerie ?? 0;
  const besteSerie = Math.max(vorherBeste, streak.beste);
  if (streak.aktuell > vorherBeste && vorherBeste > 0) {
    celebrations.push({ titel: 'Neuer Rekord!', text: `${streak.aktuell} Wochen in Folge – deine beste Serie bisher.`, icon: 'trophy' });
    const a = await unlock({ id: 'neue_beste_serie', titel: 'Neuer Serien-Rekord', beschreibung: 'Deine bisher beste Serie übertroffen.', icon: 'trophy' });
    if (a) celebrations.push({ titel: a.titel, text: a.beschreibung, icon: a.icon });
  }
  await db.stats.put({ id: 'main', aktuelleSerie: streak.aktuell, besteSerie, einheitenGesamt: sessions.length });

  const ctx = await buildContext();
  for (const def of V.achievements) {
    if (!def.progress) continue;
    const p = def.progress(ctx);
    if (p.current >= p.target) {
      const a = await unlock({ id: def.id, titel: def.titel, beschreibung: def.beschreibung, icon: def.icon });
      if (a) celebrations.push({ titel: a.titel, text: a.beschreibung, icon: a.icon });
    }
  }
  planeMitteilungen();
  return celebrations;
}

export interface SaveResult {
  celebrations: Celebration[];
  paused: { exercise: Exercise; reason: string }[];
}

export async function saveSession(session: Session): Promise<SaveResult> {
  const settings = await getSettings();
  const [alle, exercises] = await Promise.all([db.sessions.toArray(), db.exercises.toArray()]);
  // Beim Weitertrainieren ersetzt das Training seine alte Fassung
  const previous = alle.filter((s) => s.id !== session.id);
  const celebrations: Celebration[] = [];

  for (const pb of newPersonalBests(session, previous, exercises)) {
    const name = pb.hantel ? `${pb.exercise.name} (${pb.hantel})` : pb.exercise.name;
    const text = `${name}: ${formatScore(pb.score, pb.exercise.messart)}`;
    const a = await unlock({ id: pbAchievementId(pb.exercise.id, pb.hantel), titel: `Bestleistung: ${name}`, beschreibung: text, icon: 'bolt' });
    celebrations.push({ titel: a ? a.titel : 'Neue Bestleistung!', text, icon: 'bolt' });
  }

  // Punkte festhalten und Level-Aufstiege feiern
  const vorher = gesamtPunkte(previous, exercises);
  session.punkte = berechnePunkte(session.eintraege, exercises);
  for (const art of PUNKTE_ARTEN) {
    const alt = levelInfo(vorher[art] ?? 0).level;
    const neu = levelInfo((vorher[art] ?? 0) + (session.punkte[art] ?? 0)).level;
    if (neu > alt) {
      celebrations.push({ titel: `${PUNKTE_NAME[art]}: Level ${neu}!`, text: `Du bist aufgestiegen. Weiter so – jeder Satz zählt.`, icon: PUNKTE_ICON[art] });
    }
  }

  await db.sessions.put(session);

  const all = [...previous, session];
  const paused: SaveResult['paused'] = [];
  for (const entry of session.eintraege) {
    const ex = exercises.find((e) => e.id === entry.exerciseId);
    if (!ex || ex.pausiert) continue;
    const reason = pauseReason(ex.id, all, settings);
    if (reason) {
      await db.exercises.update(ex.id, { pausiert: true, pausiertGrund: reason });
      paused.push({ exercise: ex, reason });
    }
  }

  celebrations.push(...(await refresh()));
  return { celebrations, paused };
}

/** Verschiebt ein gespeichertes Training auf einen anderen Tag; Wochen und Serie ziehen mit. */
export async function verschiebeTraining(session: Session, tag: string): Promise<Session> {
  const neu = { ...session, datum: datumAmTag(session.datum, tag) };
  const settings = await getSettings();
  await db.transaction('rw', [db.sessions, db.weekStatus], async () => {
    const [vorher, existing] = await Promise.all([db.sessions.toArray(), db.weekStatus.toArray()]);
    const nachher = vorher.map((s) => (s.id === neu.id ? neu : s));
    const { put, neuBewerten } = wochenNachUmzug({ vorher, nachher, tage: [sessionDay(session), tag], existing, wochenziel: settings.wochenziel });
    await db.sessions.update(neu.id, { datum: neu.datum });
    await db.weekStatus.bulkPut(put);
    await db.weekStatus.bulkDelete(neuBewerten);
  });
  await refresh();
  return neu;
}

/** Speichert ein Testergebnis und feiert neue Bestwerte. */
export async function saveTest(e: TestErgebnis): Promise<Celebration[]> {
  const def = V.tests.find((t) => t.id === e.testId);
  const vorher = await db.tests.toArray();
  const celebrations: Celebration[] = [];
  if (e.koerpergewicht) await db.settings.update('main', { koerpergewicht: e.koerpergewicht });
  await db.tests.put(e);
  if (def) {
    const alt = besterWert(def, vorher);
    const neu = testWert(def, e);
    if (neu !== null && alt !== null && neu > alt) {
      celebrations.push({ titel: `Neuer Bestwert: ${def.kurz}`, text: `${formatTestWert(def, neu)} – vorher ${formatTestWert(def, alt)}.`, icon: 'bolt' });
    }
  }
  celebrations.push(...(await refresh()));
  return celebrations;
}
