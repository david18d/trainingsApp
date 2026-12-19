// Verknüpft Regeln mit der Datenbank: Wochen auswerten, Serie, Erfolge, Pausieren.
import { db, getSettings } from '../db';
import type { Achievement, Exercise, Session } from '../types';
import { ACHIEVEMENTS, pbAchievementId, type AchievementContext } from './achievements';
import { dayKey, daysBetween, weekStart } from './dates';
import { berechnePunkte, gesamtPunkte, levelInfo, PUNKTE_ARTEN, PUNKTE_NAME } from './points';
import {
  computeStreak,
  evaluateWeeks,
  formatScore,
  hasPainFreeWeek,
  longestPainLogRun,
  newPersonalBests,
  pauseReason,
  schmerzarmeWochen,
  sessionDay,
  sessionsInWeek
} from './rules';

export interface Celebration {
  titel: string;
  text: string;
  icon: string;
}

export async function buildContext(): Promise<AchievementContext> {
  const [sessions, painLogs, stats, exercises] = await Promise.all([db.sessions.toArray(), db.painLogs.toArray(), db.stats.get('main'), db.exercises.toArray()]);
  const today = dayKey();
  const first = sessions.map(sessionDay).sort()[0];
  const p = gesamtPunkte(sessions, exercises);
  return {
    punkteGesundheit: p.gesundheit,
    punkteBouldern: p.bouldern,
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
  for (const def of ACHIEVEMENTS) {
    if (!def.progress) continue;
    const p = def.progress(ctx);
    if (p.current >= p.target) {
      const a = await unlock({ id: def.id, titel: def.titel, beschreibung: def.beschreibung, icon: def.icon });
      if (a) celebrations.push({ titel: a.titel, text: a.beschreibung, icon: a.icon });
    }
  }
  return celebrations;
}

export interface SaveResult {
  celebrations: Celebration[];
  paused: { exercise: Exercise; reason: string }[];
}

export async function saveSession(session: Session): Promise<SaveResult> {
  const settings = await getSettings();
  const [previous, exercises] = await Promise.all([db.sessions.toArray(), db.exercises.toArray()]);
  const celebrations: Celebration[] = [];

  for (const pb of newPersonalBests(session, previous, exercises)) {
    const text = `${pb.exercise.name}: ${formatScore(pb.score, pb.exercise.messart)}`;
    const a = await unlock({ id: pbAchievementId(pb.exercise.id), titel: `Bestleistung: ${pb.exercise.name}`, beschreibung: text, icon: 'bolt' });
    celebrations.push({ titel: a ? a.titel : 'Neue Bestleistung!', text, icon: 'bolt' });
  }

  // Punkte festhalten und Level-Aufstiege feiern
  const vorher = gesamtPunkte(previous, exercises);
  session.punkte = berechnePunkte(session.eintraege, exercises);
  for (const art of PUNKTE_ARTEN) {
    const alt = levelInfo(vorher[art]).level;
    const neu = levelInfo(vorher[art] + session.punkte[art]).level;
    if (neu > alt) {
      celebrations.push({ titel: `${PUNKTE_NAME[art]}: Level ${neu}!`, text: `Du bist aufgestiegen. Weiter so – jeder Satz zählt.`, icon: art === 'gesundheit' ? 'leaf' : 'mountain' });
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
