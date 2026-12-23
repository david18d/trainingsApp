import { describe, expect, it } from 'vitest';
import { LOCKED, LOCKED_TESTS } from './index';
import { LOCKED_EXERCISES } from './exercises';
import { LOCKED_UNITS, GRUPPEN } from './units';
import { testWert, besterWert } from '../../logic/tests';
import { entryScore, formatScore, newPersonalBests } from '../../logic/rules';

describe('LOCKED Daten', () => {
  const ids = new Set(LOCKED_EXERCISES.map((e) => e.id));
  const arten = new Set(LOCKED.punkteArten.map((p) => p.id));

  it('Übungs-IDs eindeutig, Kategorien gültig', () => {
    expect(ids.size).toBe(LOCKED_EXERCISES.length);
    for (const e of LOCKED_EXERCISES) for (const k of e.kategorie.split('+')) expect(arten.has(k), `${e.id}: ${k}`).toBe(true);
  });

  it('jedes Training verweist nur auf vorhandene Übungen', () => {
    const unitIds = new Set(LOCKED_UNITS.map((u) => u.id));
    expect(unitIds.size).toBe(LOCKED_UNITS.length);
    const gruppen = new Set(GRUPPEN.map((g) => g.id));
    for (const u of LOCKED_UNITS) {
      expect(u.items.length, u.id).toBeGreaterThan(0);
      expect(gruppen.has(u.gruppe ?? ''), `${u.id} gruppe`).toBe(true);
      for (const it of u.items) expect(ids.has(it.exerciseId), `${u.id} → ${it.exerciseId}`).toBe(true);
    }
  });

  it('Mischkategorie teilt Punkte hälftig', () => {
    expect(LOCKED.anteil('zug+finger')).toEqual({ zug: 0.5, finger: 0.5 });
    expect(LOCKED.anteil('core')).toEqual({ core: 1 });
  });

  it('Tests: % Körpergewicht', () => {
    const def = LOCKED_TESTS.find((t) => t.id === 'maxhang')!;
    const e = (wert: number, kg?: number) => ({ id: 'x', testId: 'maxhang', datum: '2026-01-01', wert, koerpergewicht: kg });
    expect(testWert(def, e(35, 70))).toBe(150);
    expect(testWert(def, e(-7, 70))).toBe(90);
    expect(testWert(def, e(10))).toBeNull();
    expect(besterWert(def, [e(20, 70), e(35, 70), e(30, 70)])).toBe(150);
  });

  it('Gewicht + Haltezeit: mehr Gewicht schlägt mehr Zeit', () => {
    const s = (gewicht: number, sekunden: number) => entryScore({ saetze: [{ gewicht, sekunden }] } as never, 'gewicht_zeit');
    expect(s(20, 10)).toBeGreaterThan(s(15, 12));
    expect(s(20, 12)).toBeGreaterThan(s(20, 10));
    expect(s(0, 10)).toBeGreaterThan(s(-5, 10));
    expect(formatScore(s(-5, 10), 'gewicht_zeit')).toBe('−5 kg × 10 s');
    expect(formatScore(s(12.5, 7), 'gewicht_zeit')).toBe('+12,5 kg × 7 s');
  });
});

describe('Bestleistung nach Hantel getrennt', () => {
  const ex = { id: 'bank', name: 'Bankdrücken', messart: 'gewicht_wdh' } as never;
  const s = (gewicht: number, hantel?: string) => ({
    id: Math.random().toString(), datum: '2026-01-01', unitId: 'u', dauer: 1,
    eintraege: [{ exerciseId: 'bank', saetze: [{ gewicht, wdh: 5 }], schmerzVeraenderung: 'gleich', ...(hantel ? { werte: { hantel } } : {}) }]
  }) as never;
  it('Kurzhantel wird nur mit Kurzhantel verglichen', () => {
    const vorher = [s(60, 'Langhantel'), s(20, 'Kurzhantel')];
    expect(newPersonalBests(s(22, 'Kurzhantel'), vorher, [ex]).map((p) => p.hantel)).toEqual(['Kurzhantel']);
    expect(newPersonalBests(s(55, 'Langhantel'), vorher, [ex])).toEqual([]);
    expect(newPersonalBests(s(30), vorher, [ex])).toEqual([]);
  });
});

