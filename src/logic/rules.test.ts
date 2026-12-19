import { describe, expect, it } from 'vitest';
import type { PainLog, Session, Settings, Unit, WeekStatus } from '../types';
import { addDays, weekStart } from './dates';
import { computeStreak, evaluateWeeks, jokerAvailable, longestPainLogRun, nextUnit, pauseReason } from './rules';

const settings: Settings = {
  id: 'main',
  wochenziel: 3,
  schwelleUebungPausieren: 5,
  anzahlSchlimmerBisPause: 2,
  schwelleRuhetag: 6,
  backupErinnerungTage: 28,
  jokerProMonat: 1,
  startDatum: '2026-01-05',
  aktuellePhase: 1,
  physioSchritteZeigen: false
};

let n = 0;
function session(day: string, unitId = 'unit_a', eintraege: Session['eintraege'] = []): Session {
  n += 1;
  return { id: `s${n}`, datum: new Date(`${day}T18:00:00`).toISOString(), unitId, eintraege, dauer: 1200 };
}
const pain = (datum: string, stufe: number, ruhetag = false): PainLog => ({
  datum, stufe, orte: [], ausstrahlung: false, taubheitKribbeln: false, notiz: '', ruhetag
});

describe('dates', () => {
  it('Woche beginnt am Montag', () => {
    expect(weekStart('2026-12-19')).toBe('2026-12-14'); // Samstag
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // Sonntag
    expect(weekStart('2026-12-21')).toBe('2026-12-21'); // Montag
  });
});

describe('evaluateWeeks', () => {
  const mon = '2026-01-05';
  it('erreicht, schmerzwoche, joker, verpasst', () => {
    const sessions = [
      session(mon), session(addDays(mon, 2)), session(addDays(mon, 4)), // Woche 1: erreicht
      session(addDays(mon, 7)), // Woche 2: Schmerz
      session(addDays(mon, 14)), // Woche 3: Joker (Januar)
      session(addDays(mon, 21)) // Woche 4 (26.1.–1.2.): endet im Februar → Februar-Joker
    ];
    const painLogs = [pain(addDays(mon, 9), 7)];
    const res = evaluateWeeks({ sessions, painLogs, settings, existing: [], today: addDays(mon, 35) });
    // Woche 5 (2.–8.2.): Februar-Joker schon verbraucht → verpasst
    expect(res.map((w) => w.status)).toEqual(['erreicht', 'schmerzwoche', 'joker', 'joker', 'verpasst']);
  });

  it('angenommener Ruhetag zählt als Schmerzwoche', () => {
    const res = evaluateWeeks({ sessions: [session(mon)], painLogs: [pain(addDays(mon, 1), 2, true)], settings, existing: [], today: addDays(mon, 7) });
    expect(res[0].status).toBe('schmerzwoche');
  });

  it('bestehende Wochen werden nicht neu bewertet, laufende Woche nicht', () => {
    const existing: WeekStatus[] = [{ wocheStart: mon, status: 'verpasst', anzahlSessions: 0 }];
    const res = evaluateWeeks({ sessions: [session(mon)], painLogs: [], settings, existing, today: addDays(mon, 8) });
    expect(res).toEqual([]);
  });
});

describe('computeStreak', () => {
  const w = (status: WeekStatus['status'], i: number): WeekStatus => ({ wocheStart: addDays('2026-01-05', i * 7), status, anzahlSessions: 0 });
  it('Schmerz- und Jokerwochen halten die Serie', () => {
    const s = computeStreak([w('erreicht', 0), w('schmerzwoche', 1), w('erreicht', 2), w('joker', 3), w('erreicht', 4)], false);
    expect(s).toEqual({ aktuell: 3, beste: 3, gebrochen: false });
  });
  it('verpasst startet neu, beste bleibt', () => {
    const s = computeStreak([w('erreicht', 0), w('erreicht', 1), w('verpasst', 2)], false);
    expect(s).toEqual({ aktuell: 0, beste: 2, gebrochen: true });
  });
  it('laufende Woche zählt, wenn erreicht', () => {
    expect(computeStreak([w('erreicht', 0)], true).aktuell).toBe(2);
  });
});

describe('jokerAvailable', () => {
  it('ein Joker pro Monat, nicht ansparbar', () => {
    expect(jokerAvailable([], settings, '2026-03-10')).toBe(1);
    const used: WeekStatus[] = [{ wocheStart: '2026-03-02', status: 'joker', anzahlSessions: 0 }];
    expect(jokerAvailable(used, settings, '2026-03-10')).toBe(0);
  });
});

describe('nextUnit', () => {
  const units: Unit[] = [
    { id: 'unit_a', name: 'A', vordefiniert: true, items: [], reihenfolge: 1, inRotation: true },
    { id: 'unit_b', name: 'B', vordefiniert: true, items: [], reihenfolge: 2, inRotation: true },
    { id: 'eigene', name: 'X', vordefiniert: false, items: [], reihenfolge: 3, inRotation: false }
  ];
  it('rotiert A → B → A', () => {
    expect(nextUnit(units, [])?.id).toBe('unit_a');
    expect(nextUnit(units, [session('2026-01-05', 'unit_a')])?.id).toBe('unit_b');
    expect(nextUnit(units, [session('2026-01-05', 'unit_a'), session('2026-01-06', 'unit_b')])?.id).toBe('unit_a');
  });
  it('freie Einheiten außerhalb der Rotation stören nicht', () => {
    expect(nextUnit(units, [session('2026-01-05', 'unit_a'), session('2026-01-06', 'eigene')])?.id).toBe('unit_b');
  });
});

describe('pauseReason', () => {
  const e = (v: 'besser' | 'gleich' | 'schlimmer', wert?: number) => [{ exerciseId: 'x', saetze: [], schmerzVeraenderung: v, schmerzWert: wert }];
  it('hoher Schmerzwert pausiert sofort', () => {
    expect(pauseReason('x', [session('2026-01-05', 'a', e('gleich', 5))], settings)).toMatch(/Schmerzwert 5/);
  });
  it('2× schlimmer in Folge pausiert', () => {
    const s = [session('2026-01-05', 'a', e('schlimmer')), session('2026-01-07', 'a', e('schlimmer'))];
    expect(pauseReason('x', s, settings)).toMatch(/2×/);
  });
  it('unterbrochene Folge pausiert nicht', () => {
    const s = [session('2026-01-05', 'a', e('schlimmer')), session('2026-01-06', 'a', e('besser')), session('2026-01-07', 'a', e('schlimmer'))];
    expect(pauseReason('x', s, settings)).toBeNull();
  });
});

describe('longestPainLogRun', () => {
  it('zählt aufeinanderfolgende Tage', () => {
    const logs = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-05'].map((d) => pain(d, 1));
    expect(longestPainLogRun(logs)).toBe(3);
  });
});
