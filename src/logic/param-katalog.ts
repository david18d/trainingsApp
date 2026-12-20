// Parameter-Katalog ohne weitere Abhängigkeiten (wird von den Vorlagen beim Laden gebraucht).
import type { ParamDef } from '../types';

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
  { id: 'schmerz', name: 'Schmerz danach', einheit: '', typ: 'zahl', proSatz: true, schritt: 1 },
  { id: 'grad', name: 'Grad', einheit: '', typ: 'text', proSatz: true },
  { id: 'hantel', name: 'Hantel', einheit: '', typ: 'auswahl', proSatz: false, optionen: ['Kurzhantel', 'Langhantel'] }
];

export function katalog(id: string): ParamDef {
  return PARAM_KATALOG.find((p) => p.id === id)!;
}
