import { describe, expect, it } from 'vitest';
import type { Exercise, PainLog, Session, Unit } from '../types';
import { addDays } from './dates';
import { fingerWarnung, zielText } from './plan';
import { nextUnit, schmerzarmeWochen } from './rules';
import { berechnePunkte, levelInfo, levelSchwelle, sessionPunkte } from './points';
import { SEED_EXERCISES, SEED_UNITS } from '../seed';
import { SEED_INTENSITAET } from '../seed-intensitaet';

describe('Vorlagen', () => {
  it('alle Übungen der Trainings existieren, IDs sind eindeutig', () => {
    const ids = SEED_EXERCISES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const u of SEED_UNITS) for (const it of u.items) expect(ids, `${u.id} ${it.exerciseId}`).toContain(it.exerciseId);
  });
  it('jede Übung hat eine eigene Intensität 1–5', () => {
    const ids = SEED_EXERCISES.map((e) => e.id);
    expect(ids.filter((id) => !(id in SEED_INTENSITAET))).toEqual([]);
    expect(Object.keys(SEED_INTENSITAET).filter((id) => !ids.includes(id))).toEqual([]);
    expect(SEED_EXERCISES.every((e) => e.intensitaet && e.intensitaet >= 1 && e.intensitaet <= 5)).toBe(true);
  });
  it('keine Negativ-Klimmzüge mehr', () => {
    expect(SEED_EXERCISES.some((e) => e.id === 'negativ_klimmzug')).toBe(false);
  });
  it('fünf Trainings, alle ohne Freischaltung', () => {
    expect(SEED_UNITS.map((u) => u.id)).toEqual(['unit_a', 'unit_b', 'unit_c', 'unit_d', 'unit_e']);
  });
});

describe('Punkte', () => {
  const ex = (id: string, kategorie: Exercise['kategorie']) => ({ id, kategorie }) as Exercise;
  const exercises = [ex('g', 'finger'), ex('b', 'zug'), ex('x', 'finger+zug')];
  const e = (exerciseId: string, n: number) => ({ exerciseId, schmerzVeraenderung: 'gleich' as const, saetze: Array.from({ length: n }, () => ({})) });
  it('Punkte pro Satz nach Stufe, zwei Kategorien halb/halb, halbe Punkte', () => {
    // ohne Intensität gilt Stufe 3: 1 Punkt pro Satz · x: 4 Punkte → je 2 Finger und Zug
    expect(berechnePunkte([e('g', 4), e('b', 3), e('x', 4)], exercises)).toEqual({ finger: 6, zug: 5, wand: 0, core: 0, anta: 0, mobility: 0 });
  });
  it('jede Stufe hat ihren Faktor', () => {
    const saetze = (intensitaet: Exercise['intensitaet']) => berechnePunkte([e('g', 4)], [{ ...ex('g', 'finger'), intensitaet }]).finger;
    expect(([1, 2, 3, 4, 5] as const).map(saetze)).toEqual([2, 3, 4, 5, 6]);
  });
  it('schon bei einem Satz macht jede Stufe einen Unterschied', () => {
    const satz = (intensitaet: Exercise['intensitaet']) => berechnePunkte([e('g', 1)], [{ ...ex('g', 'finger'), intensitaet }]).finger;
    expect(([1, 2, 3, 4, 5] as const).map(satz)).toEqual([0.5, 0.75, 1, 1.25, 1.5]);
  });
  it('eine fehlende Übung friert den Rest des Trainings nicht ein', () => {
    const s = { punkte: { finger: 4 }, eintraege: [e('g', 2), e('weg', 2)] } as unknown as Session;
    const mit = (intensitaet: Exercise['intensitaet']) => sessionPunkte(s, [{ ...ex('g', 'finger'), intensitaet }]).finger;
    expect([mit(3), mit(2)]).toEqual([4, 3.5]);
  });
  it('alte Trainings zählen mit den aktuellen Faktoren, bei fehlender Übung gilt der gespeicherte Wert', () => {
    const s = (id: string) => ({ punkte: { finger: 1 }, eintraege: [e(id, 4)] }) as unknown as Session;
    expect(sessionPunkte(s('g'), exercises).finger).toBe(4);
    expect(sessionPunkte(s('weg'), exercises).finger).toBe(1);
  });
  it('Level-Schwellen', () => {
    expect([1, 2, 3, 4, 5].map(levelSchwelle)).toEqual([0, 25, 75, 150, 250]);
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(24.5).level).toBe(1);
    expect(levelInfo(25).level).toBe(2);
    expect(levelInfo(80)).toEqual({ level: 3, imLevel: 5, spanne: 75, bisNaechstes: 70 });
  });
});

