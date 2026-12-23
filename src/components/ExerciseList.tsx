import { useState } from 'react';
import { Icon } from './Icon';
import { KategorieText } from './Punkte';
import { IntensitaetBalken } from './Intensitaet';
import type { Exercise, Intensitaet } from '../types';
import { V } from '../variant';

const FILTER = [{ wert: 'alle', name: 'Alle', passt: () => true }, ...V.kategorieFilter];

const norm = (s: string) => s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Durchsuchbare Übungsliste mit Kategorie-Filter. */
export function ExerciseList({ exercises, onPick, icon = 'chevron', hint, pausierteZuerst = false, haeufige = [], onNeu }: {
  exercises: Exercise[];
  onPick: (e: Exercise) => void;
  icon?: string;
  hint?: (e: Exercise) => string;
  pausierteZuerst?: boolean;
  /** Abschnitt ganz oben, solange nicht gesucht oder gefiltert wird */
  haeufige?: Exercise[];
  /** Neue Übung mit dem gesuchten Namen anlegen */
  onNeu?: (name: string, kategorie: string) => void;
}) {
  const [q, setQ] = useState('');
  const [k, setK] = useState('alle');
  const [filterOffen, setFilterOffen] = useState(false);
  /** Gewählte Intensitäten; leer = alle */
  const [stufen, setStufen] = useState<Intensitaet[]>([]);
  const toggle = (i: Intensitaet) => setStufen((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  const words = norm(q).split(/\s+/).filter(Boolean);
  // Treffer im Namen vor Treffern in der Beschreibung
  const imNamen = (e: Exercise) => Number(words.length > 0 && words.every((w) => norm(e.name).includes(w)));
  const list = exercises
    .filter((e) => (FILTER.find((f) => f.wert === k) ?? FILTER[0]).passt(e.kategorie))
    .filter((e) => stufen.length === 0 || stufen.includes(e.intensitaet ?? 3))
    .filter((e) => words.every((w) => norm(`${e.name} ${e.beschreibung}`).includes(w)))
    .sort((a, b) => imNamen(b) - imNamen(a) || (pausierteZuerst ? Number(b.pausiert) - Number(a.pausiert) : 0) || a.name.localeCompare(b.name, 'de'));

  const zeile = (e: Exercise) => (
    <button key={e.id} className="zeile" style={{ opacity: e.pausiert ? 0.6 : 1 }} onClick={() => onPick(e)}>
      <span className="grow">
        <span className="titel">{e.name}</span>
        <span className="row" style={{ gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
          <KategorieText kategorie={e.kategorie} />
          <IntensitaetBalken wert={e.intensitaet} />
          {hint?.(e) && <span className="small muted">{hint(e)}</span>}
        </span>
      </span>
      <Icon name={icon} size={16} />
    </button>
  );

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 8 }}>
        <div className="search" style={{ flex: 1 }}>
          <Icon name="search" size={20} />
          <input className="input" type="search" placeholder="Übung suchen" aria-label="Übung suchen" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button className="icon-btn" style={{ width: 48, height: 48, borderRadius: 14, ...(stufen.length ? { color: 'var(--orange)', borderColor: 'var(--orange)' } : {}) }} aria-label="Nach Intensität filtern" aria-expanded={filterOffen} onClick={() => setFilterOffen(!filterOffen)}><Icon name="filter" size={20} /></button>
      </div>
      {filterOffen && (
        <div className="spread">
          <span className="small muted">Intensität</span>
          <span className="row" style={{ gap: 6 }}>
            {([1, 2, 3, 4, 5] as Intensitaet[]).map((i) => (
              <button key={i} className="chip klein" style={{ minWidth: 44 }} aria-pressed={stufen.includes(i)} aria-label={`Intensität ${i}`} onClick={() => toggle(i)}>{i}</button>
            ))}
          </span>
        </div>
      )}
      <div className="row chip-scroll" style={{ gap: 6 }}>
        {FILTER.map((f) => <button key={f.wert} className="chip klein" aria-pressed={k === f.wert} onClick={() => setK(f.wert)}>{f.name}</button>)}
      </div>
      {onNeu && q.trim() && !exercises.some((e) => norm(e.name) === norm(q.trim())) && (
        <button className="btn small secondary" style={{ width: '100%' }} onClick={() => onNeu(q.trim(), k === 'alle' ? '' : k)}><Icon name="plus" size={18} /> „{q.trim()}“ neu anlegen</button>
      )}
      {haeufige.length > 0 && !q.trim() && k === 'alle' && stufen.length === 0 && (
        <>
          <span className="eyebrow">Machst du oft</span>
          <div className="card liste">{haeufige.map(zeile)}</div>
          <span className="eyebrow" style={{ marginTop: 6 }}>Alle Übungen</span>
        </>
      )}
      {list.length > 0 ? <div className="card liste">{list.map(zeile)}</div> : <p className="muted">Keine Übung gefunden.</p>}
    </div>
  );
}
