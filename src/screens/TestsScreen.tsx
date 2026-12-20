import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId, withDefaults } from '../db';
import { Icon } from '../components/Icon';
import { LineChart, ScreenHeader, Stepper } from '../components/ui';
import { V, type TestDef } from '../variant';
import { dayKey, formatShort } from '../logic/dates';
import { saveTest } from '../logic/engine';
import { besterWert, formatEingabe, formatTestWert, testVerlauf, testWert } from '../logic/tests';
import { PUNKTE_FARBE, PUNKTE_HELL, PUNKTE_ICON, PUNKTE_NAME } from '../logic/points';
import { DATENLAGE_TEXT, formatTop, gradName, niveauGesamt, schwellen, testGrad, topProzent } from '../logic/niveau';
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

export function TestsScreen() {
  const app = useApp();
  const tests = useLiveQuery(() => db.tests.toArray(), []);
  if (!tests) return <div className="screen" />;
  return (
    <div className="screen">
      <h1>Tests</h1>
      <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Teste alle 4–8 Wochen ausgeruht und gut aufgewärmt. So siehst du, ob dein Training wirkt.</p>
      {V.niveau && <NiveauKarte tests={tests} />}
      {V.tests.map((def) => <TestKarte key={def.id} def={def} tests={tests} onOpen={() => app.push({ name: 'test', testId: def.id })} />)}
    </div>
  );
}

/** Geschätztes Gesamtniveau aus den letzten Testergebnissen. */
function NiveauKarte({ tests }: { tests: TestErgebnis[] }) {
  const n = niveauGesamt(V.tests, tests);
  if (n.gesamt === null) {
    return (
      <section className="card stack" style={{ gap: 6 }}>
        <span className="eyebrow">Dein Niveau</span>
        <p className="muted" style={{ fontSize: 15 }}>Mach einen Test, dann siehst du, auf welchem Boulder-Grad du ungefähr liegst.</p>
      </section>
    );
  }
  const top = topProzent(n.gesamt);
  return (
    <section className="card stack" style={{ gap: 12 }} aria-label="Dein Niveau">
      <div className="spread" style={{ alignItems: 'flex-end' }}>
        <span className="stack" style={{ gap: 2 }}>
          <span className="eyebrow">Dein Niveau</span>
          <span className="display" style={{ fontWeight: 800, fontSize: 44, lineHeight: 1, color: 'var(--orange-dark)' }}>≈ {gradName(n.gesamt)}</span>
        </span>
        <span className="stack" style={{ gap: 0, textAlign: 'right' }}>
          <span className="display" style={{ fontWeight: 800, fontSize: 22 }}>{formatTop(top)}</span>
          <span className="small muted">der Boulderer</span>
        </span>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {Object.entries(n.kategorien).map(([k, g]) => (
          <span key={k} className="punkte-chip" style={{ background: PUNKTE_HELL[k], color: PUNKTE_FARBE[k] }}>
            <Icon name={PUNKTE_ICON[k]} size={13} stroke={2.4} />{PUNKTE_NAME[k]} {gradName(g)}
          </span>
        ))}
      </div>
      <p className="small muted" style={{ lineHeight: 1.45 }}>Grobe Schätzung aus deinem letzten Ergebnis je Test{n.anzahl < 3 ? ' – je mehr Tests, desto genauer' : ''}. Max Hang, Klimmzug 2RM und deine Grade zählen stärker, weil es dazu gute Daten gibt.</p>
    </section>
  );
}

