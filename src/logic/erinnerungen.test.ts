import { describe, expect, it } from 'vitest';
import type { Session, Settings } from '../types';
import { dayKey } from './dates';
import { sichernErinnerungen, trainingsErinnerungen } from './erinnerungen';

// 21.12.2026 ist ein Montag
const settings = (rest: Partial<Settings> = {}) => ({ wochenziel: 5, backupErinnerungTage: 28, startDatum: '2026-12-01', ...rest }) as Settings;
const am = (tag: number, stunde = 9) => new Date(2026, 11, tag, stunde);
const training = (...tage: number[]) => tage.map((t, i) => ({ id: String(i), datum: am(t, 18).toISOString(), eintraege: [] }) as unknown as Session);
/** Tage dieser Woche (bis So, 27.12.) mit Erinnerung */
const woche = (s: Settings, sessions: Session[], jetzt: Date) => trainingsErinnerungen(s, sessions, jetzt).map((e) => dayKey(e.zeit)).filter((d) => d <= '2026-12-27').map((d) => Number(d.slice(8)));

describe('Trainingserinnerung', () => {
  it('Ziel 5, Mo und Di nichts gemacht: ab Mittwoch jeden Tag', () => {
    expect(woche(settings(), [], am(21))).toEqual([23, 24, 25, 26, 27]);
    expect(trainingsErinnerungen(settings(), [], am(23))[0].text).toBe('Noch 5 Trainings bis zum Wochenziel, und die Woche hat noch 5 Tage.');
  });
  it('ein Training verschiebt die Erinnerung', () => {
    expect(woche(settings(), training(21), am(21, 20))).toEqual([24, 25, 26, 27]);
  });
  it('heute schon trainiert: heute still, morgen wieder', () => {
    expect(woche(settings(), training(23), am(23, 10))).toEqual([24, 25, 26, 27]);
  });
  it('Ziel erreicht: Ruhe bis nächste Woche', () => {
    expect(woche(settings({ wochenziel: 2 }), training(21, 22), am(23))).toEqual([]);
    expect(dayKey(trainingsErinnerungen(settings({ wochenziel: 2 }), training(21, 22), am(23))[0].zeit)).toBe('2027-01-02');
  });
  it('Uhrzeit gilt, Vergangenes entfällt', () => {
    expect(woche(settings(), [], am(23, 18))).toEqual([24, 25, 26, 27]);
    expect(trainingsErinnerungen(settings({ erinnerungStunde: 19 }), [], am(23, 18))[0].zeit.getHours()).toBe(19);
  });
  it('letzter Tag', () => {
    expect(trainingsErinnerungen(settings({ wochenziel: 1 }), [], am(27))[0].text).toContain('heute ist der letzte Tag');
  });
});

describe('Sichern-Erinnerung', () => {
  const tage = (s: Settings, sessions: Session[], jetzt: Date) => sichernErinnerungen(s, sessions, jetzt).map((e) => dayKey(e.zeit));
  it('am Fälligkeitstag, danach wöchentlich', () => {
    expect(tage(settings({ letztesBackup: am(1).toISOString() }), [], am(21)).slice(0, 2)).toEqual(['2026-12-29', '2027-01-05']);
  });
  it('überfällig: im gleichen Wochentakt weiter', () => {
    expect(tage(settings({ letztesBackup: am(1).toISOString(), backupErinnerungTage: 7 }), [], am(23))[0]).toBe('2026-12-29');
  });
  it('ohne Trainings nichts zu sichern', () => {
    expect(tage(settings(), [], am(21))).toEqual([]);
  });
});
