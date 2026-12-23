// Punkte pro Satz, abgeleitet aus dem Maßstab: 1 h hartes Training (Intensität 4–5) = 15 Punkte,
// 1 h softes Training (Intensität 1–3) = 8 Punkte.
// Wie lange ein Satz samt Pause dauert, ergibt sich aus den Trainings im Katalog: deren geplante Dauer
// wird nach Arbeitszeit + Satzpause auf die Sätze verteilt. Übungen ohne Training bekommen den Mittelwert ihrer Stufe.
import type { Exercise, Unit, UnitItem } from '../../types';
import type { SeedExercise } from '../../seed';

export const STUNDE_HART = 15;
export const STUNDE_SOFT = 8;
export const stundenWert = (intensitaet: number | undefined) => ((intensitaet ?? 3) >= 4 ? STUNDE_HART : STUNDE_SOFT);

/** Geschätzte Dauer eines Satzes inklusive Pause, in Sekunden (nur als Gewicht innerhalb eines Trainings). */
export function satzGewicht(it: UnitItem): number {
  const wdh = it.zielWdh ?? 8;
  let arbeit = it.zielSekunden ?? (it.halteSekunden ? wdh * (it.halteSekunden + (it.pauseSekunden ?? 0)) : wdh * 4);
  if (it.jeSeite) arbeit *= 2;
  return arbeit + (it.satzPauseSekunden ?? 90);
}

const nachZeit = (ex: SeedExercise | undefined) => !ex || ex.messart === 'routen' || !!ex.punkteProStunde;
const rund = (n: number) => Math.round(n * 100) / 100;
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 1; };

export function satzPunkteTabelle(exercises: SeedExercise[], units: Pick<Unit, 'items' | 'dauerMin'>[]) {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const minuten: Record<string, number[]> = {};
  for (const u of units) {
    if (!u.dauerMin) continue;
    const saetze = u.items.filter((it) => it.saetze > 0 && !nachZeit(byId.get(it.exerciseId)));
    const zeitMin = u.items.filter((it) => nachZeit(byId.get(it.exerciseId))).reduce((s, it) => s + (it.zielMinuten ?? 0), 0);
    const summe = saetze.reduce((s, it) => s + it.saetze * satzGewicht(it), 0);
    const rest = u.dauerMin - zeitMin;
    if (!summe || rest <= 0) continue;
    for (const it of saetze) (minuten[it.exerciseId] ??= []).push((rest * satzGewicht(it)) / summe);
  }
  const proId: Record<string, number> = {};
  for (const [id, m] of Object.entries(minuten)) {
    const ex = byId.get(id)!;
    proId[id] = rund((stundenWert(ex.intensitaet) * (m.reduce((a, b) => a + b, 0) / m.length)) / 60);
  }
  const stufe = (hart: boolean) => rund(median(Object.entries(proId).filter(([id]) => (stundenWert(byId.get(id)!.intensitaet) === STUNDE_HART) === hart).map(([, v]) => v)));
  const standard = { hart: stufe(true), soft: stufe(false) };
  return {
    proId,
    standard,
    /** Punkte pro Satz einer Übung */
    fuer: (ex: Pick<Exercise, 'id' | 'intensitaet'> | undefined) =>
      ex ? proId[ex.id] ?? (stundenWert(ex.intensitaet) === STUNDE_HART ? standard.hart : standard.soft) : 1
  };
}
