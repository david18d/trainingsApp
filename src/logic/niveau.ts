// Grobe Einordnung der Testergebnisse in Boulder-Grade (nur LOCKED).
import { V, type TestDef, type Variant } from '../variant';

type Skala = Variant['niveau'];
import type { TestErgebnis } from '../types';
import { testVerlauf } from './tests';

export const GEWICHT = { gut: 3, mittel: 2, grob: 1 } as const;
export const DATENLAGE_TEXT = { gut: 'gute Datenlage', mittel: 'mittlere Datenlage', grob: 'grobe Schätzung' } as const;

/** Lineare Interpolation über Stützpunkte, außerhalb wird die Randstrecke fortgesetzt. */
export function interpol(st: [number, number][], x: number): number {
  if (st.length === 1) return st[0][1];
  let i = 0;
  while (i < st.length - 2 && x > st[i + 1][0]) i++;
  const [x0, y0] = st[i], [x1, y1] = st[i + 1];
  return y0 + ((x - x0) / (x1 - x0 || 1)) * (y1 - y0);
}

function begrenze(idx: number, sk: Skala = V.niveau): number {
  const n = sk?.grade.length ?? 1;
  return Math.max(0, Math.min(n - 1, idx));
}

/** Grad-Index (mit Nachkommastellen) für einen Testwert. */
export function testGrad(def: TestDef, wert: number, sk: Skala = V.niveau): number | null {
  if (!def.niveau) return null;
  return begrenze(interpol(def.niveau.stuetzen, wert), sk);
}

export function gradName(idx: number, sk: Skala = V.niveau): string {
  const g = sk?.grade ?? [];
  return g[Math.round(begrenze(idx, sk))] ?? '';
}

/** Anteil der Boulderer (in %), die mindestens diesen Grad klettern. */
export function topProzent(idx: number, sk: Skala = V.niveau): number {
  const t = sk?.top;
  if (!t) return 100;
  const p = interpol(t, idx);
  return Math.max(0.1, Math.min(100, p));
}

export function formatTop(p: number): string {
  const r = p < 1 ? Math.round(p * 10) / 10 : p < 10 ? Math.round(p * 2) / 2 : Math.round(p);
  return `Top ${String(r).replace('.', ',')} %`;
}

export interface TestNiveau { def: TestDef; wert: number; grad: number; gewicht: number }

/** Letztes Ergebnis jedes Tests mit Einordnung. */
export function testNiveaus(defs: TestDef[], alle: TestErgebnis[], sk: Skala = V.niveau): TestNiveau[] {
  return defs.flatMap((def) => {
    if (!def.niveau) return [];
    const v = testVerlauf(def, alle);
    if (!v.length) return [];
    const wert = v[v.length - 1].wert;
    const grad = testGrad(def, wert, sk);
    return grad === null ? [] : [{ def, wert, grad, gewicht: GEWICHT[def.niveau.datenlage] }];
  });
}

function gewichtet(n: TestNiveau[]): number | null {
  const g = n.reduce((s, x) => s + x.gewicht, 0);
  return g ? n.reduce((s, x) => s + x.grad * x.gewicht, 0) / g : null;
}

/** Gesamtniveau und Niveau je Kategorie, gewichtet nach Datenlage. */
export function niveauGesamt(defs: TestDef[], alle: TestErgebnis[], sk: Skala = V.niveau) {
  const n = testNiveaus(defs, alle, sk);
  const kategorien: Record<string, number> = {};
  for (const k of new Set(n.map((x) => x.def.kategorie))) {
    const g = gewichtet(n.filter((x) => x.def.kategorie === k));
    if (g !== null) kategorien[k] = g;
  }
  return { gesamt: gewichtet(n), kategorien, anzahl: n.length };
}

/** Welcher Testwert ungefähr welchem Grad entspricht (für die Erklärung). */
export function schwellen(def: TestDef, grade: number[], sk: Skala = V.niveau): { grad: string; wert: number }[] {
  const st = def.niveau?.stuetzen;
  if (!st) return [];
  const umgekehrt = st.map(([x, y]) => [y, x] as [number, number]);
  const schritt = def.art === 'prozent_kg' ? 5 : def.eingabe.schritt || 1;
  return grade.map((g) => ({ grad: gradName(g, sk), wert: Math.max(0, Math.round(interpol(umgekehrt, g) / schritt) * schritt) }));
}
