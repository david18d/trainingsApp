import { describe, expect, it } from 'vitest';
import { LOCKED, LOCKED_TESTS } from './index';
import { LOCKED_EXERCISES } from './exercises';
import { LOCKED_UNITS, GRUPPEN, gruppenText, gruppenVon, gruppeUmschalten } from './units';
import { planPunkte, summe } from '../../logic/points';
import { nurZeit, zielText } from '../../logic/plan';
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
      if (u.gruppen) {
        expect(u.gruppen[0], u.id).toBe(u.gruppe);
        expect(gruppenVon(u), u.id).toEqual(u.gruppen);
      }
      for (const it of u.items) expect(ids.has(it.exerciseId), `${u.id} → ${it.exerciseId}`).toBe(true);
    }
  });

  it('Vorlagen stehen in jeder Kategorie mit mindestens 15 % der Punkte', () => {
    for (const u of LOCKED_UNITS) {
      const p = planPunkte(u.items, LOCKED_EXERCISES.map((e) => ({ ...e, vordefiniert: true, pausiert: false })));
      const erwartet = Object.keys(p).filter((k) => p[k] / summe(p) >= 0.15);
      expect(gruppenVon(u).filter((g) => g !== 'kombi').sort(), u.id).toEqual(erwartet.sort());
    }
  });

  it('Training kann mehrere Kategorien haben', () => {
    expect(gruppenVon({ gruppe: 'wand' })).toEqual(['wand']);
    expect(gruppenVon({ gruppe: 'eigene' })).toEqual([]);
    const zwei = gruppeUmschalten({ gruppe: 'finger' }, 'core');
    expect(zwei).toEqual({ gruppe: 'finger', gruppen: ['finger', 'core'] });
    expect(gruppenText(zwei)).toBe('Finger + Core');
    const eine = gruppeUmschalten(zwei, 'finger');
    expect(eine).toEqual({ gruppe: 'core', gruppen: ['core'] });
    expect(gruppeUmschalten(eine, 'core')).toEqual({ gruppe: 'eigene', gruppen: [] });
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

describe('Punkte nach Zeit', () => {
  it('beim Klettern hat nur das Board Intensität 5', () => {
    const stufe5 = LOCKED_EXERCISES.filter((e) => e.kategorie.split('+').includes('wand') && e.intensitaet === 5).map((e) => e.id);
    expect(stufe5.sort()).toEqual(['board_limit', 'board_session']);
  });

  it('10 pro Stunde × Faktor, Board verteilt auf vier Kategorien', async () => {
    const { eintragPunkte } = await import('../../logic/points');
    const ex = (id: string) => ({ ...LOCKED_EXERCISES.find((e) => e.id === id)!, vordefiniert: true, pausiert: false });
    const eintrag = (id: string, minuten?: number, n = 0) => ({ exerciseId: id, schmerzVeraenderung: 'gleich' as const, saetze: Array.from({ length: n }, () => ({})), ...(minuten !== undefined ? { minuten } : {}) });
    expect(eintragPunkte(eintrag('board_session', 60, 30), ex('board_session'))).toMatchObject({ wand: 5, finger: 4, zug: 3, core: 3, anta: 0, mobility: 0 });
    expect(eintragPunkte(eintrag('limit_boulder', 120, 12), ex('limit_boulder'))).toMatchObject({ wand: 25, finger: 0, zug: 0 });
    expect(eintragPunkte(eintrag('limit_boulder', 60), { ...ex('limit_boulder'), intensitaet: 3 })).toMatchObject({ wand: 10 });
    // ARC: 3 × 20 min bei Stufe 2 = 60 min × 10/h × 0,75
    expect(planPunkte(LOCKED_UNITS.find((u) => u.id === 'l_arc')!.items, [ex('arc')])).toMatchObject({ wand: 7.5 });
    // Einträge ohne Minuten (ältere Trainings) zählen pro Satz
    expect(eintragPunkte(eintrag('limit_boulder', undefined, 6), ex('limit_boulder'))).toMatchObject({ wand: 7.5 });
    const board = LOCKED_UNITS.find((u) => u.id === 'l_board')!;
    expect(planPunkte(board.items, [ex('einklettern'), ex('board_session')])).toMatchObject({ finger: 4, zug: 3, core: 3 });
  });
});

describe('Freies Yoga', () => {
  const yoga = { ...LOCKED_EXERCISES.find((e) => e.id === 'yoga_frei')!, vordefiniert: true, pausiert: false };
  it('zählt nach Zeit für Mobility', () => {
    const p = planPunkte([{ exerciseId: 'yoga_frei', saetze: 0, zielMinuten: 60 }], [yoga]);
    expect(p).toMatchObject({ mobility: 7.5, wand: 0 });
    expect(summe(p)).toBe(7.5);
  });
  it('fragt nicht nach Bouldern, Klettern schon', () => {
    expect(nurZeit(yoga)).toBe(true);
    expect(nurZeit({ ...yoga, kategorie: 'wand' })).toBe(false);
    expect(zielText({ exerciseId: 'yoga_frei', saetze: 0 }, yoga)).toBe('nach Zeit');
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

describe('Frei zusammenstellen', () => {
  const exs = LOCKED_EXERCISES.map((e) => ({ ...e, vordefiniert: true, pausiert: false }));
  const units = LOCKED_UNITS.map((u) => ({ ...u, vordefiniert: true }));
  const ex = (id: string) => exs.find((e) => e.id === id)!;
  it('neue Übung übernimmt Pausen aus dem Katalog und Satzzahl von zuletzt', async () => {
    const { neuesItem } = await import('../../logic/plan');
    const last = { exerciseId: 'max_hang_20', schmerzVeraenderung: 'gleich' as const, saetze: [{}, {}, {}, {}] };
    const item = neuesItem(ex('max_hang_20'), units, last);
    expect(item.saetze).toBe(4);
    expect(item.satzPauseSekunden).toBeGreaterThanOrEqual(150);
    expect(neuesItem(ex('board_session'), units)).toMatchObject({ saetze: 0, zielMinuten: 60 });
    expect(neuesItem({ ...ex('dips'), id: 'eigen', messart: 'zeit' }, units)).toMatchObject({ saetze: 3, zielSekunden: 20 });
  });
  it('häufige Übungen: oft und kürzlich zuerst, pausierte nie', async () => {
    const { haeufigeUebungen } = await import('../../logic/plan');
    const jetzt = new Date('2026-12-23T12:00:00Z').getTime();
    const s = (tage: number, ...ids: string[]) => ({ id: `s${tage}`, datum: new Date(jetzt - tage * 86400000).toISOString(), unitId: 'x', dauer: 1, eintraege: ids.map((exerciseId) => ({ exerciseId, schmerzVeraenderung: 'gleich' as const, saetze: [{}] })) });
    const liste = haeufigeUebungen(exs.map((e) => (e.id === 'dips' ? { ...e, pausiert: true } : e)), [s(1, 'board_session', 'dips'), s(3, 'board_session', 'max_hang_20'), s(90, 'plank')], jetzt);
    expect(liste.map((e) => e.id)).toEqual(['board_session', 'max_hang_20', 'plank']);
  });
  it('harte Finger-Übungen zählen für die 48-h-Pause auch im freien Training', async () => {
    const { fingerWarnung, istFingerHart } = await import('../../logic/plan');
    expect(istFingerHart(ex('max_hang_20'))).toBe(true);
    expect(istFingerHart(ex('board_session'))).toBe(false);
    for (const u of units.filter((x) => x.fingerEinheit)) expect(u.items.some((i) => istFingerHart(exs.find((e) => e.id === i.exerciseId))), u.name).toBe(true);
    const jetzt = new Date('2026-12-23T12:00:00Z');
    const frei = { id: 'a', datum: '2026-12-22T12:00:00Z', unitId: 'frei', dauer: 1, eintraege: [], finger: true };
    expect(fingerWarnung(units, [frei], jetzt).text).toContain('24 h');
  });
});
