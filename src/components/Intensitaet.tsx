import { INTENSITAET_NAME, type Intensitaet } from '../types';
import { V } from '../variant';

const fmtFaktor = (i: Intensitaet) => V.punkteFaktor({ intensitaet: i }).toLocaleString('de-DE');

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

/** Auswahl 1–5 mit Punkte-Faktor. `nachZeit`: Übung zählt pro Stunde statt pro Satz. */
export function IntensitaetWahl({ value, onChange, nachZeit = false }: { value: Intensitaet; onChange: (v: Intensitaet) => void; nachZeit?: boolean }) {
  const punkte = (V.punkteFaktor({ intensitaet: value }) * (nachZeit ? V.stundenBasis : 1)).toLocaleString('de-DE');
  return (
    <div className="field">
      <span className="label">Intensität und Punkte</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
        {([1, 2, 3, 4, 5] as Intensitaet[]).map((i) => (
          <button key={i} className="chip" aria-pressed={value === i} aria-label={`Intensität ${i}: ${INTENSITAET_NAME[i]}, Faktor ${fmtFaktor(i)}`} onClick={() => onChange(i)}
            style={{ minHeight: 56, padding: 0, fontWeight: 800, fontSize: 17, lineHeight: 1.2 }}>{i}<span style={{ display: 'block', fontSize: 12, fontWeight: 600, opacity: 0.75 }}>×{fmtFaktor(i)}</span></button>
        ))}
      </div>
      <span className="small muted">{value} = {INTENSITAET_NAME[value]}: {punkte} {punkte === '1' ? 'Punkt' : 'Punkte'} pro {nachZeit ? 'Stunde' : 'Satz'}. Gilt auch für frühere Trainings.</span>
    </div>
  );
}
