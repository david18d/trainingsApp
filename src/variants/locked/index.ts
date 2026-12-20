import type { TestDef, Variant } from '../../variant';
import { einheiten, serie, type AchievementDef } from '../../logic/achievements';
import { levelInfo } from '../../logic/levels';
import { LOCKED_EXERCISES } from './exercises';
import { LOCKED_UNITS } from './units';

export const FB_GRADE = ['5', '5+', '6A', '6A+', '6B', '6B+', '6C', '6C+', '7A', '7A+', '7B', '7B+', '7C', '7C+', '8A', '8A+', '8B', '8B+', '8C', '8C+', '9A'];
export const FR_GRADE = ['6a', '6a+', '6b', '6b+', '6c', '6c+', '7a', '7a+', '7b', '7b+', '7c', '7c+', '8a', '8a+', '8b', '8b+', '8c', '8c+', '9a', '9a+'];
const FL_STUFEN = ['Noch nicht', 'Tuck', 'Advanced Tuck', 'Einbeinig', 'Straddle', 'Voll'];

const ARTEN = [
  { id: 'finger', name: 'Finger', farbe: '#22D3EE', hell: 'rgba(34,211,238,.14)', icon: 'hand' },
  { id: 'zug', name: 'Zug & Power', farbe: '#A78BFA', hell: 'rgba(167,139,250,.16)', icon: 'bolt' },
  { id: 'wand', name: 'Wand', farbe: '#C8F03C', hell: 'rgba(200,240,60,.14)', icon: 'mountain' },
  { id: 'core', name: 'Core', farbe: '#FB7185', hell: 'rgba(251,113,133,.15)', icon: 'target' },
  { id: 'anta', name: 'Antagonisten', farbe: '#60A5FA', hell: 'rgba(96,165,250,.15)', icon: 'shield' },
  { id: 'mobility', name: 'Mobility', farbe: '#34D399', hell: 'rgba(52,211,153,.14)', icon: 'wave' }
];
const NAME = Object.fromEntries(ARTEN.map((a) => [a.id, a.name]));
const teile = (k: string | undefined) => (k ?? '').split('+').filter((t) => NAME[t]);

