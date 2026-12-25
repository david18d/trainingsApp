import { describe, expect, it } from 'vitest';
import type { Messart, SatzWert, SessionEintrag } from '../types';
import { LOCKED_EXERCISES } from '../variants/locked/exercises';
import { formatVolumen, volumen, volumenEinheit, zaehltKoerpergewicht } from './volumen';

const e = (...saetze: SatzWert[]): SessionEintrag => ({ exerciseId: 'x', saetze, schmerzVeraenderung: 'gleich' });
const wert = (id: string, messart: Messart, eintrag: SessionEintrag, kg?: number) => {
  const einheit = volumenEinheit({ id, messart }, [eintrag]);
  return formatVolumen(volumen({ id, messart }, eintrag, einheit, kg), einheit);
};

describe('Volumen', () => {
  it('Gewicht × Wiederholungen über alle Sätze', () => {
    expect(wert('bankdruecken_kh', 'gewicht_wdh', e({ gewicht: 60, wdh: 10 }, { gewicht: 62.5, wdh: 8 }))).toBe('1.100 kg');
  });
  it('Klimmzüge rechnen das Körpergewicht mit, auch ohne und mit negativem Zusatz', () => {
    expect(wert('klimmzug_gewicht', 'gewicht_wdh', e({ gewicht: 20, wdh: 5 }, { wdh: 8 }), 75)).toBe('1.075 kg');
    expect(wert('einarm_klimmzug', 'gewicht_wdh', e({ gewicht: -15, wdh: 2 }), 75)).toBe('120 kg');
  });
  it('Hangs zählen Hängezeit', () => {
    expect(wert('max_hang_20', 'gewicht_zeit', e({ gewicht: 20, sekunden: 10 }, { gewicht: 20, sekunden: 10 }))).toBe('20 s');
    expect(wert('repeaters', 'gewicht_wdh', e({ wdh: 6 }, { wdh: 6 }))).toBe('1:24 min');
  });
  it('ohne Gewicht zählen Wiederholungen', () => {
    expect(wert('hip_90_90', 'wdh', e({ wdh: 12 }, { wdh: 12 }))).toBe('24 Wdh.');
    expect(wert('russian_twist', 'gewicht_wdh', e({ wdh: 20 }))).toBe('20 Wdh.');
  });
  it('alle Übungen mit Körpergewicht gibt es und sie erfassen Gewicht', () => {
    const mit = LOCKED_EXERCISES.filter(zaehltKoerpergewicht);
    expect(mit.length).toBe(5);
    expect(mit.every((x) => x.messart === 'gewicht_wdh')).toBe(true);
  });
});
