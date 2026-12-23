import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { refresh } from '../logic/engine';
import { Icon } from '../components/Icon';
import { LineChart, painColors } from '../components/ui';
import type { Exercise, Session, Unit, WochenStatusArt } from '../types';
import { useApp } from '../app-context';
import { fortsetzenDraft } from './TrainingScreen';
import { clearDraft, loadDraft, saveDraft } from './training-draft';
import { addDays, dayKey, formatDuration, formatShort, weekStart } from '../logic/dates';
import { hantelVon, sessionDay } from '../logic/rules';
import { paramScore, paramsOf } from '../logic/params';
import { punkteVerlauf, sessionPunkte, wochenPunkte } from '../logic/points';
import { PunkteBalken, PunkteChips, PunkteLegende } from '../components/Punkte';
import { V } from '../variant';

const STATUS: Record<WochenStatusArt | 'laufend', { label: string; icon: string; bg: string; fg: string }> = {
  erreicht: { label: 'Ziel erreicht', icon: 'check', bg: 'var(--orange)', fg: 'var(--on-accent)' },
  schmerzwoche: { label: 'Schutzwoche – Serie bleibt', icon: 'shield', bg: 'var(--green-soft)', fg: '#2F6B32' },
  joker: { label: 'Joker – Serie bleibt', icon: 'joker', bg: 'var(--peach)', fg: 'var(--orange-deep)' },
  verpasst: { label: 'Neuer Anlauf', icon: 'restart', bg: 'var(--track)', fg: 'var(--muted)' },
  laufend: { label: 'Diese Woche', icon: 'flame', bg: 'var(--done-bg)', fg: 'var(--orange-dark)' }
};