export const LOCKED_TESTS: TestDef[] = [
  { id: 'maxhang', name: 'Max Hang 20 mm', kurz: 'Max Hang', kategorie: 'finger', art: 'prozent_kg',
    beschreibung: 'Beidarmig an 20 mm, Halbkrimp, 10 s. Trag das schwerste Zusatzgewicht ein, das du sauber 10 s halten konntest (negativ = Entlastung). Ergebnis in % deines Körpergewichts. 8a-Kletterer liegen laut Lattice im Schnitt bei etwa 150 %.',
    niveau: { datenlage: 'gut', quelle: 'Basis: Lattice (über 6.000 Kletterer), Power Company und thehangboard', stuetzen: [[90, 2], [110, 4], [120, 6], [130, 8], [140, 10], [150, 12], [165, 14], [180, 16]] },
    eingabe: { label: 'Zusatzgewicht', einheit: 'kg', schritt: 0.5, min: -60, max: 150, start: 0 } },
  { id: 'klimmzug_2rm', name: 'Klimmzug 2RM', kurz: 'Klimmzug 2RM', kategorie: 'zug', art: 'prozent_kg',
    beschreibung: 'Schwerstes Zusatzgewicht für 2 saubere Klimmzüge. Ergebnis in % deines Körpergewichts.',
    niveau: { datenlage: 'gut', quelle: 'Basis: Power Company (über 600 Kletterer), Max Climbing und Lattice', stuetzen: [[120, 2], [140, 4], [150, 6], [160, 8], [170, 10], [180, 12], [195, 14], [210, 16]] },
    eingabe: { label: 'Zusatzgewicht', einheit: 'kg', schritt: 0.5, min: -60, max: 150, start: 20 } },
  { id: 'einarm', name: 'Einarmig hängen 20 mm', kurz: 'Einarmig', kategorie: 'finger', art: 'zahl',
    beschreibung: 'Schwächerer Arm, 20 mm, Halbkrimp, ohne Gewicht. Wie viele Sekunden?',
    niveau: { datenlage: 'mittel', quelle: 'Basis: Lattice-Richtwert und die Faustregel 5–7 s ≈ 7C+', stuetzen: [[0, 5], [2, 9], [3, 10], [5, 12], [7, 13], [10, 14], [15, 15], [20, 16]] },
    eingabe: { label: 'Zeit', einheit: 's', schritt: 1, min: 0, max: 120, start: 5 } },
  { id: 'repeaters', name: 'Repeaters bis Abbruch', kurz: 'Repeaters', kategorie: 'finger', art: 'zahl',
    beschreibung: '20 mm, Körpergewicht, 7 s an / 3 s Pause, bis du nicht mehr 7 s schaffst. Zahl der Wiederholungen.',
    niveau: { datenlage: 'grob', stuetzen: [[5, 4], [10, 6], [15, 8], [20, 9], [25, 10], [30, 11], [40, 12], [50, 13], [60, 14]] },
    eingabe: { label: 'Wiederholungen', einheit: 'Wdh.', schritt: 1, min: 0, max: 200, start: 20 } },
  { id: 'klimmzug_max', name: 'Klimmzüge am Stück', kurz: 'Klimmzüge', kategorie: 'zug', art: 'zahl',
    beschreibung: 'Saubere Klimmzüge am Stück, Kinn über die Stange, unten gestreckt.',
    niveau: { datenlage: 'grob', quelle: 'Umfragen zeigen nur einen schwachen Zusammenhang mit dem Grad', stuetzen: [[5, 2], [8, 4], [12, 6], [15, 8], [20, 10], [25, 12], [30, 13], [35, 14]] },
    eingabe: { label: 'Wiederholungen', einheit: 'Wdh.', schritt: 1, min: 0, max: 100, start: 15 } },
  { id: 'campus_reach', name: 'Campus Max Reach', kurz: 'Max Reach', kategorie: 'zug', art: 'zahl',
    beschreibung: 'Aus Sprosse 1 mit einer Hand möglichst weit nach oben schnappen und halten. Höchste gehaltene Sprosse.',
    niveau: { datenlage: 'grob', stuetzen: [[3, 2], [4, 5], [5, 8], [6, 10], [7, 12], [8, 14], [9, 16]] },
    eingabe: { label: 'Sprosse', einheit: '', schritt: 1, min: 1, max: 12, start: 5 } },
  { id: 'front_lever', name: 'Front Lever', kurz: 'Front Lever', kategorie: 'core', art: 'stufe', stufen: FL_STUFEN,
    beschreibung: 'Schwerste Stufe, die du 5 s sauber halten kannst.',
    niveau: { datenlage: 'grob', stuetzen: [[0, 4], [1, 6], [2, 9], [3, 11], [4, 13], [5, 14]] },
    eingabe: { label: 'Stufe', einheit: '', schritt: 1, min: 0, max: 5, start: 1 } },
  { id: 'toes_to_bar', name: 'Toes to Bar am Stück', kurz: 'Toes to Bar', kategorie: 'core', art: 'zahl',
    beschreibung: 'Saubere Wiederholungen ohne Schwung.',
    niveau: { datenlage: 'grob', stuetzen: [[3, 2], [5, 4], [8, 6], [12, 8], [15, 10], [20, 12], [25, 14]] },
    eingabe: { label: 'Wiederholungen', einheit: 'Wdh.', schritt: 1, min: 0, max: 100, start: 10 } },
  { id: 'foot_raise', name: 'High Step (Foot Raise)', kurz: 'High Step', kategorie: 'mobility', art: 'zahl',
    beschreibung: 'Frontal an der Wand, Zehen 20 cm von der Wand, Hände an der Wand. Fuß so hoch wie möglich an die Wand setzen. Höhe der Fußspitze in cm.',
    niveau: { datenlage: 'grob', quelle: 'Hängt stark von deiner Körpergröße ab', stuetzen: [[70, 2], [90, 6], [100, 8], [110, 10], [120, 12], [130, 14]] },
    eingabe: { label: 'Höhe', einheit: 'cm', schritt: 1, min: 0, max: 200, start: 90 } },
  { id: 'boulder_grad', name: 'Härtester Boulder', kurz: 'Boulder', kategorie: 'wand', art: 'grad', stufen: FB_GRADE,
    beschreibung: 'Schwerster Boulder, den du geschafft hast (Fb-Grad).',
    niveau: { datenlage: 'gut', stuetzen: [[0, 0], [20, 20]] },
    eingabe: { label: 'Grad', einheit: '', schritt: 1, min: 0, max: FB_GRADE.length - 1, start: 10 } },
  { id: 'route_grad', name: 'Härteste Route', kurz: 'Route', kategorie: 'wand', art: 'grad', stufen: FR_GRADE,
    beschreibung: 'Schwerste Route im Rotpunkt (franz. Grad).',
    niveau: { datenlage: 'mittel', stuetzen: [[0, 1], [6, 5], [12, 11], [18, 17]] },
    eingabe: { label: 'Grad', einheit: '', schritt: 1, min: 0, max: FR_GRADE.length - 1, start: 8 } }
];

