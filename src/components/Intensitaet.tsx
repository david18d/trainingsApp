import { INTENSITAET_NAME, type Intensitaet } from '../types';

export const INTENSITAET_FARBE: Record<Intensitaet, string> = { 1: '#3E8E41', 2: '#6FA136', 3: '#D99A0B', 4: '#E2550B', 5: '#B42318' };

/** Fünf kleine Balken, gefüllt bis zur Intensität. */
export function IntensitaetBalken({ wert, text = false }: { wert: Intensitaet | undefined; text?: boolean }) {
  const w = wert ?? 3;
  const farbe = INTENSITAET_FARBE[w];
  return (
    <span className="row" style={{ gap: 6 }} role="img" aria-label={`Intensität ${w} von 5: ${INTENSITAET_NAME[w]}`}>
      <span style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 2, height: 14 }} aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} style={{ width: 4, height: 4 + i * 2, borderRadius: 2, background: i <= w ? farbe : 'var(--switch-off)' }} />
        ))}
      </span>
      {text && <span className="small" style={{ color: farbe, fontWeight: 700 }}>{INTENSITAET_NAME[w]}</span>}
    </span>
  );
}

/** Auswahl 1–5 */
export function IntensitaetWahl({ value, onChange }: { value: Intensitaet; onChange: (v: Intensitaet) => void }) {
  return (
    <div className="field">
      <span className="label">Intensität</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
        {([1, 2, 3, 4, 5] as Intensitaet[]).map((i) => (
          <button key={i} className="chip" aria-pressed={value === i} aria-label={`Intensität ${i}: ${INTENSITAET_NAME[i]}`} onClick={() => onChange(i)}
            style={{ minHeight: 48, padding: 0, fontWeight: 800, fontSize: 17 }}>{i}</button>
        ))}
      </div>
      <span className="small muted">{value} = {INTENSITAET_NAME[value]}. 1 passt auch an schlechten Tagen, 5 nur wenn alles gut ist.</span>
    </div>
  );
}