export function HistoryScreen() {
  const [range, setRange] = useState<30 | 90>(30);
  const [exId, setExId] = useState<string>('');
  const [paramId, setParamId] = useState<string>('');
  const [offen, setOffen] = useState<Session | null>(null);
  const [hantelSel, setHantelSel] = useState<string | null>(null);
  const data = useLiveQuery(async () => {
    const [sessions, painLogs, weeks, units, exercises] = await Promise.all([
      db.sessions.orderBy('datum').toArray(),
      db.painLogs.orderBy('datum').toArray(),
      db.weekStatus.toArray(),
      db.units.toArray(),
      db.exercises.toArray()
    ]);
    return { sessions, painLogs, weeks, units, exercises };
  }, []);
  if (!data) return <div className="screen" />;
  const { sessions, painLogs, weeks, units, exercises } = data;
  const today = dayKey();

  const from = addDays(today, -range + 1);
  const painPoints = painLogs.filter((p) => p.datum >= from).map((p) => ({ label: formatShort(p.datum), value: p.stufe, color: painColors(p.stufe).solid }));

  const trained = exercises.filter((e) => sessions.some((s) => s.eintraege.some((x) => x.exerciseId === e.id)));
  const selected = trained.find((e) => e.id === exId) ?? trained[0];
  const numParams = selected ? paramsOf(selected).filter((p) => p.typ === 'zahl') : [];
  const param = numParams.find((p) => p.id === paramId) ?? numParams[0];
  // Kurz-/Langhantel getrennt; Standard: zuletzt benutzte
  const exEintraege = selected ? sessions.flatMap((s) => s.eintraege.filter((x) => x.exerciseId === selected.id)) : [];
  const hanteln = [...new Set(exEintraege.map(hantelVon))].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));
  const hantel = hantelSel !== null && hanteln.includes(hantelSel) ? hantelSel : exEintraege.length ? hantelVon(exEintraege[exEintraege.length - 1]) : '';
  const exPoints = selected && param
    ? sessions.flatMap((s) => {
        const entry = s.eintraege.find((x) => x.exerciseId === selected.id && hantelVon(x) === hantel);
        const value = entry ? paramScore(entry, param) : undefined;
        return value === undefined ? [] : [{ label: formatShort(sessionDay(s)), value }];
      })
    : [];
  const exUnit = param ? `${param.name}${param.einheit ? ` in ${param.einheit}` : ''}${param.proSatz ? ' (bester Satz)' : ''}` : '';

  // Wochenliste: laufende Woche + bewertete Wochen, neueste zuerst
  const current = weekStart(today);
  const weekKeys = [current, ...weeks.map((w) => w.wocheStart).sort().reverse()].filter((w, i, a) => a.indexOf(w) === i);

  return (
    <div className="screen">
      <h1>Verlauf</h1>

      <section className="card stack">
        <h2>Punkte pro Woche</h2>
        <PunkteBalken daten={punkteVerlauf(sessions, exercises, today, 12).map((w) => ({ label: formatShort(w.woche), punkte: w.punkte }))} />
        <PunkteLegende />
      </section>

      {V.schmerz && <section className="card stack">
        <div className="spread">
          <h2>Schmerzverlauf</h2>
          <div className="row" style={{ gap: 6 }}>
            {([30, 90] as const).map((r) => (
              <button key={r} className="chip" style={{ minHeight: 36, fontSize: 13 }} aria-pressed={range === r} onClick={() => setRange(r)}>{r} Tage</button>
            ))}
          </div>
        </div>
        <LineChart points={painPoints} max={10} emptyText="Noch keine Einträge in diesem Zeitraum." color="#B9A796" />
      </section>}

      <section className="card stack">
        <h2>Fortschritt pro Übung</h2>
        {trained.length === 0 ? (
          <p className="muted">Nach deinem ersten Training siehst du hier, wie du stärker wirst.</p>
        ) : (
          <>
            <select className="input" aria-label="Übung auswählen" value={selected?.id} onChange={(e) => { setExId(e.target.value); setParamId(''); setHantelSel(null); }}>
              {trained.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            {numParams.length > 1 && (
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {numParams.map((p) => (
                  <button key={p.id} className="chip" style={{ minHeight: 36, fontSize: 13 }} aria-pressed={p.id === param?.id} onClick={() => setParamId(p.id)}>{p.name}</button>
                ))}
              </div>
            )}
            {hanteln.length > 1 && (
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Hantel">
                {hanteln.map((h) => (
                  <button key={h} className="chip" style={{ minHeight: 36, fontSize: 13 }} aria-pressed={h === hantel} onClick={() => setHantelSel(h)}>{h || 'Ohne Angabe'}</button>
                ))}
              </div>
            )}
            <p className="small muted">{exUnit}{hantel && hanteln.length > 1 ? ` · ${hantel}` : ''}</p>
            <LineChart points={exPoints} emptyText="Noch keine Werte." />
          </>
        )}
      </section>

      <section className="stack">
        <h2>Wochen</h2>
        {sessions.length === 0 && <p className="muted">Hier erscheinen deine Trainings, Woche für Woche.</p>}
        {sessions.length > 0 && weekKeys.map((w) => {
          const st = w === current ? 'laufend' : weeks.find((x) => x.wocheStart === w)?.status ?? 'verpasst';
          const s = STATUS[st];
          const inWeek = sessions.filter((x) => weekStart(sessionDay(x)) === w).reverse();
          return (
            <div key={w} className="card tight stack" style={{ gap: 10 }}>
              <div className="row">
                <span className="week-dot" style={{ background: s.bg, color: s.fg }}><Icon name={s.icon} size={18} stroke={2.4} /></span>
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 700 }}>{formatShort(w)} – {formatShort(addDays(w, 6))}</p>
                  <p className="small muted">{s.label} · {inWeek.length} {inWeek.length === 1 ? 'Training' : 'Trainings'}</p>
                </div>
                {V.id === 'backup' && <PunkteChips punkte={wochenPunkte(sessions, exercises, w)} />}
              </div>
              {V.id !== 'backup' && <div style={{ paddingLeft: 48 }}><PunkteChips punkte={wochenPunkte(sessions, exercises, w)} /></div>}
              {inWeek.map((x) => (
                <div key={x.id} className="stack small" style={{ paddingLeft: 48, gap: 4, cursor: V.schmerz ? undefined : 'pointer' }}
                  {...(V.schmerz ? {} : { role: 'button', tabIndex: 0, 'aria-label': `Training vom ${formatShort(sessionDay(x))} öffnen`, onClick: () => setOffen(x) })}>
                  <div className="spread">
                    <span>{formatShort(sessionDay(x))} · {units.find((u) => u.id === x.unitId)?.name ?? x.unitName ?? 'Training'}</span>
                    <span className="muted row" style={{ gap: 4 }}>{formatDuration(x.dauer)} Min.{!V.schmerz && <Icon name="chevron" size={16} />}</span>
                  </div>
                  <PunkteChips punkte={sessionPunkte(x, exercises)} />
                </div>
              ))}
            </div>
          );
        })}
      </section>
      {offen && <TrainingDetail s={offen} units={units} exercises={exercises} sessions={sessions} onClose={() => setOffen(null)} />}
    </div>
  );
}