const punkte = (art: string, n: number): AchievementDef => ({
  id: `punkte_${art}_${n}`,
  titel: `${n.toLocaleString('de-DE')} ${NAME[art]}`,
  beschreibung: `${n.toLocaleString('de-DE')} Punkte in ${NAME[art]} gesammelt.`,
  icon: ARTEN.find((a) => a.id === art)!.icon,
  progress: (c) => {
    const v = Math.floor(c.punkte[art] ?? 0);
    return { current: Math.min(v, n), target: n, label: `${Math.min(v, n)}/${n}` };
  }
});

const test = (testId: string, ziel: number, titel: string, beschreibung: string, icon: string, label: (v: number) => string): AchievementDef => ({
  id: `test_${testId}_${ziel}`,
  titel,
  beschreibung,
  icon,
  progress: (c) => {
    const v = c.testBest[testId] ?? 0;
    return { current: Math.min(v, ziel), target: ziel, label: c.testBest[testId] === undefined ? 'noch kein Test' : label(v) };
  }
});

const prozent = (v: number) => `${String(v).replace('.', ',')} %`;

const ACHIEVEMENTS: AchievementDef[] = [
  einheiten(1), einheiten(10), einheiten(25), einheiten(50), einheiten(100), einheiten(250),
  ...[2, 4, 8, 12, 26, 52].map(serie),
  ...ARTEN.flatMap((a) => [100, 500, 2000].map((n) => punkte(a.id, n))),
  {
    id: 'allrounder', titel: 'Allrounder', beschreibung: 'In allen sechs Kategorien mindestens Level 5.', icon: 'star',
    progress: (c) => {
      const min = Math.min(...ARTEN.map((a) => levelInfo(c.punkte[a.id] ?? 0).level));
      return { current: Math.min(min, 5), target: 5, label: `niedrigstes Level ${min}/5` };
    }
  },
  { id: 'erster_test', titel: 'Vermessen', beschreibung: 'Ersten Test gemacht.', icon: 'chart',
    progress: (c) => ({ current: Math.min(c.testsGesamt, 1), target: 1, label: 'noch kein Test' }) },
  test('maxhang', 125, 'Max Hang 125 %', '125 % Körpergewicht an 20 mm.', 'hand', prozent),
  test('maxhang', 150, 'Max Hang 150 %', '150 % Körpergewicht an 20 mm – 8a-Niveau laut Lattice-Daten.', 'hand', prozent),
  test('maxhang', 175, 'Stahlfinger', '175 % Körpergewicht an 20 mm.', 'hand', prozent),
  test('klimmzug_2rm', 140, 'Klimmzug +40 %', '2 Klimmzüge mit 40 % Körpergewicht extra.', 'bolt', prozent),
  test('klimmzug_2rm', 160, 'Klimmzug +60 %', '2 Klimmzüge mit 60 % Körpergewicht extra.', 'bolt', prozent),
  test('einarm', 10, 'Einarmig 10 s', '10 s einarmig an 20 mm.', 'hand', (v) => `${v} s`),
  test('front_lever', 2, 'Advanced Tuck', 'Front Lever Advanced Tuck 5 s gehalten.', 'target', (v) => FL_STUFEN[v] ?? ''),
  test('front_lever', 5, 'Front Lever', 'Den vollen Front Lever 5 s gehalten.', 'target', (v) => FL_STUFEN[v] ?? ''),
  ...([['7A', 8], ['7B', 10], ['7C', 12], ['8A', 14], ['8B', 16]] as const).map(([g, idx]) =>
    test('boulder_grad', idx, `Boulder ${g}`, `Einen ${g} geklettert.`, 'mountain', (v) => FB_GRADE[v] ?? '')),
  ...([['7c', 10], ['8a', 12], ['8b', 14], ['8c', 16]] as const).map(([g, idx]) =>
    test('route_grad', idx, `Route ${g}`, `Eine ${g} im Rotpunkt.`, 'mountain', (v) => FR_GRADE[v] ?? '')),
  { id: 'neue_beste_serie', titel: 'Neuer Serien-Rekord', beschreibung: 'Deine bisher beste Serie übertroffen.', icon: 'trophy', progress: null }
];

