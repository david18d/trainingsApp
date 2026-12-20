import { useState } from 'react';
import { Icon } from './Icon';
import { zielText } from '../logic/plan';
import { V } from '../variant';
import type { Exercise, Unit } from '../types';

/** Übungen eines Trainings; jede lässt sich antippen und zeigt dann ihre Erklärung. */
export function UebungenListe({ unit, exercises }: { unit: Unit; exercises: Exercise[] }) {
  const [offen, setOffen] = useState<number | null>(null);
  return (
    <div className="stack" style={{ gap: 10, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
      {unit.items.map((it, i) => {
        const ex = exercises.find((e) => e.id === it.exerciseId);
        if (!ex) return null;
        const auf = offen === i;
        return (
          <div key={i} className="stack" style={{ gap: 2, cursor: 'pointer' }} role="button" tabIndex={0} aria-expanded={auf}
            onClick={() => setOffen(auf ? null : i)}>
            <span className="spread" style={{ gap: 8 }}>
              <span style={{ fontWeight: 600 }}>{ex.name}</span>
              <span style={{ color: 'var(--soft)', display: 'flex', transform: auf ? 'rotate(-90deg)' : 'rotate(90deg)', transition: 'transform .15s' }}><Icon name="chevron" size={14} /></span>
            </span>
            <span className="small muted">{zielText(it, ex)} · {V.kategorieName(ex.kategorie)}</span>
            {auf && <p style={{ fontSize: 14, lineHeight: 1.5, marginTop: 4 }}>{ex.beschreibung || 'Keine Beschreibung.'}</p>}
          </div>
        );
      })}
    </div>
  );
}
