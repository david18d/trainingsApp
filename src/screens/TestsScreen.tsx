import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { LineChart, ScreenHeader, Stepper } from '../components/ui';
import { V, type TestDef } from '../variant';
import { dayKey, formatShort } from '../logic/dates';
import { saveTest } from '../logic/engine';
import { formatEingabe, formatTestWert, testVerlauf, testWert } from '../logic/tests';
import { PUNKTE_FARBE, PUNKTE_HELL, PUNKTE_ICON } from '../logic/points';
import type { TestErgebnis } from '../types';

/** Kleine Verlaufslinie für Karten. */
export function Sparkline({ werte, farbe = 'var(--orange)', w = 96, h = 32 }: { werte: number[]; farbe?: string; w?: number; h?: number }) {
  if (werte.length < 2) return null;
  const min = Math.min(...werte), max = Math.max(...werte);
  const span = max - min || 1;
  const pts = werte.map((v, i) => `${(i / (werte.length - 1)) * (w - 6) + 3},${h - 3 - ((v - min) / span) * (h - 6)}`);
  const [lx, ly] = pts[pts.length - 1].split(',');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline points={pts.join(' ')} fill="none" style={{ stroke: farbe }} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r={3.5} style={{ fill: farbe }} />
    </svg>
  );
}