export const LOCKED: Variant = {
  id: 'locked',
  name: 'LOCKED',
  dbName: 'locked-training',
  speicher: 'locked',
  punkteArten: ARTEN,
  anteil: (k) => {
    const t = teile(k);
    if (t.length === 0) return { wand: 1 };
    return Object.fromEntries(t.map((x) => [x, 1 / t.length]));
  },
  kategorieName: (k) => teile(k).map((t) => NAME[t]).join(' + ') || k,
  kategorieWahl: { art: 'mehrfach', hinweis: '1 Punkt pro Satz. Bei zwei Kategorien je ein halber Punkt.' },
  kategorieFilter: ARTEN.map((a) => ({ wert: a.id, name: a.name, passt: (k: string) => teile(k).includes(a.id) })),
  standardKategorie: 'finger',
  exercises: LOCKED_EXERCISES,
  units: LOCKED_UNITS,
  achievements: ACHIEVEMENTS,
  grundregeln: [
    'Gründlich aufwärmen: erst Puls, dann die Finger schrittweise belasten – nie kalt an kleine Leisten.',
    'Bei Kraft und Power voll ausruhen. Lieber zu viel Pause als zu wenig.',
    'Stechender Schmerz in Finger, Ellbogen oder Schulter: sofort aufhören. Lieber eine Einheit verlieren als drei Monate.',
    'Höchstens zwei wirklich harte Tage pro Woche, Finger-Einheiten mit 48 h Abstand.'
  ],
  regelAbsteigen: null,
  schmerz: false,
  routen: { param: 'grad', einzahl: 'Boulder/Route', mehrzahl: 'Boulder/Routen', knopf: 'Eintragen', skala: (n) => (/route/i.test(n) ? FR_GRADE : FB_GRADE) },
  tests: LOCKED_TESTS,
  // Grob aus Statista (2020), 8a.nu-Auswertung und Hallen-Statistiken: Anteil der Boulderer, die einen Grad schaffen
  niveau: { grade: FB_GRADE, top: [[0, 90], [2, 75], [4, 55], [6, 30], [7, 22], [8, 15], [9, 11], [10, 8], [11, 5.5], [12, 4], [13, 3], [14, 1.5], [15, 1], [16, 0.5], [18, 0.1], [20, 0.02]] },
  geraet: 'Handy'
};
