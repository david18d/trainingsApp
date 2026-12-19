import { useState } from 'react';
import { Icon } from './Icon';
import { KategorieChips } from './Punkte';
import { IntensitaetBalken } from './Intensitaet';
import { KATEGORIE_NAME, type Exercise, type Intensitaet, type Kategorie } from '../types';

const FILTER: (Kategorie | 'alle')[] = ['alle', 'gesundheit', 'bouldern', 'beide'];

const norm = (s: string) => s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Durchsuchbare Übungsliste mit Kategorie-Filter. */
export function ExerciseList({ exercises, onPick, icon = 'chevron', hint }: {
  exercises: Exercise[];
  onPick: (e: Exercise) => void;
  icon?: string;
  hint?: (e: Exercise) => string;
}) {
  const [q, setQ] = useState('');
  const [k, setK] = useState<Kategorie | 'alle'>('alle');
  const [maxI, setMaxI] = useState<Intensitaet>(5);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const list = exercises
    .filter((e) => k === 'alle' || e.kategorie === k)
    .filter((e) => (e.intensitaet ?? 3) <= maxI)
    .filter((e) => words.every((w) => norm(`${e.name} ${e.beschreibung}`).includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="search">
        <Icon name="search" size={20} />
        <input className="input" type="search" placeholder="Übung suchen, z. B. Hangboard" aria-label="Übung suchen" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {FILTER.map((f) => (
          <button key={f} className="chip" style={{ minHeight: 36, fontSize: 13 }} aria-pressed={k === f} onClick={() => setK(f)}>
            {f === 'alle' ? 'Alle' : f === 'beide' ? 'Beides' : KATEGORIE_NAME[f]}
          </button>
        ))}
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="small muted" style={{ marginRight: 2 }}>Intensität bis</span>
        {([1, 2, 3, 4, 5] as Intensitaet[]).map((i) => (
          <button key={i} className="chip" style={{ minHeight: 36, minWidth: 40, padding: '0 10px', fontSize: 13 }} aria-pressed={maxI === i}
            aria-label={`Intensität bis ${i}`} onClick={() => setMaxI(i)}>{i}</button>
        ))}
      </div>
      <span className="small muted">{list.length} {list.length === 1 ? 'Übung' : 'Übungen'}</span>
      {list.map((e) => (
        <button key={e.id} className="link-row" style={{ opacity: e.pausiert ? 0.6 : 1, minHeight: 56 }} onClick={() => onPick(e)}>
          <span className="grow" style={{ minWidth: 0 }}>
            <span style={{ display: 'block' }}>{e.name}</span>
            <span className="row" style={{ gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
              <KategorieChips kategorie={e.kategorie} />
              <IntensitaetBalken wert={e.intensitaet} />
              {hint && <span className="small muted" style={{ fontWeight: 500 }}>{hint(e)}</span>}
            </span>
          </span>
          <span style={{ color: 'var(--soft)', display: 'flex' }}><Icon name={icon} size={18} /></span>
        </button>
      ))}
      {list.length === 0 && <p className="muted">Keine Übung gefunden.</p>}
    </div>
  );
}