const logs = (from: string, tage: number, stufe: number): PainLog[] =>
  Array.from({ length: tage }, (_, i) => ({ datum: addDays(from, i), stufe }) as PainLog);

describe('schmerzarmeWochen', () => {
  const today = '2026-03-25'; // Mittwoch; letzte volle Woche beginnt am 16.03.
  it('zählt volle Wochen in Folge mit Schmerz ≤ 2', () => {
    expect(schmerzarmeWochen(logs('2026-02-23', 28, 2), today)).toBe(4);
  });
  it('bricht bei einem höheren Wert ab', () => {
    const l = logs('2026-02-23', 28, 1);
    l[21].stufe = 3; // 16.03., letzte volle Woche
    expect(schmerzarmeWochen(l, today)).toBe(0);
  });
  it('braucht mindestens 4 Einträge pro Woche', () => {
    expect(schmerzarmeWochen(logs('2026-03-16', 3, 0), today)).toBe(0);
  });
});

describe('fingerWarnung', () => {
  const units = [{ id: 'unit_c', fingerEinheit: true }, { id: 'unit_a' }] as Unit[];
  const s = (datum: string, unitId = 'unit_c') => ({ id: datum, datum, unitId, eintraege: [], dauer: 0 }) as Session;
  it('warnt unter 48 h', () => {
    expect(fingerWarnung(units, [s('2026-03-10T10:00:00Z')], new Date('2026-03-11T10:00:00Z')).text).toMatch(/48 h/);
  });
  it('kein Hinweis nach 48 h', () => {
    expect(fingerWarnung(units, [s('2026-03-10T10:00:00Z'), s('2026-03-12T09:00:00Z', 'unit_a')], new Date('2026-03-12T11:00:00Z')).text).toBeNull();
  });
});

describe('nextUnit', () => {
  it('E gehört normal zur Rotation', () => {
    const units = SEED_UNITS.map((u) => ({ ...u, vordefiniert: true })) as Unit[];
    const done = ['unit_a', 'unit_b', 'unit_c', 'unit_d'].map((id, i) => ({ id, datum: `2026-01-0${i + 5}T10:00:00Z`, unitId: id, eintraege: [], dauer: 0 }) as Session);
    expect(nextUnit(units, done)?.id).toBe('unit_e');
  });
});

describe('zielText', () => {
  const ex = (messart: string) => ({ messart }) as never;
  it('formatiert Halten, je Seite und Hinweise', () => {
    expect(zielText({ exerciseId: 'x', saetze: 4, zielWdh: 5, halteSekunden: 10 }, ex('wdh'))).toBe('4 × 5 Wdh · 10 s halten');
    expect(zielText({ exerciseId: 'x', saetze: 4, zielWdh: 8, jeSeite: true }, ex('wdh'))).toBe('4 × 8 Wdh je Seite');
    expect(zielText({ exerciseId: 'x', saetze: 4, zielSekunden: 10, jeSeite: true }, ex('zeit'))).toBe('4 × 10 s je Seite');
    expect(zielText({ exerciseId: 'x', saetze: 0, zielHinweis: '6–10 Routen' }, ex('routen'))).toBe('6–10 Routen');
  });
});
