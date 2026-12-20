import { useState } from 'react';
import { Icon } from './Icon';
import { KategorieChips } from './Punkte';
import { IntensitaetBalken } from './Intensitaet';
import type { Exercise, Intensitaet } from '../types';
import { V } from '../variant';

const FILTER = [{ wert: 'alle', name: 'Alle', passt: () => true }, ...V.kategorieFilter];

const norm = (s: string) => s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Durchsuchbare Übungsliste mit Kategorie-Filter. */
export function ExerciseList({ exercises, onPick, icon = 'chevron', hint }: {
  exercises: Exercise[];
  onPick: (e: Exercise) => void;
  icon?: string;
  hint?: (e: Exercise) => string;
}) {
  const [q, setQ] = useState('');
  const [k, setK] = useState('alle');
  /** Gewählte Intensitäten; leer = alle */
  const [stufen, setStufen] = useState<Intensitaet[]>([]);
  const toggle = (i: Intensitaet) => setStufen((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  const words = norm(q).split(/\s+/).filter(Boolean);
  const list = exercises
    .filter((e) => (FILTER.find((f) => f.wert === k) ?? FILTER[0]).passt(e.kategorie))
    .filter((e) => stufen.length === 0 || stufen.includes(e.intensitaet ?? 3))
    .filter((e) => words.every((w) => norm(`${e.name} ${e.beschreibung}`).includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="search">
        <Icon name="search" size={20} />
        <input className="input" type="search" placeholder={`Übung suchen, z. B. ${V.id === 'locked' ? 'Front Lever' : 'Hangboard'}`} aria-label="Übung suchen" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {FILTER.map((f) => (
          <button key={f.wert} className="chip" style={{ minHeight: 36, fontSize: 13 }} aria-pressed={k === f.wert} onClick={() => setK(f.wert)}>
            {f.name}
          </button>
        ))}
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="small muted" style={{ marginRight: 2 }}>Intensität:</span>
        {([1, 2, 3, 4, 5] as Intensitaet[]).map((i) => (
          <button key={i} className="chip" style={{ minHeight: 36, minWidth: 40, padding: '0 10px', fontSize: 13 }} aria-pressed={stufen.includes(i)}
            aria-label={`Intensität ${i}`} onClick={() => toggle(i)}>{i}</button>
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
