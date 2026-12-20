// Tests (LOCKED): Max Hang, Klimmzug 2RM, Front Lever, Grade …
import type { TestErgebnis } from '../types';
import type { TestDef } from '../variant';

/** Vergleichbarer Wert: bei % KG-Tests die Gesamtlast in Prozent des Körpergewichts. */
export function testWert(def: TestDef, e: TestErgebnis): number | null {
  if (def.art !== 'prozent_kg') return e.wert;
  if (!e.koerpergewicht) return null;
  return Math.round(((e.koerpergewicht + e.wert) / e.koerpergewicht) * 1000) / 10;
}

export function formatTestWert(def: TestDef, v: number): string {
  if (def.art === 'prozent_kg') return `${String(v).replace('.', ',')} %`;
  if (def.art === 'stufe' || def.art === 'grad') return def.stufen?.[Math.round(v)] ?? String(v);
  return `${String(v).replace('.', ',')}${def.eingabe.einheit ? ` ${def.eingabe.einheit}` : ''}`;
}

/** Rohwert, wie eingegeben (z. B. „+25 kg“). */
export function formatEingabe(def: TestDef, e: TestErgebnis): string {
  if (def.art === 'prozent_kg') return `${e.wert >= 0 ? '+' : '−'}${String(Math.abs(e.wert)).replace('.', ',')} kg`;
  return formatTestWert(def, e.wert);
}

/** Ergebnisse eines Tests, älteste zuerst. */
export function testVerlauf(def: TestDef, alle: TestErgebnis[]): { e: TestErgebnis; wert: number }[] {
  return alle
    .filter((e) => e.testId === def.id)
    .sort((a, b) => a.datum.localeCompare(b.datum) || a.id.localeCompare(b.id))
    .flatMap((e) => {
      const wert = testWert(def, e);
      return wert === null ? [] : [{ e, wert }];
    });
}

export function besterWert(def: TestDef, alle: TestErgebnis[]): number | null {
  const v = testVerlauf(def, alle).map((x) => x.wert);
  return v.length ? Math.max(...v) : null;
}

export function testBestwerte(defs: TestDef[], alle: TestErgebnis[]): Record<string, number> {
  const r: Record<string, number> = {};
  for (const d of defs) {
    const b = besterWert(d, alle);
    if (b !== null) r[d.id] = b;
  }
  return r;
}
