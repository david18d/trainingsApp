import { useState } from 'react';
import { LineChart } from './ui';
import type { Exercise, Session, SessionEintrag } from '../types';
import { formatShort } from '../logic/dates';
import { entryScore, formatScore, hantelVon, sessionDay } from '../logic/rules';
import { paramScore, paramsOf } from '../logic/params';
import { stundenPunkte } from '../logic/points';

const eintraegeVon = (ex: Exercise, sessions: Session[]) =>
  sessions.flatMap((s) => s.eintraege.filter((e) => e.exerciseId === ex.id).map((e) => ({ e, tag: sessionDay(s) })));

const hantelnVon = (e: SessionEintrag[]) => [...new Set(e.map(hantelVon))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));

/** Bestwerte einer Übung, getrennt nach Kurz-/Langhantel; Übungen nach Zeit: längste Session. */
export function bestwerte(ex: Exercise, sessions: Session[]): { hantel: string; text: string }[] {
  const alle = eintraegeVon(ex, sessions).map((x) => x.e);
  const minuten = Math.max(0, ...alle.map((e) => e.minuten ?? 0));
  if (stundenPunkte(ex) && minuten > 0) return [{ hantel: '', text: `${minuten} min` }];
  return hantelnVon(alle).flatMap((hantel) => {
    const best = Math.max(...alle.filter((e) => hantelVon(e) === hantel).map((e) => entryScore(e, ex.messart)));
    return best > 0 ? [{ hantel, text: formatScore(best, ex.messart) }] : [];
  });
}

/** Verlaufskurve einer Übung mit Auswahl von Wert und Hantel. `sessions` älteste zuerst. */
export function UebungsFortschritt({ ex, sessions }: { ex: Exercise; sessions: Session[] }) {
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
  const punkte = param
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
      {params.length > 1 && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Wert">
          {params.map((p) => <button key={p.id} className="chip klein" aria-pressed={p.id === param?.id} onClick={() => setParamId(p.id)}>{p.name}</button>)}
        </div>
      )}
      {param && <p className="small muted">{param.name}{param.einheit ? ` in ${param.einheit}` : ''}{param.proSatz ? ' (bester Satz)' : ''}</p>}
      <LineChart points={punkte} emptyText="Noch keine Werte." />
    </div>
  );
}