function TestKarte({ def, tests, onOpen }: { def: TestDef; tests: TestErgebnis[]; onOpen: () => void }) {
  const verlauf = testVerlauf(def, tests);
  const letzter = verlauf[verlauf.length - 1];
  const vorletzter = verlauf[verlauf.length - 2];
  const best = besterWert(def, tests);
  const diff = letzter && vorletzter ? letzter.wert - vorletzter.wert : null;
  return (
    <button className="card" onClick={onOpen} style={{ border: 0, textAlign: 'left', display: 'flex', alignItems: 'center', gap: 14, width: '100%' }}>
      <span className="punkte-icon" style={{ background: PUNKTE_HELL[def.kategorie], color: PUNKTE_FARBE[def.kategorie] }}>
        <Icon name={PUNKTE_ICON[def.kategorie]} size={20} stroke={2.4} />
      </span>
      <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
        <span className="eyebrow">{def.name}</span>
        {letzter ? (
          <span className="row" style={{ gap: 8, alignItems: 'baseline' }}>
            <span className="display" style={{ fontWeight: 800, fontSize: 28, lineHeight: 1.05 }}>{formatTestWert(def, letzter.wert)}</span>
            {diff !== null && diff !== 0 && (
              <span style={{ color: diff > 0 ? 'var(--orange-dark)' : 'var(--soft)', fontWeight: 700, fontSize: 14 }}>{diff > 0 ? '▲' : '▼'}{def.art === 'stufe' || def.art === 'grad' ? '' : ` ${String(Math.abs(Math.round(diff * 10) / 10)).replace('.', ',')}`}</span>
            )}
          </span>
        ) : (
          <span className="muted" style={{ fontSize: 15 }}>Noch nicht getestet</span>
        )}
        {letzter && def.niveau && def.art !== 'grad' && (
          <span className="small" style={{ fontWeight: 700, color: PUNKTE_FARBE[def.kategorie] }}>≈ {gradName(testGrad(def, letzter.wert) ?? 0)}{def.niveau.datenlage === 'grob' ? <span className="muted" style={{ fontWeight: 400 }}> · grob</span> : null}</span>
        )}
        {best !== null && verlauf.length > 1 && <span className="small muted">Bestwert {formatTestWert(def, best)}</span>}
      </span>
      <Sparkline werte={verlauf.map((v) => v.wert)} farbe={PUNKTE_FARBE[def.kategorie]} />
      <span style={{ color: 'var(--soft)', display: 'flex' }}><Icon name="chevron" size={18} /></span>
    </button>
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

      {def.niveau && def.art !== 'grad' && <Einordnung def={def} wert={verlauf.length ? verlauf[verlauf.length - 1].wert : null} />}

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

/** Welcher Wert ungefähr welchem Boulder-Grad entspricht. */
function Einordnung({ def, wert }: { def: TestDef; wert: number | null }) {
  const n = def.niveau!;
  const grad = wert === null ? null : testGrad(def, wert);
  const zeilen = def.art === 'stufe' && def.stufen
    ? def.stufen.map((s, k) => ({ links: s, rechts: gradName(testGrad(def, k) ?? 0) }))
    : schwellen(def, [4, 8, 10, 12, 14]).map((x) => ({ links: x.grad, rechts: formatTestWert(def, x.wert) }));
  return (
    <section className="card stack" style={{ gap: 10 }}>
      <div className="spread">
        <h2>Einordnung</h2>
        {grad !== null && <span className="display" style={{ fontWeight: 800, fontSize: 24, color: PUNKTE_FARBE[def.kategorie] }}>≈ {gradName(grad)}</span>}
      </div>
      <div className="stack" style={{ gap: 0 }}>
        {zeilen.map((z, k) => (
          <div key={z.links} className="spread" style={{ minHeight: 40, borderTop: k ? '1px solid var(--line)' : undefined }}>
            <span>{z.links}</span><b>{z.rechts}</b>
          </div>
        ))}
      </div>
      <p className="small muted" style={{ lineHeight: 1.45 }}>
        {n.datenlage === 'grob'
          ? 'Grobe Schätzung – zu diesem Test gibt es kaum Vergleichsdaten. Zählt im Gesamtniveau schwächer.'
          : `${DATENLAGE_TEXT[n.datenlage][0].toUpperCase()}${DATENLAGE_TEXT[n.datenlage].slice(1)}.`}
        {n.quelle ? ` ${n.quelle}.` : ''}
        {grad !== null ? ` Damit gehörst du ungefähr zu den ${formatTop(topProzent(grad))} der Boulderer.` : ''}
      </p>
    </section>
  );
}
