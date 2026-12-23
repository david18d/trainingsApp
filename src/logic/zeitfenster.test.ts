import { describe, expect, it } from 'vitest';
import { balkenIm, bewegeFenster, einheitVon, naechsteStufe } from './zeitfenster';

const start = { tage: 84, versatz: 0 };
const heute = '2026-12-23'; // Mittwoch

describe('Zeitfenster', () => {
  it('bleibt beim Zoomen und Wischen in den Grenzen', () => {
    expect(bewegeFenster(start, 100, 0.5, 0.5, 364)).toEqual({ tage: 364, versatz: 0 });
    expect(bewegeFenster(start, 0.01, 1, 1, 364)).toEqual({ tage: 7, versatz: 0 });
    expect(bewegeFenster(start, 1, 0.9, 0.1, 364)).toEqual(start);
    expect(bewegeFenster({ tage: 84, versatz: 270 }, 1, 0, 1, 364)).toEqual({ tage: 84, versatz: 280 });
  });
  it('nach rechts wischen zeigt ältere Tage', () => {
    expect(bewegeFenster(start, 1, 0.25, 0.75, 364)).toEqual({ tage: 84, versatz: 42 });
  });
  it('hält beim Zoomen den Tag unter den Fingern fest', () => {
    expect(bewegeFenster({ tage: 84, versatz: 42 }, 0.5, 0.5, 0.5, 364)).toEqual({ tage: 42, versatz: 63 });
  });
  it('Knöpfe springen zur nächsten Stufe', () => {
    expect(naechsteStufe(start, true, 364).tage).toBe(182);
    expect(naechsteStufe(start, false, 364).tage).toBe(56);
    expect(naechsteStufe({ tage: 364, versatz: 0 }, true, 700).tage).toBe(700);
    expect(naechsteStufe({ tage: 7, versatz: 3 }, false, 364)).toEqual({ tage: 7, versatz: 3 });
  });
  it('Tag, Woche oder Monat je nach Zoom', () => {
    expect([7, 28, 29, 182, 183].map(einheitVon)).toEqual(['Tag', 'Tag', 'Woche', 'Woche', 'Monat']);
    const tage = balkenIm({ tage: 7, versatz: 0 }, heute);
    expect(tage.map((b) => b.label)).toEqual(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']);
    expect(tage[0].von).toBe('2026-12-21');
    const wochen = balkenIm(start, heute);
    expect(wochen.length).toBe(12);
    expect(wochen[0]).toEqual({ von: '2026-10-05', bis: '2026-10-11', label: '5.10.' });
    expect(wochen[11].bis).toBe('2026-12-27');
    const monate = balkenIm({ tage: 364, versatz: 0 }, heute);
    expect(monate.length).toBe(12);
    expect(monate[0]).toEqual({ von: '2026-01-01', bis: '2026-01-31', label: 'Jan' });
    expect(monate[1].bis).toBe('2026-02-28');
    expect(monate[11].label).toBe('Dez');
  });
  it('zeigt am Jahreswechsel keinen Monat in der Zukunft', () => {
    expect(balkenIm({ tage: 364, versatz: 0 }, '2026-12-30')[11].von).toBe('2026-12-01');
    expect(balkenIm({ tage: 364, versatz: 0 }, '2027-01-05')[10].von).toBe('2026-12-01');
  });
});
