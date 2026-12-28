import { useState } from 'react';
import { db, newId } from '../db';
import { ExerciseList } from './ExerciseList';
import { bestwerte } from './UebungsFortschritt';
import { haeufigeUebungen } from '../logic/plan';
import { paramsOf } from '../logic/params';
import { IntensitaetWahl } from './Intensitaet';
import { MESSART_NAME, type Exercise, type Intensitaet, type Messart, type Session } from '../types';
import { kategorieTeile, V } from '../variant';

/** Übung auswählen: häufige zuerst, dann alle; fehlt eine, wird sie direkt hier angelegt. */
export function UebungWahl({ exercises, sessions, ohne = [], onPick }: { exercises: Exercise[]; sessions: Session[]; ohne?: string[]; onPick: (e: Exercise) => void }) {
  const [neu, setNeu] = useState<{ name: string; kategorie: string } | null>(null);
  const [jetzt] = useState(() => Date.now());
  const waehlbar = exercises.filter((e) => !e.geloescht && !e.pausiert);
  const haeufige = haeufigeUebungen(waehlbar.filter((e) => !ohne.includes(e.id)), sessions, jetzt);
  if (neu) return <KurzAnlegen start={neu} onFertig={onPick} onAbbruch={() => setNeu(null)} />;
  return (
    <ExerciseList exercises={waehlbar} haeufige={haeufige} icon="plus" onPick={onPick} onNeu={(name, kategorie) => setNeu({ name, kategorie })}
      hint={(e) => bestwerte(e, sessions)[0]?.text ?? ''} />
  );
}

export const MESSARTEN: Messart[] = ['gewicht_wdh', 'wdh', 'zeit', 'gewicht_zeit', 'routen'];

/** Punkte-Arten wählen, höchstens zwei. */
export function KategorieKnoepfe({ value, onChange }: { value: string; onChange: (k: string) => void }) {
  const teile = kategorieTeile(value);
  const toggle = (id: string) => {
    const next = teile.includes(id) ? teile.filter((t) => t !== id) : [...teile, id].slice(-2);
    onChange(V.punkteArten.map((a) => a.id).filter((a) => next.includes(a)).join('+'));
  };
  return (
    <div className="grid3" style={{ gap: 6 }}>
      {V.punkteArten.map((a) => <button key={a.id} className="chip" style={{ fontSize: 13, padding: '0 4px' }} aria-pressed={teile.includes(a.id)} onClick={() => toggle(a.id)}>{a.name}</button>)}
    </div>
  );
}

/** Neue Übung mit dem Nötigsten: Name, was gezählt wird, wofür sie ist. */
function KurzAnlegen({ start, onFertig, onAbbruch }: { start: { name: string; kategorie: string }; onFertig: (e: Exercise) => void; onAbbruch: () => void }) {
  const [name, setName] = useState(start.name);
  const [kategorie, setKategorie] = useState(start.kategorie);
  const [messart, setMessart] = useState<Messart>('gewicht_wdh');
  const [intensitaet, setIntensitaet] = useState<Intensitaet>(3);
  const anlegen = async () => {
    const ex: Exercise = { id: newId(), name: name.trim(), kategorie, intensitaet, messart, beschreibung: '', vordefiniert: false, pausiert: false };
    ex.parameter = paramsOf(ex);
    await db.exercises.put(ex);
    onFertig(ex);
  };
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="field">
        <label htmlFor="neu-name">Neue Übung</label>
        <input id="neu-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <span className="label">Was zählst du?</span>
        <div className="grid2" style={{ gap: 6 }}>
          {MESSARTEN.map((m) => <button key={m} className="chip" style={{ fontSize: 13, padding: '0 4px' }} aria-pressed={messart === m} onClick={() => setMessart(m)}>{MESSART_NAME[m]}</button>)}
        </div>
      </div>
      <div className="field">
        <span className="label">Wofür?</span>
        <KategorieKnoepfe value={kategorie} onChange={setKategorie} />
      </div>
      <IntensitaetWahl value={intensitaet} nachZeit={messart === 'routen'} onChange={setIntensitaet} />
      <button className="btn" disabled={!name.trim() || !kategorie} onClick={anlegen}>Anlegen und hinzufügen</button>
      <button className="btn ghost" onClick={onAbbruch}>Zurück zur Suche</button>
    </div>
  );
}
