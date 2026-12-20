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

describe('Niveau-Einordnung', () => {
  it('ordnet Testwerte in Grade ein', async () => {
    const { interpol, topProzent, schwellen } = await import('../../logic/niveau');
    const { LOCKED, LOCKED_TESTS } = await import('./index');
    const st: [number, number][] = [[0, 0], [10, 10]];
    expect(interpol(st, 5)).toBe(5);
    expect(interpol(st, 20)).toBe(20);
    // jeder Test außer Boulder/Route hat Stützpunkte, aufsteigend
    for (const t of LOCKED_TESTS) {
      expect(t.niveau, t.id).toBeTruthy();
      const s = t.niveau!.stuetzen;
      for (let i = 1; i < s.length; i++) { expect(s[i][0]).toBeGreaterThan(s[i - 1][0]); expect(s[i][1]).toBeGreaterThanOrEqual(s[i - 1][1]); }
    }
    const top = LOCKED.niveau!.top;
    for (let i = 1; i < top.length; i++) expect(top[i][1]).toBeLessThan(top[i - 1][1]);
    expect(topProzent(8, LOCKED.niveau)).toBe(15);
    const maxhang = LOCKED_TESTS.find((t) => t.id === 'maxhang')!;
    expect(schwellen(maxhang, [8], LOCKED.niveau).map((x) => x.wert)).toEqual([130]);
  });

  it('gewichtet gute Daten stärker', async () => {
    const { niveauGesamt, gradName } = await import('../../logic/niveau');
    const { LOCKED, LOCKED_TESTS } = await import('./index');
    // Max Hang 130 % (7A, gut = 3), Toes to Bar 25 (8A, grob = 1)
    const r = niveauGesamt(LOCKED_TESTS, [
      { id: 'a', testId: 'maxhang', datum: '2026-01-01', wert: 21, koerpergewicht: 70 },
      { id: 'b', testId: 'toes_to_bar', datum: '2026-01-01', wert: 25 }
    ], LOCKED.niveau);
    expect(r.gesamt).toBeCloseTo((8 * 3 + 14) / 4, 5);
    expect(r.kategorien.core).toBe(14);
    expect(gradName(r.gesamt!, LOCKED.niveau)).toBe('7B');
  });
});
