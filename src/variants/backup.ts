import type { Variant } from '../variant';
import { BACKUP_ACHIEVEMENTS } from '../logic/achievements';
import { GRUNDREGELN, REGEL_ABSTEIGEN, SEED_EXERCISES, SEED_UNITS } from '../seed';

export const BACKUP: Variant = {
  id: 'backup',
  name: 'BackUp',
  dbName: 'backup-training',
  speicher: 'backup',
  punkteArten: [
    { id: 'gesundheit', name: 'Gesundheit', farbe: '#3E8E41', hell: '#DDEBDD', icon: 'leaf' },
    { id: 'bouldern', name: 'Bouldern', farbe: '#E2550B', hell: '#FFE3CC', icon: 'mountain' }
  ],
  anteil: (k) => {
    if (k === 'bouldern') return { gesundheit: 0, bouldern: 1 };
    if (k === 'beide') return { gesundheit: 0.5, bouldern: 0.5 };
    return { gesundheit: 1, bouldern: 0 };
  },
  kategorieName: (k) => ({ gesundheit: 'Gesundheit', bouldern: 'Bouldern', beide: 'Gesundheit + Bouldern' })[k] ?? k,
  kategorieWahl: {
    art: 'optionen',
    optionen: [
      { wert: 'gesundheit', name: 'Gesundheit' },
      { wert: 'bouldern', name: 'Bouldern' },
      { wert: 'beide', name: 'Beides (je ½)' }
    ],
    hinweis: '1 Punkt pro Satz. Bei „Beides“ je ein halber Punkt für Gesundheit und Bouldern.'
  },
  kategorieFilter: [
    { wert: 'gesundheit', name: 'Gesundheit', passt: (k) => k === 'gesundheit' },
    { wert: 'bouldern', name: 'Bouldern', passt: (k) => k === 'bouldern' },
    { wert: 'beide', name: 'Beides', passt: (k) => k === 'beide' }
  ],
  standardKategorie: 'gesundheit',
  exercises: SEED_EXERCISES,
  units: SEED_UNITS,
  achievements: BACKUP_ACHIEVEMENTS,
  grundregeln: GRUNDREGELN,
  regelAbsteigen: REGEL_ABSTEIGEN,
  schmerz: true,
  routen: { param: 'schmerz', einzahl: 'Route', mehrzahl: 'Routen', knopf: 'Route geschafft' },
  tests: [],
  geraet: 'iPhone'
};