/** LOCKED: gespeichertes Training ansehen und weitertrainieren. */
function TrainingDetail({ s, units, exercises, sessions, onClose }: { s: Session; units: Unit[]; exercises: Exercise[]; sessions: Session[]; onClose: () => void }) {
  const app = useApp();
  const unit = units.find((u) => u.id === s.unitId);
  const laufend = loadDraft();
  const anderesOffen = !!laufend && laufend.sessionId !== s.id;
  const [loeschen, setLoeschen] = useState(false);
  const weiter = () => {
    if (!unit) return;
    saveDraft(laufend && laufend.sessionId === s.id ? laufend : fortsetzenDraft(s, unit, exercises, sessions));
    onClose();
    app.push({ name: 'training', unitId: unit.id });
  };
  return (
    <div className="celebrate-backdrop" onClick={onClose}>
      <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={(e) => e.stopPropagation()} style={{ animation: 'none', textAlign: 'left', alignItems: 'stretch' }}>
        <div>
          <h2 id="detail-title">{unit?.name ?? s.unitName ?? 'Training'}</h2>
          <p className="muted small">{formatShort(sessionDay(s))} · {formatDuration(s.dauer)} Min.</p>
        </div>
        <div className="stack small" style={{ gap: 6 }}>
          {s.eintraege.map((e, i) => {
            const ex = exercises.find((x) => x.id === e.exerciseId);
            const n = e.saetze.length;
            return (
              <div key={i} className="spread">
                <span>{ex?.name ?? 'Übung'}</span>
                <span className="muted">{e.minuten !== undefined ? `${e.minuten} min${n ? ` · ${n} ${V.routen.mehrzahl}` : ''}` : `${n} ${ex?.messart === 'routen' ? V.routen.mehrzahl : n === 1 ? 'Satz' : 'Sätze'}`}</span>
              </div>
            );
          })}
        </div>
        {unit && anderesOffen && <p className="notice warn small">Du hast noch ein anderes Training offen. Das wird dabei verworfen.</p>}
        {unit ? (
          <button className="btn" onClick={weiter}>Weitertrainieren</button>
        ) : (
          <p className="muted small">Dieses Training gibt es nicht mehr, deshalb kannst du hier nicht weitermachen.</p>
        )}
        {loeschen ? (
          <div className="stack" style={{ gap: 8 }}>
            <p className="notice warn small">Dieses Training mit allen Sätzen und Punkten löschen?</p>
            <div className="grid2">
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setLoeschen(false)}>Behalten</button>
              <button className="btn small dark" style={{ width: '100%' }} onClick={async () => {
                await db.sessions.delete(s.id);
                if (laufend?.sessionId === s.id) clearDraft();
                await refresh();
                onClose();
                app.toast('Training gelöscht.');
              }}>Löschen</button>
            </div>
          </div>
        ) : (
          <div className="grid2">
            <button className="btn ghost" onClick={() => setLoeschen(true)}>Löschen</button>
            <button className="btn ghost" onClick={onClose}>Schließen</button>
          </div>
        )}
      </div>
    </div>
  );
}