describe('Punkte pro Satz nach Maßstab', () => {
  it('Trainings landen zwischen soft (8/h) und hart (15/h)', async () => {
    const { planPunkte, summe } = await import('../../logic/points');
    const exs = LOCKED_EXERCISES.map((e) => ({ ...e, vordefiniert: true, pausiert: false }));
    const proStd = (id: string) => { const u = LOCKED_UNITS.find((x) => x.id === id)!; return (summe(planPunkte(u.items, exs)) / u.dauerMin!) * 60; };
    for (const u of LOCKED_UNITS) {
      const proStunde = (summe(planPunkte(u.items, exs)) / u.dauerMin!) * 60;
      expect(proStunde, u.name).toBeGreaterThanOrEqual(6.5);
      expect(proStunde, u.name).toBeLessThanOrEqual(18);
    }
    expect(proStd('l_campus')).toBeCloseTo(15, 0);
    expect(proStd('l_ganzkoerper_mobi')).toBeLessThanOrEqual(8.5);
  });
});

describe('Punkte nach Zeit', () => {
  it('Board, Bouldern, alte Einträge', async () => {
    const { eintragPunkte, planPunkte } = await import('../../logic/points');
    const ex = (id: string) => ({ ...LOCKED_EXERCISES.find((e) => e.id === id)!, vordefiniert: true, pausiert: false });
    const eintrag = (id: string, minuten?: number, n = 0) => ({ exerciseId: id, schmerzVeraenderung: 'gleich' as const, saetze: Array.from({ length: n }, () => ({})), ...(minuten !== undefined ? { minuten } : {}) });
    expect(eintragPunkte(eintrag('board_session', 60, 30), ex('board_session'))).toMatchObject({ wand: 5, finger: 4, zug: 3, core: 3, anta: 0, mobility: 0 });
    expect(eintragPunkte(eintrag('board_session', 45), ex('board_session'))).toMatchObject({ wand: 4, finger: 3, zug: 2.5, core: 2.5 });
    expect(eintragPunkte(eintrag('limit_boulder', 120, 12), ex('limit_boulder'))).toMatchObject({ wand: 16, finger: 0, zug: 0 });
    // Einträge ohne Minuten (ältere Trainings ohne gespeicherte Punkte): pro Satz, harte Stufe
    expect(eintragPunkte(eintrag('limit_boulder', undefined, 6), ex('limit_boulder'))).toMatchObject({ wand: 4 });
    const board = LOCKED_UNITS.find((u) => u.id === 'l_board')!;
    expect(planPunkte(board.items, [ex('einklettern'), ex('board_session')])).toMatchObject({ wand: 7, finger: 4, zug: 3, core: 3 });
  });
});

describe('Bestwerte mit halben Kilos', () => {
  it('Gewicht und Wiederholungen bleiben lesbar', () => {
    const e = (gewicht: number, rest: object) => ({ exerciseId: 'x', schmerzVeraenderung: 'gleich' as const, saetze: [{ gewicht, ...rest }] });
    expect(formatScore(entryScore(e(27.5, { wdh: 3 }), 'gewicht_wdh'), 'gewicht_wdh')).toBe('27,5 kg × 3');
    expect(formatScore(entryScore(e(-2.5, { sekunden: 10 }), 'gewicht_zeit'), 'gewicht_zeit')).toBe('−2,5 kg × 10 s');
    expect(formatScore(entryScore(e(1.25, { sekunden: 7 }), 'gewicht_zeit'), 'gewicht_zeit')).toBe('+1,25 kg × 7 s');
    expect(entryScore(e(27.5, { wdh: 1 }), 'gewicht_wdh')).toBeGreaterThan(entryScore(e(27, { wdh: 12 }), 'gewicht_wdh'));
  });
});