/** Tests als Liste: gemachte zuerst mit Wert und Kurve, der Rest darunter. */
export function TestsListe() {
  const app = useApp();
  const tests = useLiveQuery(() => db.tests.toArray(), []);
  if (!tests) return null;
  const alle = V.tests.map((def) => ({ def, verlauf: testVerlauf(def, tests) }));
  const gemacht = alle.filter((t) => t.verlauf.length > 0);
  const offen = alle.filter((t) => t.verlauf.length === 0);
  const symbol = (def: TestDef) => (
    <span className="punkte-icon" style={{ background: PUNKTE_HELL[def.kategorie], color: PUNKTE_FARBE[def.kategorie] }}><Icon name={PUNKTE_ICON[def.kategorie]} size={18} stroke={2.4} /></span>
  );
  return (
    <>
      <p className="small muted" style={{ lineHeight: 1.45 }}>Alle 4–8 Wochen, ausgeruht und gut aufgewärmt.</p>
      {gemacht.length > 0 && (
        <div className="card liste">
          {gemacht.map(({ def, verlauf }) => {
            const wert = verlauf[verlauf.length - 1].wert;
            const vorher = verlauf[verlauf.length - 2]?.wert;
            return (
              <button key={def.id} className="zeile" onClick={() => app.push({ name: 'test', testId: def.id })}>
                {symbol(def)}
                <span className="grow">
                  <span className="small muted kuerzen" style={{ display: 'block' }}>{def.name}</span>
                  <span className="row" style={{ gap: 6 }}>
                    <b className="display" style={{ fontSize: 22, lineHeight: 1.15, whiteSpace: 'nowrap' }}>{formatTestWert(def, wert)}</b>
                    {vorher !== undefined && wert !== vorher && <span style={{ fontSize: 12, color: wert > vorher ? 'var(--orange)' : 'var(--soft)' }} role="img" aria-label={wert > vorher ? 'besser als zuvor' : 'schwächer als zuvor'}>{wert > vorher ? '▲' : '▼'}</span>}
                  </span>
                </span>
                <Sparkline werte={verlauf.map((v) => v.wert)} farbe={PUNKTE_FARBE[def.kategorie]} w={64} h={28} />
                <Icon name="chevron" size={16} />
              </button>
            );
          })}
        </div>
      )}
      {offen.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">Noch nicht getestet</span>
          <div className="card liste">
            {offen.map(({ def }) => (
              <button key={def.id} className="zeile" onClick={() => app.push({ name: 'test', testId: def.id })}>
                {symbol(def)}<span className="grow titel">{def.name}</span><Icon name="chevron" size={16} />
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export function TestEditScreen({ testId }: { testId: string }) {
  const app = useApp();
  const def = V.tests.find((t) => t.id === testId);
  const data = useLiveQuery(async () => ({ tests: await db.tests.where('testId').equals(testId).toArray(), settings: withDefaults(await db.settings.get('main')) }), [testId]);
  const [wert, setWert] = useState<number | null>(null);
  const [kg, setKg] = useState<number | null>(null);
  const [datum, setDatum] = useState(dayKey());
  const [loeschen, setLoeschen] = useState<string | null>(null);
  if (!def) return <div className="screen"><ScreenHeader onBack={app.pop} /><p>Diesen Test gibt es nicht.</p></div>;
  if (!data) return <div className="screen" />;
  const verlauf = testVerlauf(def, data.tests);
  const letzter = [...data.tests].sort((a, b) => b.datum.localeCompare(a.datum))[0];
  const w = wert ?? letzter?.wert ?? def.eingabe.start;
  const koerper = kg ?? data.settings.koerpergewicht ?? 70;
  const vorschau = testWert(def, { id: '', testId, datum, wert: w, koerpergewicht: koerper });
  const stufen = def.stufen;

  const speichern = async () => {
    const e: TestErgebnis = { id: newId(), testId, datum, wert: w, ...(def.art === 'prozent_kg' ? { koerpergewicht: koerper } : {}) };
    const c = await saveTest(e);
    app.celebrate(c);
    if (!c.length) app.toast('Gespeichert.');
    setWert(null);
  };

  return (
    <div className="screen">
      <ScreenHeader title={def.name} onBack={app.pop} />
      <p className="muted" style={{ fontSize: 15, lineHeight: 1.5 }}>{def.beschreibung}</p>

      <section className="card stack" style={{ gap: 14 }}>
        <h2>Neues Ergebnis</h2>
        {stufen ? (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${stufen.length > 8 ? 5 : 2}, 1fr)`, gap: 6 }}>
            {stufen.map((s, k) => (
              <button key={s} className="chip" style={{ minHeight: 44, padding: '0 4px', fontSize: 14 }} aria-pressed={w === k} onClick={() => setWert(k)}>{s}</button>
            ))}
          </div>
        ) : (
          <div className="spread">
            <span className="label">{def.eingabe.label}{def.eingabe.einheit ? ` (${def.eingabe.einheit})` : ''}</span>
            <Stepper label={def.eingabe.label} value={w} min={def.eingabe.min} max={def.eingabe.max} step={def.eingabe.schritt} onChange={setWert} />
          </div>
        )}
        {def.art === 'prozent_kg' && (
          <div className="spread">
            <span className="label">Körpergewicht (kg)</span>
            <Stepper label="Körpergewicht" value={koerper} min={30} max={150} step={0.5} onChange={setKg} />
          </div>
        )}
        <div className="spread">
          <span className="label">Datum</span>
          <input className="input" type="date" style={{ width: 170 }} value={datum} max={dayKey()} onChange={(e) => setDatum(e.target.value || dayKey())} aria-label="Datum" />
        </div>
        {vorschau !== null && def.art === 'prozent_kg' && (
          <p className="row" style={{ gap: 8, alignItems: 'baseline' }}>
            <span className="muted">Ergebnis</span>
            <span className="display" style={{ fontWeight: 800, fontSize: 30, color: 'var(--orange-dark)' }}>{formatTestWert(def, vorschau)}</span>
            <span className="muted small">Körpergewicht</span>
          </p>
        )}
        <button className="btn" onClick={speichern}>Speichern</button>
      </section>

      {verlauf.length > 0 && (
        <section className="card stack">
          <h2>Verlauf</h2>
          <LineChart points={verlauf.map((v) => ({ label: formatShort(v.e.datum), value: v.wert }))} emptyText="" color={PUNKTE_FARBE[def.kategorie]} />
          <div className="stack" style={{ gap: 0 }}>
            {[...verlauf].reverse().map(({ e, wert: v }, k) => (
              <div key={e.id} className="spread" style={{ minHeight: 48, borderTop: k ? '1px solid var(--line)' : undefined }}>
                <span>{formatShort(e.datum)}{def.art === 'prozent_kg' ? <span className="muted small"> · {formatEingabe(def, e)} bei {String(e.koerpergewicht).replace('.', ',')} kg</span> : null}</span>
                <span className="row" style={{ gap: 6 }}>
                  <b>{formatTestWert(def, v)}</b>
                  {loeschen === e.id ? (
                    <button className="btn small dark" onClick={async () => { await db.tests.delete(e.id); setLoeschen(null); }}>Löschen</button>
                  ) : (
                    <button className="icon-btn" style={{ width: 36, height: 36, background: 'transparent' }} aria-label="Ergebnis löschen" onClick={() => setLoeschen(e.id)}><Icon name="trash" size={16} /></button>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
