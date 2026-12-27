// Punkte nach Intensität: Jede der 5 Stufen hat einen Faktor, die Stufe ist pro Übung einstellbar.
// Sätze zählen 1 Punkt × Faktor, Boulder-, Routen- und Board-Sessions 10 Punkte pro Stunde × Faktor, also höchstens 15.
import type { Intensitaet } from '../../types';

export const FAKTOR: Record<Intensitaet, number> = { 1: 0.5, 2: 0.75, 3: 1, 4: 1.25, 5: 1.5 };

/** Punkte pro Stunde bei Faktor 1 */
export const STUNDEN_BASIS = 10;

export const faktor = (ex: { intensitaet?: Intensitaet } | undefined): number => FAKTOR[ex?.intensitaet ?? 3];
