// LOCKED: Klettertraining 7b–8c. Die Variante-Struktur stammt aus der Zeit, als BackUp im selben Code lag
// (BackUp liegt jetzt im Repository david18d/backup).
import type { AchievementDef } from './logic/achievements';
import type { SeedExercise } from './seed';
import type { Intensitaet, Kategorie, Unit } from './types';
import { LOCKED } from './variants/locked';

export interface PunkteArtDef {
  id: string;
  name: string;
  /** Kräftige Farbe (Text, Balken) */
  farbe: string;
  /** Hintergrund für Chips */
  hell: string;
  icon: string;
}

export interface TestDef {
  id: string;
  name: string;
  kurz: string;
  beschreibung: string;
  /** Was eingegeben wird */
  eingabe: { label: string; einheit: string; schritt: number; min: number; max: number; start: number };
  /** Anzeige des Ergebnisses; „% KG“-Tests rechnen mit dem Körpergewicht */
  art: 'prozent_kg' | 'zahl' | 'stufe' | 'grad';
  /** Für art 'stufe' / 'grad': Namen der Stufen (Index = Wert) */
  stufen?: string[];
  kategorie: string;
}

export interface Variant {
  id: 'backup' | 'locked';
  name: string;
  dbName: string;
  /** Präfix für Schlüssel im Browser-Speicher */
  speicher: string;
  punkteArten: PunkteArtDef[];
  /** Anteile einer Übung an den Punkte-Arten (Summe 1) */
  anteil: (k: Kategorie | undefined) => Record<string, number>;
  kategorieName: (k: Kategorie) => string;
  /** Kategorie-Auswahl beim Bearbeiten: feste Optionen oder bis zu zwei Punkte-Arten */
  kategorieWahl: { art: 'optionen'; optionen: { wert: Kategorie; name: string }[]; hinweis: string } | { art: 'mehrfach'; hinweis: string };
  /** Filter in der Übungsliste */
  kategorieFilter: { wert: string; name: string; passt: (k: Kategorie) => boolean }[];
  standardKategorie: Kategorie;
  exercises: SeedExercise[];
  units: Omit<Unit, 'vordefiniert'>[];
  achievements: AchievementDef[];
  grundregeln: string[];
  regelAbsteigen: string | null;
  /** Schmerztagebuch, Schmerz-Feedback, Ruhetage */
  schmerz: boolean;
  /** Erfassung bei Messart „routen“ */
  routen: { param: 'schmerz' | 'grad'; einzahl: string; mehrzahl: string; knopf: string; skala?: (exName: string) => string[] };
  tests: TestDef[];
  /** Faktor auf alle Punkte einer Übung, je nach Intensität */
  punkteFaktor: (ex: { intensitaet?: Intensitaet } | undefined) => number;
  /** Punkte pro Stunde bei Faktor 1 (Bouldern, Routen, Board) */
  stundenBasis: number;
  geraet: string;
}

export const V: Variant = LOCKED;

/** Kategorie aus bis zu zwei Punkte-Arten, z. B. „finger+core“ */
export function kategorieTeile(k: Kategorie | undefined): string[] {
  return (k ?? '').split('+').filter(Boolean);
}
