import { describe, expect, it } from 'vitest';
import type { SatzWert } from '../types';
import { katalog, paramScore, paramsOf, withSetValue, getSetValue } from './params';

describe('params', () => {
  it('Hauptwerte immer zuerst und nicht doppelt', () => {
    const ps = paramsOf({ messart: 'zeit', parameter: [katalog('leiste'), katalog('sekunden')] });
    expect(ps.map((p) => p.id)).toEqual(['sekunden', 'leiste']);
  });
  it('Kernwerte im Satz, weitere unter werte', () => {
    let s = withSetValue({} as SatzWert, 'gewicht', 2.5);
    s = withSetValue(s, 'entlastung', 5);
    expect(s.gewicht).toBe(2.5);
    expect(getSetValue(s, 'entlastung')).toBe(5);
  });
  it('paramScore: bester Satz bzw. Wert pro Übung', () => {
    const entry = { exerciseId: 'x', schmerzVeraenderung: 'gleich' as const, saetze: [{ sekunden: 10 }, { sekunden: 14 }], werte: { leiste: 20 } };
    expect(paramScore(entry, katalog('sekunden'))).toBe(14);
    expect(paramScore(entry, katalog('leiste'))).toBe(20);
    expect(paramScore(entry, katalog('griff'))).toBeUndefined();
  });
});
