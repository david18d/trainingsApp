// Vordefinierte Übungen und Einheiten.
// PLATZHALTER – bitte mit Physiotherapeutin/Arzt abstimmen und hier anpassen.
// Die IDs nicht ändern, sonst gehen Verknüpfungen zum Verlauf verloren.

import type { Exercise, Unit } from './types';

type SeedExercise = Omit<Exercise, 'vordefiniert' | 'pausiert' | 'pausiertGrund'>;

export const SEED_EXERCISES: SeedExercise[] = [
  // Rücken & Rumpf
  {
    id: 'bird_dog',
    name: 'Bird Dog',
    kategorie: 'ruecken_rumpf',
    messart: 'wdh',
    beschreibung: 'Vierfüßlerstand. Gegenüberliegenden Arm und Bein langsam strecken, kurz halten, zurück. Rücken bleibt ruhig und gerade. Wiederholungen je Seite.'
  },
  {
    id: 'glute_bridge',
    name: 'Glute Bridge',
    kategorie: 'ruecken_rumpf',
    messart: 'wdh',
    beschreibung: 'Rückenlage, Füße aufgestellt. Becken anheben, bis Knie, Hüfte und Schultern eine Linie bilden. Po anspannen, kein Hohlkreuz.'
  },
  {
    id: 'dead_bug',
    name: 'Dead Bug',
    kategorie: 'ruecken_rumpf',
    messart: 'wdh',
    beschreibung: 'Rückenlage, Arme und Beine in der Luft. Gegenüberliegenden Arm und Bein langsam absenken. Unterer Rücken bleibt am Boden. Wiederholungen je Seite.'
  },
  {
    id: 'side_plank',
    name: 'Side Plank',
    kategorie: 'ruecken_rumpf',
    messart: 'zeit',
    beschreibung: 'Seitstütz auf dem Unterarm, Körper in einer Linie. Leichter: Knie am Boden. Zeit je Seite.'
  },
  {
    id: 'mcgill_curl_up',
    name: 'McGill Curl-up',
    kategorie: 'ruecken_rumpf',
    messart: 'wdh',
    beschreibung: 'Rückenlage, ein Bein gestreckt, Hände unter dem unteren Rücken. Kopf und Schultern nur leicht anheben, kurz halten. Kein Einrollen der Wirbelsäule.'
  },
  // Kletterkraft
  {
    id: 'rudern_band',
    name: 'Rudern mit Band',
    kategorie: 'kletterkraft',
    messart: 'wdh',
    beschreibung: 'Band auf Brusthöhe befestigen. Ellbogen nah am Körper nach hinten ziehen, Schulterblätter zusammen. Aufrecht stehen.'
  },
  {
    id: 'negativ_klimmzug',
    name: 'Negativ-Klimmzug',
    kategorie: 'kletterkraft',
    messart: 'wdh',
    beschreibung: 'Mit Hilfe (Hocker) in die obere Position, dann so langsam wie möglich ablassen (3–5 Sekunden). Rumpf fest.'
  },
  {
    id: 'haengen_griffbrett',
    name: 'Hängen am Griffbrett',
    kategorie: 'kletterkraft',
    messart: 'zeit',
    beschreibung: 'An großen Griffen hängen, Schultern aktiv (nicht durchhängen). Füße zur Entlastung gern auf einem Hocker.'
  },
  {
    id: 'schulterblatt_klimmzug',
    name: 'Schulterblatt-Klimmzug',
    kategorie: 'kletterkraft',
    messart: 'wdh',
    beschreibung: 'Im Hang mit gestreckten Armen nur die Schulterblätter nach unten ziehen, der Körper hebt sich ein paar Zentimeter.'
  },
  // Ausgleich
  {
    id: 'liegestuetz',
    name: 'Liegestütz (ggf. erhöht)',
    kategorie: 'ausgleich',
    messart: 'wdh',
    beschreibung: 'Hände auf Tisch, Bank oder Boden. Körper in einer Linie, Brust zur Unterlage. Je höher die Hände, desto leichter.'
  },
  {
    id: 'aussenrotation_band',
    name: 'Außenrotation mit Band',
    kategorie: 'ausgleich',
    messart: 'wdh',
    beschreibung: 'Ellbogen 90° gebeugt am Körper, Unterarm mit dem Band langsam nach außen drehen. Schulter bleibt unten.'
  }
];

export const SEED_UNITS: Omit<Unit, 'vordefiniert'>[] = [
  {
    id: 'unit_a',
    name: 'A – Rücken & Rumpf',
    reihenfolge: 1,
    inRotation: true,
    items: [
      { exerciseId: 'bird_dog', saetze: 3, zielWdh: 8 },
      { exerciseId: 'glute_bridge', saetze: 3, zielWdh: 12 },
      { exerciseId: 'dead_bug', saetze: 3, zielWdh: 8 },
      { exerciseId: 'side_plank', saetze: 2, zielSekunden: 20 },
      { exerciseId: 'mcgill_curl_up', saetze: 3, zielWdh: 6 },
      { exerciseId: 'aussenrotation_band', saetze: 2, zielWdh: 12 }
    ]
  },
  {
    id: 'unit_b',
    name: 'B – Kletterkraft + Rumpf',
    reihenfolge: 2,
    inRotation: true,
    items: [
      { exerciseId: 'rudern_band', saetze: 3, zielWdh: 12 },
      { exerciseId: 'schulterblatt_klimmzug', saetze: 3, zielWdh: 6 },
      { exerciseId: 'negativ_klimmzug', saetze: 3, zielWdh: 3 },
      { exerciseId: 'haengen_griffbrett', saetze: 3, zielSekunden: 15 },
      { exerciseId: 'liegestuetz', saetze: 3, zielWdh: 8 },
      { exerciseId: 'bird_dog', saetze: 2, zielWdh: 8 },
      { exerciseId: 'side_plank', saetze: 2, zielSekunden: 20 }
    ]
  }
];
