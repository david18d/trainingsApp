// Definitionen der Erfolge mit Fortschritt.

export interface AchievementContext {
  einheitenGesamt: number;
  besteSerie: number;
  tagebuchSerie: number;
  schmerzfreieWoche: boolean;
  wochenSeitStart: number;
  /** Gesamtpunkte je Punkte-Art */
  punkte: Record<string, number>;
  /** Bester Wert je Test (bei % KG-Tests in Prozent) */
  testBest: Record<string, number>;
  testsGesamt: number;
  /** Volle Wochen in Folge mit Tagesschmerz ≤ 2 */
  schmerzarmeWochen: number;
}

export type IconName = string;

export interface AchievementDef {
  id: string;
  titel: string;
  beschreibung: string;
  icon: IconName;
  /** null = wird durch ein Ereignis freigeschaltet, nicht durch Fortschritt */
  progress: ((c: AchievementContext) => { current: number; target: number; label: string }) | null;
}

export const einheiten = (n: number): AchievementDef => ({
  id: `einheiten_${n}`,
  titel: n === 1 ? 'Erste Einheit' : `${n} Einheiten`,
  beschreibung: n === 1 ? 'Der wichtigste Schritt: angefangen!' : `${n} Trainingseinheiten absolviert.`,
  icon: 'star',
  progress: (c) => ({ current: Math.min(c.einheitenGesamt, n), target: n, label: `${Math.min(c.einheitenGesamt, n)}/${n} Einheiten` })
});

export const serie = (n: number): AchievementDef => ({
  id: `serie_${n}`,
  titel: `${n} Wochen Serie`,
  beschreibung: `${n} Wochen in Folge dein Wochenziel geschafft.`,
  icon: 'flame',
  progress: (c) => ({ current: Math.min(c.besteSerie, n), target: n, label: `${Math.min(c.besteSerie, n)}/${n} Wochen` })
});

const tagebuch = (n: number): AchievementDef => ({
  id: `tagebuch_${n}`,
  titel: `${n} Tage Tagebuch`,
  beschreibung: `${n} Tage in Folge dein Schmerztagebuch geführt.`,
  icon: 'book',
  progress: (c) => ({ current: Math.min(c.tagebuchSerie, n), target: n, label: `${Math.min(c.tagebuchSerie, n)}/${n} Tage` })
});

const punkte = (art: 'gesundheit' | 'bouldern', n: number): AchievementDef => ({
  id: `punkte_${art}_${n}`,
  titel: `${n.toLocaleString('de-DE')} ${art === 'gesundheit' ? 'Gesundheits' : 'Boulder'}punkte`,
  beschreibung: `${n.toLocaleString('de-DE')} Punkte für ${art === 'gesundheit' ? 'deine Gesundheit' : 'deine Kletterkraft'} gesammelt.`,
  icon: art === 'gesundheit' ? 'leaf' : 'mountain',
  progress: (c) => {
    const v = Math.floor(c.punkte[art] ?? 0);
    return { current: Math.min(v, n), target: n, label: `${Math.min(v, n)}/${n} Punkte` };
  }
});

export const COMEBACK_EINHEITEN = 100;
export const COMEBACK_WOCHEN = 52;
export const COMEBACK_SCHMERZ_WOCHEN = 8;

export const BACKUP_ACHIEVEMENTS: AchievementDef[] = [
  einheiten(1),
  einheiten(10),
  einheiten(25),
  einheiten(50),
  einheiten(100),
  ...[2, 4, 8, 12, 26, 52].map(serie),
  ...[50, 250, 1000, 2500].map((n) => punkte('gesundheit', n)),
  ...[50, 250, 1000, 2500].map((n) => punkte('bouldern', n)),
  tagebuch(7),
  tagebuch(30),
  {
    id: 'schmerzfreie_woche',
    titel: 'Schmerzfreie Woche',
    beschreibung: 'Eine ganze Woche mit Schmerzwerten von höchstens 2 (mind. 5 Einträge).',
    icon: 'leaf',
    progress: (c) => ({ current: c.schmerzfreieWoche ? 1 : 0, target: 1, label: 'noch nicht' })
  },
  {
    id: 'neue_beste_serie',
    titel: 'Neuer Serien-Rekord',
    beschreibung: 'Deine bisher beste Serie übertroffen.',
    icon: 'trophy',
    progress: null
  },
  {
    id: 'bereit_bouldern',
    titel: 'Bereit fürs Bouldern',
    beschreibung: `${COMEBACK_EINHEITEN} Trainings, ${COMEBACK_WOCHEN} Wochen drangeblieben und ${COMEBACK_SCHMERZ_WOCHEN} Wochen am Stück Schmerz höchstens 2. Die Wand wartet!`,
    icon: 'mountain',
    progress: (c) => {
      const e = Math.min(c.einheitenGesamt, COMEBACK_EINHEITEN);
      const w = Math.min(c.wochenSeitStart, COMEBACK_WOCHEN);
      const s = Math.min(c.schmerzarmeWochen, COMEBACK_SCHMERZ_WOCHEN);
      return {
        current: Math.min(e / COMEBACK_EINHEITEN, w / COMEBACK_WOCHEN, s / COMEBACK_SCHMERZ_WOCHEN) * 100,
        target: 100,
        label: `${e}/${COMEBACK_EINHEITEN} Trainings · Woche ${w}/${COMEBACK_WOCHEN} · ${s}/${COMEBACK_SCHMERZ_WOCHEN} Wochen schmerzarm`
      };
    }
  }
];

export function pbAchievementId(exerciseId: string, hantel = ''): string {
  return hantel ? `pb_${exerciseId}_${hantel}` : `pb_${exerciseId}`;
}
