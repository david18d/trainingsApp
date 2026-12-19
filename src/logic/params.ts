import type { Exercise, Messart, ParamDef, ParamWert, SatzWert, SessionEintrag } from '../types';

/** Parameter zur Auswahl. Die IDs wdh, sekunden und gewicht liegen direkt im Satz. */
export const PARAM_KATALOG: ParamDef[] = [
  { id: 'wdh', name: 'Wiederholungen', einheit: 'Wdh.', typ: 'zahl', proSatz: true, schritt: 1 },
  { id: 'sekunden', name: 'Zeit', einheit: 's', typ: 'zahl', proSatz: true, schritt: 1 },
  { id: 'gewicht', name: 'Gewicht', einheit: 'kg', typ: 'zahl', proSatz: true, schritt: 0.5 },
  { id: 'entlastung', name: 'Entlastung', einheit: 'kg', typ: 'zahl', proSatz: true, schritt: 0.5 },
  { id: 'leiste', name: 'Leistentiefe', einheit: 'mm', typ: 'zahl', proSatz: false, schritt: 1 },
  { id: 'griff', name: 'Griffart', einheit: '', typ: 'text', proSatz: false },
  { id: 'band', name: 'Bandstärke', einheit: '', typ: 'text', proSatz: false },
  { id: 'hoehe', name: 'Erhöhung', einheit: 'cm', typ: 'zahl', proSatz: false, schritt: 5 },
  { id: 'schmerz', name: 'Schmerz danach', einheit: '', typ: 'zahl', proSatz: true, schritt: 1 }
];

const CORE = ['wdh', 'sekunden', 'gewicht'] as const;
type CoreId = (typeof CORE)[number];
const isCore = (id: string): id is CoreId => (CORE as readonly string[]).includes(id);

export function katalog(id: string): ParamDef {
  return PARAM_KATALOG.find((p) => p.id === id)!;
}

/** Parameter, die zur Messart gehören und nicht entfernt werden können. */
export function mainParamIds(messart: Messart): string[] {
  if (messart === 'wdh') return ['wdh'];
  if (messart === 'zeit') return ['sekunden'];
  if (messart === 'routen') return ['schmerz'];
  return ['gewicht', 'wdh'];
}

/** Alle Parameter einer Übung, Hauptwerte immer zuerst und immer enthalten. */
export function paramsOf(ex: Pick<Exercise, 'messart' | 'parameter'>): ParamDef[] {
  const main = mainParamIds(ex.messart).map(katalog);
  const rest = (ex.parameter ?? []).filter((p) => !main.some((m) => m.id === p.id));
  return [...main, ...rest];
}

export function setParams(ex: Exercise): ParamDef[] {
  return paramsOf(ex).filter((p) => p.proSatz);
}

export function exerciseParams(ex: Exercise): ParamDef[] {
  return paramsOf(ex).filter((p) => !p.proSatz);
}

export function getSetValue(set: SatzWert, id: string): ParamWert | undefined {
  return isCore(id) ? set[id] : set.werte?.[id];
}

export function withSetValue<T extends SatzWert>(set: T, id: string, v: ParamWert | undefined): T {
  if (isCore(id)) return { ...set, [id]: typeof v === 'number' ? v : undefined };
  const werte = { ...(set.werte ?? {}) };
  if (v === undefined || v === '') delete werte[id];
  else werte[id] = v;
  return { ...set, werte };
}

/** Bester Zahlenwert eines Parameters in einem Eintrag (für Diagramme). */
export function paramScore(entry: SessionEintrag, p: ParamDef): number | undefined {
  if (p.typ !== 'zahl') return undefined;
  if (!p.proSatz) {
    const v = entry.werte?.[p.id];
    return typeof v === 'number' ? v : undefined;
  }
  const vals = entry.saetze.map((s) => getSetValue(s, p.id)).filter((v): v is number => typeof v === 'number');
  return vals.length ? Math.max(...vals) : undefined;
}

export function formatValue(v: ParamWert | undefined, p: ParamDef): string {
  if (v === undefined || v === '') return '–';
  return p.einheit ? `${String(v).replace('.', ',')} ${p.einheit}` : String(v);
}
