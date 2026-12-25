import { useState } from 'react';
import { Icon } from './Icon';
import { LineChart, Segmente } from './ui';
import { db } from '../db';
import { V } from '../variant';
import { formatVolumen, STANDARD_KOERPERGEWICHT, volumen, volumenEinheit, zaehltKoerpergewicht, type Mass } from '../logic/volumen';
import type { Exercise, Session, SessionEintrag } from '../types';
import { formatShort } from '../logic/dates';
import { entryScore, formatScore, hantelVon, sessionDay } from '../logic/rules';
import { paramScore, paramsOf } from '../logic/params';
import { stundenPunkte } from '../logic/points';

const eintraegeVon = (ex: Exercise, sessions: Session[]) =>
  sessions.flatMap((s) => s.eintraege.filter((e) => e.exerciseId === ex.id).map((e) => ({ e, tag: sessionDay(s) })));

const hantelnVon = (e: SessionEintrag[]) => [...new Set(e.map(hantelVon))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));

const MASS_KEY = `${V.speicher}-fortschritt`;
/** Gewicht oder Volumen; die App merkt sich die Wahl. */
export function useMass(): [Mass, (m: Mass) => void] {
  const [mass, setMass] = useState<Mass>(() => (localStorage.getItem(MASS_KEY) === 'volumen' ? 'volumen' : 'gewicht'));
  return [mass, (m) => { localStorage.setItem(MASS_KEY, m); setMass(m); }];
}

export function MassWahl({ wert, onChange }: { wert: Mass; onChange: (m: Mass) => void }) {
  return <Segmente label="Fortschritt nach" wert={wert} onChange={onChange} optionen={[{ id: 'gewicht', name: 'Gewicht' }, { id: 'volumen', name: 'Volumen' }]} />;
}

export function UebungStern({ ex, onChange }: { ex: Exercise; onChange?: (favorit: boolean) => void }) {
  const an = !!ex.favorit;
  return (
    <button className="icon-btn blass" aria-label={an ? `${ex.name} aus Favoriten entfernen` : `${ex.name} als Favorit markieren`} aria-pressed={an}
      style={{ color: an ? 'var(--orange)' : 'var(--soft)' }} onClick={() => { void db.exercises.update(ex.id, { favorit: !an }); onChange?.(!an); }}>
      <Icon name="star" size={22} filled={an} />
    </button>
  );
}

/**
 * Bestwerte einer Übung, getrennt nach Kurz-/Langhantel; Übungen nach Zeit: längste Session.
 * Nach Gewicht: schwerster Satz, nach Volumen: stärkstes Training.
 */
export function bestwerte(ex: Exercise, sessions: Session[], mass: Mass = 'gewicht', koerpergewicht?: number): { hantel: string; text: string }[] {
  const alle = eintraegeVon(ex, sessions).map((x) => x.e);
  const minuten = Math.max(0, ...alle.map((e) => e.minuten ?? 0));
  if (stundenPunkte(ex) && minuten > 0) return [{ hantel: '', text: `${minuten} min` }];
  if (mass === 'volumen') {
    const einheit = volumenEinheit(ex, alle);
    return hantelnVon(alle).flatMap((hantel) => {
      const best = Math.max(...alle.filter((e) => hantelVon(e) === hantel).map((e) => volumen(ex, e, einheit, koerpergewicht)));
      return best > 0 ? [{ hantel, text: formatVolumen(best, einheit) }] : [];
    });
  }
  return hantelnVon(alle).flatMap((hantel) => {
    const best = Math.max(...alle.filter((e) => hantelVon(e) === hantel).map((e) => entryScore(e, ex.messart)));
    return best > 0 ? [{ hantel, text: formatScore(best, ex.messart) }] : [];
  });
}

/** Verlaufskurve einer Übung mit Auswahl von Wert und Hantel. `sessions` älteste zuerst. */
export function UebungsFortschritt({ ex, sessions, mass, koerpergewicht = STANDARD_KOERPERGEWICHT }: { ex: Exercise; sessions: Session[]; mass: Mass; koerpergewicht?: number }) {
  const [paramId, setParamId] = useState('');
  const [hantelSel, setHantelSel] = useState<string | null>(null);
  const alle = eintraegeVon(ex, sessions);

  if (stundenPunkte(ex) && alle.some((x) => x.e.minuten !== undefined)) {
    return (
      <div className="stack">
        <p className="small muted">Minuten pro Session</p>
        <LineChart points={alle.flatMap(({ e, tag }) => (e.minuten ? [{ label: formatShort(tag), value: e.minuten }] : []))} emptyText="Noch keine Werte." />
      </div>
    );
  }

  const params = paramsOf(ex).filter((p) => p.typ === 'zahl');
  const param = params.find((p) => p.id === paramId) ?? params[0];
  // Kurz-/Langhantel getrennt; Standard: zuletzt benutzte
  const hanteln = hantelnVon(alle.map((x) => x.e));
  const hantel = hantelSel !== null && hanteln.includes(hantelSel) ? hantelSel : alle.length ? hantelVon(alle[alle.length - 1].e) : '';
  const einheit = volumenEinheit(ex, alle.map((x) => x.e));
  const nachVolumen = mass === 'volumen';
  const punkte = nachVolumen
    ? alle.filter(({ e }) => hantelVon(e) === hantel).flatMap(({ e, tag }) => {
        const value = volumen(ex, e, einheit, koerpergewicht);
        return value > 0 ? [{ label: formatShort(tag), value }] : [];
      })
    : param
    ? alle.filter(({ e }) => hantelVon(e) === hantel).flatMap(({ e, tag }) => {
        const value = paramScore(e, param);
        return value === undefined ? [] : [{ label: formatShort(tag), value }];
      })
    : [];
  return (
    <div className="stack">
      {hanteln.length > 1 && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Hantel">
          {hanteln.map((h) => <button key={h} className="chip klein" aria-pressed={h === hantel} onClick={() => setHantelSel(h)}>{h || 'Ohne Angabe'}</button>)}
        </div>
      )}
      {!nachVolumen && params.length > 1 && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Wert">
          {params.map((p) => <button key={p.id} className="chip klein" aria-pressed={p.id === param?.id} onClick={() => setParamId(p.id)}>{p.name}</button>)}
        </div>
      )}
      {nachVolumen && (
        <p className="small muted">
          {einheit === 'kg' ? 'Gewicht × Wiederholungen pro Training, in kg' : einheit === 's' ? 'Sekunden pro Training, alle Sätze zusammen' : 'Wiederholungen pro Training, alle Sätze zusammen'}
          {zaehltKoerpergewicht(ex) ? `. Dein Körpergewicht zählt mit (${String(koerpergewicht).replace('.', ',')} kg, siehe Einstellungen).` : ''}
        </p>
      )}
      {!nachVolumen && param && <p className="small muted">{param.name}{param.einheit ? ` in ${param.einheit}` : ''}{param.proSatz ? ' (bester Satz)' : ''}</p>}
      <LineChart points={punkte} emptyText="Noch keine Werte." />
    </div>
  );
}
