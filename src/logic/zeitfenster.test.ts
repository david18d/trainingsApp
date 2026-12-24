import { describe, expect, it } from 'vitest';
import { aufsummiert, balkenIm, stufen, summeIm, vergleich, zeitraum, zeitraumName, zurueckBis, type Stufe } from './zeitfenster';

const heute = '2026-12-23'; // Mittwoch
const erster = '2025-03-10';
const z = (s: Stufe, k = 0, t = heute) => zeitraum(s, k, erster, t);

describe('Zeiträume', () => {
  it('sind ganze Kalender-Zeiträume', () => {
    expect(z('woche')).toEqual({ von: '2026-12-21', bis: '2026-12-27' });
    expect(z('monat')).toEqual({ von: '2026-12-01', bis: '2026-12-31' });
    expect(z('monat', 10)).toEqual({ von: '2026-02-01', bis: '2026-02-28' });
    expect(z('quartal')).toEqual({ von: '2026-10-01', bis: '2026-12-31' });
    expect(z('jahr', 1)).toEqual({ von: '2025-01-01', bis: '2025-12-31' });
    expect(z('alles')).toEqual({ von: '2025-03-01', bis: '2026-12-31' });
  });
  it('funktionieren über den Jahreswechsel', () => {
    expect(z('monat', 1, '2027-01-05')).toEqual({ von: '2026-12-01', bis: '2026-12-31' });
    expect(z('quartal', 1, '2027-01-05')).toEqual({ von: '2026-10-01', bis: '2026-12-31' });
    expect(z('woche', 0, '2027-01-01')).toEqual({ von: '2026-12-28', bis: '2027-01-03' });
  });
  it('zurueckBis findet den Zeitraum zu einem Tag', () => {
    for (const s of ['woche', 'monat', 'quartal', 'jahr'] as const) {
      const r = z(s, zurueckBis(s, '2025-11-08', heute));
      expect(r.von <= '2025-11-08' && r.bis >= '2025-11-08', s).toBe(true);
    }
  });
  it('„Alles“ erst nach über einem Jahr', () => {
    expect(stufen(erster, heute)).toEqual(['woche', 'monat', 'quartal', 'jahr', 'alles']);
    expect(stufen('2026-06-01', heute)).toEqual(['woche', 'monat', 'quartal', 'jahr']);
  });
  it('Namen', () => {
    expect((['woche', 'monat', 'quartal', 'jahr', 'alles'] as const).map((s) => zeitraumName(s, z(s))))
      .toEqual(['21.12. – 27.12.', 'Dezember 2026', 'Okt – Dez 2026', '2026', 'Seit März 2025']);
  });
});

describe('Balken', () => {
  it('decken den Zeitraum lückenlos ab', () => {
    const anzahl = (s: Stufe) => {
      const r = z(s);
      const b = balkenIm(s, r);
      expect(b[0].von).toBe(r.von);
      expect(b[b.length - 1].bis).toBe(r.bis);
      return b.length;
    };
    expect((['woche', 'monat', 'quartal', 'jahr', 'alles'] as const).map(anzahl)).toEqual([7, 31, 14, 12, 22]);
  });
  it('„Alles“ ab 2 Jahren pro Jahr', () => {
    expect(balkenIm('alles', { von: '2024-03-01', bis: '2026-12-31' }).map((b) => b.label)).toEqual(['2024', '2025', '2026']);
  });
  it('beschriftet sparsam', () => {
    expect(balkenIm('monat', z('monat')).map((b) => b.label).filter(Boolean)).toEqual(['1.', '8.', '15.', '22.', '29.']);
    expect(balkenIm('quartal', z('quartal')).map((b) => b.label).filter(Boolean)).toEqual(['Okt', 'Nov', 'Dez']);
  });
});

describe('Vergleich', () => {
  const punkte = new Map([['2026-12-02', 5], ['2026-12-20', 3], ['2026-11-10', 6], ['2026-08-01', 20], ['2025-03-10', 4]]);
  it('summiert auf und endet heute', () => {
    const w = aufsummiert(punkte, z('monat'), heute);
    expect(w.length).toBe(23);
    expect([w[0], w[1], w[18], w[22]]).toEqual([0, 5, 5, 8]);
    expect(aufsummiert(punkte, z('monat', 1), heute).length).toBe(30);
    expect(summeIm(punkte, z('monat'))).toBe(8);
  });
  it('findet Vormonat und besten Monat', () => {
    expect(vergleich(punkte, 'monat', 0, erster, heute)).toEqual({ davor: z('monat', 1), bester: z('monat', 4) });
  });
  it('der gezeigte Zeitraum zählt nicht als Vergleich', () => {
    expect(vergleich(punkte, 'monat', 4, erster, heute).bester).toEqual(z('monat', 0));
  });
  it('vor dem ersten Training gibt es nichts', () => {
    expect(vergleich(punkte, 'jahr', 1, erster, heute).davor).toBeNull();
    expect(vergleich(new Map(), 'monat', 0, heute, heute)).toEqual({ davor: null, bester: null });
  });
});
