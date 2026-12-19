import { describe, expect, it } from 'vitest';
import type { PainLog, Session, Unit, UnitItem } from '../types';
import { addDays } from './dates';
import { fingerWarnung, lockedVariants, phaseHint, resolveItem, zielText } from './phase';
import { nextUnit } from './rules';
import { SEED_EXERCISES, SEED_UNITS } from '../seed';

const slot: UnitItem = {
  exerciseId: 'a', saetze: 4, zielWdh: 10,
  weitere: [
    { exerciseId: 'b', saetze: 4, zielWdh: 5, phase: 2 },
    { exerciseId: 'c', saetze: 4, zielWdh: 3, phase: 3 }
  ]
};

describe('resolveItem', () => {
  it('nimmt die höchste freigegebene Variante', () => {
    expect(resolveItem(slot, 1)?.exerciseId).toBe('a');
    expect(resolveItem(slot, 2)?.exerciseId).toBe('b');
    expect(resolveItem(slot, 3)?.exerciseId).toBe('c');
  });
  it('zeigt gesperrte Varianten', () => {
    expect(lockedVariants(slot, 1).map((v) => v.exerciseId)).toEqual(['b', 'c']);
    expect(lockedVariants(slot, 3)).toEqual([]);
  });
  it('alle Vorlagen-Übungen existieren in jeder Phase', () => {
    const ids = new Set(SEED_EXERCISES.map((e) => e.id));
    for (const u of SEED_UNITS) for (const it of u.items) for (const p of [1, 2, 3] as const) {
      const v = resolveItem(it, p);
      if (v) expect(ids.has(v.exerciseId), `${u.id} ${v.exerciseId}`).toBe(true);
    }
  });
});

const logs = (from: string, tage: number, stufe: number, ausstrahlung = false): PainLog[] =>
  Array.from({ length: tage }, (_, i) => ({ datum: addDays(from, i), stufe, orte: [], ausstrahlung }) as unknown as PainLog);

describe('phaseHint', () => {
  const today = '2026-03-28';
  it('Phase 2 nach 2 Wochen ≤ 3 ohne Ausstrahlung', () => {
    expect(phaseHint(1, logs(addDays(today, -13), 14, 3), today)).toBe(2);
    expect(phaseHint(1, logs(addDays(today, -13), 14, 4), today)).toBeNull();
    expect(phaseHint(1, logs(addDays(today, -13), 14, 2, true), today)).toBeNull();
  });
  it('zu wenige Einträge reichen nicht', () => {
    expect(phaseHint(1, logs(addDays(today, -4), 5, 1), today)).toBeNull();
  });
  it('Phase 3 nach 4 Wochen ≤ 2', () => {
    expect(phaseHint(2, logs(addDays(today, -27), 28, 2), today)).toBe(3);
    expect(phaseHint(2, logs(addDays(today, -13), 14, 1), today)).toBeNull();
    expect(phaseHint(3, logs(addDays(today, -27), 28, 0), today)).toBeNull();
  });
});

describe('fingerWarnung', () => {
  const units = [{ id: 'unit_c', fingerEinheit: true }, { id: 'unit_a' }] as Unit[];
  const s = (datum: string, unitId = 'unit_c') => ({ id: datum, datum, unitId, eintraege: [], dauer: 0 }) as Session;
  it('warnt unter 48 h', () => {
    const w = fingerWarnung(units, [s('2026-03-10T10:00:00Z')], new Date('2026-03-11T10:00:00Z'));
    expect(w.text).toMatch(/48 h/);
  });
  it('kein Hinweis nach 48 h', () => {
    expect(fingerWarnung(units, [s('2026-03-10T10:00:00Z'), s('2026-03-12T09:00:00Z', 'unit_a')], new Date('2026-03-12T11:00:00Z')).text).toBeNull();
  });
});

describe('nextUnit mit Phasen', () => {
  const units = SEED_UNITS.map((u) => ({ ...u, vordefiniert: true })) as Unit[];
  it('Einheit E erst ab Phase 3', () => {
    const done = ['unit_a', 'unit_b', 'unit_c', 'unit_d'].map((id, i) => ({ id, datum: `2026-01-0${i + 5}T10:00:00Z`, unitId: id, eintraege: [], dauer: 0 }) as Session);
    expect(nextUnit(units, done, 1)?.id).toBe('unit_a');
    expect(nextUnit(units, done, 3)?.id).toBe('unit_e');
  });
});

describe('zielText', () => {
  const ex = (messart: string) => ({ messart }) as never;
  it('formatiert Halten, je Seite und Hinweise', () => {
    expect(zielText({ exerciseId: 'x', saetze: 4, zielWdh: 5, halteSekunden: 10 }, ex('wdh'))).toBe('4 × 5 Wdh · 10 s halten');
    expect(zielText({ exerciseId: 'x', saetze: 4, zielWdh: 8, jeSeite: true }, ex('wdh'))).toBe('4 × 8 Wdh je Seite');
    expect(zielText({ exerciseId: 'x', saetze: 4, zielWdh: 8, zielHinweis: '8–12' }, ex('wdh'))).toBe('4 × 8–12 Wdh');
    expect(zielText({ exerciseId: 'x', saetze: 4, zielSekunden: 10, jeSeite: true }, ex('zeit'))).toBe('4 × 10 s je Seite');
    expect(zielText({ exerciseId: 'x', saetze: 0, zielHinweis: '6–10 Routen' }, ex('routen'))).toBe('6–10 Routen');
  });
});
