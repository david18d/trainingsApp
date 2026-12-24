import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Icon } from './Icon';
import type { Exercise, Kategorie, Punkte, Session } from '../types';
import { dayKey, daysBetween, formatLong, formatShort } from '../logic/dates';
import { sessionDay } from '../logic/rules';
import { aufsummiert, balkenIm, einheitVon, stufen, summeIm, vergleich, zeitraum, zeitraumName, zurueckBis, type Stufe, type Zeitraum } from '../logic/zeitfenster';
import { V } from '../variant';
import { Segmente } from './ui';
import { add, anteil, fmtPunkte, NULL_PUNKTE, PUNKTE_ARTEN, PUNKTE_FARBE, PUNKTE_HELL, PUNKTE_ICON, PUNKTE_NAME, sessionPunkte, summe, type PunkteArt } from '../logic/points';

/** Kleine Chips „+4 Gesundheit“ */
export function PunkteChips({ punkte, plus = true }: { punkte: Punkte; plus?: boolean }) {
  return (
    <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      {PUNKTE_ARTEN.filter((a) => (punkte[a] ?? 0) > 0).map((a) => (
        <span key={a} className="punkte-chip" style={{ background: PUNKTE_HELL[a], color: PUNKTE_FARBE[a], padding: '2px 8px', fontSize: 12 }}>
          <Icon name={PUNKTE_ICON[a]} size={13} stroke={2.4} />{plus ? '+' : ''}{fmtPunkte(punkte[a])}
        </span>
      ))}
    </span>
  );
}

/** Maße der Diagramme (viewBox) */
const W = 340, H = 170, PAD_L = 28, PAD_R = 6, PAD_B = 24, PAD_T = 10;
const yFuer = (max: number) => {
  const nice = Math.ceil(Math.max(10, max) / 10) * 10;
  return { nice, y: (v: number) => PAD_T + (H - PAD_T - PAD_B) * (1 - v / nice) };
};

function Raster({ nice, y }: ReturnType<typeof yFuer>) {
  return [0, 0.5, 1].map((f) => (
    <g key={f}>
      <line x1={PAD_L} x2={W} y1={y(nice * f)} y2={y(nice * f)} style={{ stroke: 'var(--line)' }} strokeWidth={1} />
      <text x={PAD_L - 6} y={y(nice * f) + 4} fontSize={nice >= 1000 ? 8.5 : 10} textAnchor="end" style={{ fill: 'var(--soft)' }}>{Math.round(nice * f)}</text>
    </g>
  ));
}

function XText({ x, children }: { x: number; children: string }) {
  return <text x={Math.min(x, W - 14)} y={H - 8} fontSize={9.5} textAnchor="middle" style={{ fill: 'var(--soft)' }}>{children}</text>;
}

/** Gestapelte Balken je Zeitraum. `alleLabels`: Beschriftungen sind schon ausgedünnt. */
export function PunkteBalken({ daten, titel = 'Punkte pro Woche', alleLabels = false, gewaehlt = null }: { daten: { label: string; punkte: Punkte }[]; titel?: string; alleLabels?: boolean; gewaehlt?: number | null }) {
  const skala = yFuer(Math.max(...daten.map((d) => summe(d.punkte))));
  const { y } = skala;
  const bw = (W - PAD_L - PAD_R) / daten.length;
  // Nur so viele Beschriftungen, wie nebeneinander passen; der neueste Balken ist immer dabei
  const schritt = alleLabels ? 1 : Math.ceil(36 / bw);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={titel}>
      <Raster {...skala} />
      {daten.map((d, i) => {
        const x = PAD_L + i * bw + bw * 0.18;
        const w = bw * 0.64;
        let unten = 0;
        return (
          <g key={i} opacity={gewaehlt === null || gewaehlt === i ? 1 : 0.35}>
            {PUNKTE_ARTEN.map((a) => {
              const v = d.punkte[a] ?? 0;
              if (v <= 0) return null;
              const rect = <rect key={a} x={x} y={y(unten + v)} width={w} height={y(unten) - y(unten + v)} rx={2} fill={PUNKTE_FARBE[a]} />;
              unten += v;
              return rect;
            })}
            {(daten.length - 1 - i) % schritt === 0 && <XText x={x + w / 2}>{d.label}</XText>}
          </g>
        );
      })}
    </svg>
  );
}

type Linie = { name: string; zusatz: string; werte: number[]; farbe: string; strich?: string; dick: number };

/** Aufsummierte Punkte: der gezeigte Zeitraum vorn, Vergleiche dahinter. */
function PunkteLinien({ linien, tage, labels, tag, titel }: { linien: Linie[]; tage: number; labels: { ab: number; label: string }[]; tag: number | null; titel: string }) {
  const skala = yFuer(Math.max(0, ...linien.flatMap((l) => l.werte)));
  const { y } = skala;
  const x = (t: number) => PAD_L + (t / tage) * (W - PAD_L - PAD_R);
  const vorn = linien[0];
  const punkt = tag ?? vorn.werte.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={titel}>
      <Raster {...skala} />
      {labels.map((l) => <XText key={l.ab} x={x(l.ab + 0.5)}>{l.label}</XText>)}
      {tag !== null && <line x1={x(tag)} x2={x(tag)} y1={PAD_T} y2={H - PAD_B} style={{ stroke: 'var(--soft)' }} strokeWidth={1} />}
      {[...linien].reverse().map((l) => (
        <polyline key={l.name} fill="none" stroke={l.farbe} strokeWidth={l.dick} strokeDasharray={l.strich} strokeLinejoin="round" strokeLinecap="round"
          points={[`${x(0)},${y(0)}`, ...l.werte.map((v, i) => `${x(i + 1)},${y(v)}`)].join(' ')} />
      ))}
      {punkt > 0 && punkt <= vorn.werte.length && (
        <circle cx={x(punkt)} cy={y(vorn.werte[punkt - 1])} r={4.5} fill={vorn.farbe} style={{ stroke: 'var(--card)' }} strokeWidth={2} />
      )}
    </svg>
  );
}

const WORTE: Record<Stufe, { dieser: string; davor: string; bester: string }> = {
  woche: { dieser: 'Diese Woche', davor: 'Vorwoche', bester: 'Beste Woche' },
  monat: { dieser: 'Dieser Monat', davor: 'Vormonat', bester: 'Bester Monat' },
  quartal: { dieser: 'Diese 3 Monate', davor: '3 Monate davor', bester: 'Beste 3 Monate' },
  jahr: { dieser: 'Dieses Jahr', davor: 'Vorjahr', bester: 'Bestes Jahr' },
  alles: { dieser: 'Gesamt', davor: '', bester: '' }
};

const ANSICHT_KEY = `${V.speicher}-diagramm`;
type Ansicht = 'balken' | 'linie';

/**
 * Punkte im gewählten Zeitraum, als Balken oder aufsummiert mit Vergleich.
 * −/+ oder zwei Finger wechseln die Länge, Pfeile oder Wischen den Zeitraum, Antippen zeigt einen Tag.
 */
export function PunkteDiagramm({ sessions, exercises, art }: { sessions: Session[]; exercises: Exercise[]; art?: PunkteArt }) {
  const today = dayKey();
  const [{ stufe, zurueck }, setBlick] = useState<{ stufe: Stufe; zurueck: number }>({ stufe: 'monat', zurueck: 0 });
  const [ansicht, setAnsichtState] = useState<Ansicht>(() => (localStorage.getItem(ANSICHT_KEY) === 'linie' ? 'linie' : 'balken'));
  const [wahl, setWahl] = useState<number | null>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  const finger = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ x: number; y: number; abstand: number } | null>(null);

  const { proTag, summen, erster } = useMemo(() => {
    const proTag = new Map<string, Punkte>();
    for (const s of sessions) {
      const p = sessionPunkte(s, exercises);
      const tag = sessionDay(s);
      proTag.set(tag, add(proTag.get(tag) ?? NULL_PUNKTE, art ? { [art]: p[art] ?? 0 } : p));
    }
    return { proTag, summen: new Map([...proTag].map(([t, p]) => [t, summe(p)])), erster: [...proTag.keys()].sort()[0] ?? today };
  }, [sessions, exercises, art, today]);

  const alleStufen = stufen(erster, today);
  const nr = alleStufen.indexOf(stufe);
  const max = zurueckBis(stufe, erster, today);
  const z = zeitraum(stufe, zurueck, erster, today);
  const name = zeitraumName(stufe, z);
  const einheit = einheitVon(stufe, z);
  const balken = balkenIm(stufe, z);
  const daten = balken.map((b) => ({
    label: b.label,
    punkte: [...proTag].filter(([t]) => t >= b.von && t <= b.bis).reduce((sum, [, p]) => add(sum, p), NULL_PUNKTE)
  }));
  const gesamt = summeIm(summen, z);

  const setAnsicht = (a: Ansicht) => { localStorage.setItem(ANSICHT_KEY, a); setAnsichtState(a); setWahl(null); };
  /** Länger oder kürzer, ohne den gezeigten Zeitraum zu verlassen */
  const zoom = (richtung: 1 | -1) => {
    const neu = alleStufen[nr + richtung];
    if (!neu) return;
    setBlick({ stufe: neu, zurueck: zurueckBis(neu, z.bis < today ? z.bis : today, today) });
    setWahl(null);
  };
  const blaettern = (richtung: 1 | -1) => {
    const neu = zurueck + richtung;
    if (neu < 0 || neu > max) return;
    setBlick({ stufe, zurueck: neu });
    setWahl(null);
  };

  // Aufsummiert: gezeigter Zeitraum, der davor und der beste
  const { davor, bester } = vergleich(summen, stufe, zurueck, erster, today);
  const gleich = !!davor && !!bester && davor.von === bester.von;
  const werte = (r: Zeitraum) => aufsummiert(summen, r, today);
  const worte = WORTE[stufe];
  const linien: Linie[] = [
    { name: zurueck === 0 ? worte.dieser : name, zusatz: bester && gesamt > summeIm(summen, bester) ? 'dein Rekord' : '', werte: werte(z), farbe: art ? PUNKTE_FARBE[art] : 'var(--orange)', dick: 2.5 },
    ...(davor ? [{ name: worte.davor, zusatz: gleich ? `${zeitraumName(stufe, davor)}, bisher am besten` : zeitraumName(stufe, davor), werte: werte(davor), farbe: 'var(--muted)', dick: 2 }] : []),
    ...(bester && !gleich ? [{ name: worte.bester, zusatz: zeitraumName(stufe, bester), werte: werte(bester), farbe: 'var(--ink)', strich: '2 5', dick: 2 }] : [])
  ];
  const tage = Math.max(daysBetween(z.von, z.bis) + 1, ...linien.map((l) => l.werte.length));
  const tag = ansicht === 'linie' ? wahl : null;
  /** Bis hierhin wird verglichen: angetippter Tag, sonst heute */
  const stand = tag ?? linien[0].werte.length;
  const standText = tag === null && zurueck === 0 ? 'bis heute' : `Tag ${stand}`;
  const zeigeStand = stufe !== 'alles' && (tag !== null || zurueck === 0);

  const position = () => {
    const p = [...finger.current.values()];
    return {
      x: p.reduce((s, f) => s + f.x, 0) / p.length, y: p.reduce((s, f) => s + f.y, 0) / p.length,
      abstand: p.length > 1 ? Math.max(20, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)) : 0
    };
  };
  const antippen = (clientX: number) => {
    const r = flaeche.current!.getBoundingClientRect();
    const anteilX = (((clientX - r.left) / r.width) * W - PAD_L) / (W - PAD_L - PAD_R);
    const n = ansicht === 'balken' ? balken.length : tage;
    const i = Math.min(n - 1, Math.max(0, Math.floor(anteilX * n))) + (ansicht === 'balken' ? 0 : 1);
    setWahl((alt) => (alt === i ? null : i));
  };
  const runter = (e: PointerEvent<HTMLDivElement>) => {
    if (finger.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start.current = position();
  };
  const bewegt = (e: PointerEvent<HTMLDivElement>) => {
    if (!finger.current.has(e.pointerId)) return;
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = start.current;
    if (!s?.abstand) return;
    // Zwei Finger: pro Geste eine Stufe
    const f = position().abstand / s.abstand;
    if (f > 1.3 || f < 0.77) { start.current = null; zoom(f > 1 ? -1 : 1); }
  };
  const hoch = (e: PointerEvent<HTMLDivElement>) => {
    if (!finger.current.has(e.pointerId)) return;
    const s = start.current;
    const einer = finger.current.size === 1;
    finger.current.delete(e.pointerId);
    start.current = null;
    if (!s || s.abstand || !einer) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 40) blaettern(dx > 0 ? 1 : -1);
    else if (Math.hypot(dx, e.clientY - s.y) < 8) antippen(e.clientX);
  };
  const abbruch = () => { finger.current.clear(); start.current = null; };

  const knopf = (label: string, icon: string, aus: boolean, onClick: () => void, dreh = false) => (
    <button className="icon-btn" aria-label={label} disabled={aus} style={{ background: 'var(--track)', opacity: aus ? 0.4 : 1 }} onClick={onClick}>
      <span style={{ display: 'flex', transform: dreh ? 'rotate(180deg)' : undefined }}><Icon name={icon} size={20} /></span>
    </button>
  );
  const b = ansicht === 'balken' && wahl !== null ? balken[wahl] : null;
  const unterzeile = b
    ? `${b.von === b.bis ? formatLong(b.von) : `${formatShort(b.von)} – ${formatShort(b.bis)}`}: ${fmtPunkte(summe(daten[wahl!].punkte))} Punkte`
    : `${fmtPunkte(gesamt)} Punkte`;

  return (
    <>
      <div className="spread">
        <h2>{ansicht === 'balken' ? `Punkte pro ${einheit}` : 'Punkte aufsummiert'}</h2>
        <div className="row" style={{ gap: 6 }}>
          {knopf('Längeren Zeitraum zeigen', 'minus', nr >= alleStufen.length - 1, () => zoom(1))}
          {knopf('Kürzeren Zeitraum zeigen', 'plus', nr <= 0, () => zoom(-1))}
        </div>
      </div>
      <Segmente label="Diagramm" wert={ansicht} onChange={setAnsicht} optionen={[{ id: 'balken', name: 'Balken' }, { id: 'linie', name: 'Linie' }]} />
      <div className="spread">
        {knopf('Früher', 'chevron', zurueck >= max, () => blaettern(1), true)}
        <div style={{ textAlign: 'center' }} aria-live="polite">
          <div style={{ fontWeight: 700 }}>{name}</div>
          <div className="small muted">{unterzeile}</div>
        </div>
        {knopf('Später', 'chevron', zurueck <= 0, () => blaettern(-1))}
      </div>
      <div ref={flaeche} style={{ touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none', cursor: 'pointer' }}
        onPointerDown={runter} onPointerMove={bewegt} onPointerUp={hoch} onPointerCancel={abbruch}>
        {ansicht === 'balken'
          ? <PunkteBalken daten={daten} titel={`Punkte pro ${einheit}, ${name}`} alleLabels={stufe !== 'alles'} gewaehlt={wahl} />
          : <PunkteLinien linien={linien} tage={tage} tag={tag} titel={`Punkte aufsummiert, ${name}`}
              labels={balken.filter((x, i) => x.label && (stufe !== 'alles' || (balken.length - 1 - i) % Math.ceil(balken.length / 8) === 0)).map((x) => ({ ab: daysBetween(z.von, x.von), label: x.label }))} />}
      </div>
      {ansicht === 'balken' && !art && <PunkteLegende />}
      {ansicht === 'linie' && (
        <table className="vergleich small">
          <thead><tr><th />{zeigeStand && <th>{standText}</th>}<th>gesamt</th></tr></thead>
          <tbody>
            {linien.map((l) => (
              <tr key={l.name}>
                <th scope="row">
                  <svg width={18} height={8} aria-hidden="true"><line x1={1} x2={17} y1={4} y2={4} stroke={l.farbe} strokeWidth={l.dick} strokeDasharray={l.strich} strokeLinecap="round" /></svg>
                  <span>{l.name}{l.zusatz && <span className="muted" style={{ display: 'block', fontWeight: 500 }}>{l.zusatz}</span>}</span>
                </th>
                {zeigeStand && <td>{l === linien[0] && stand > l.werte.length ? '–' : fmtPunkte(l.werte[Math.min(stand, l.werte.length) - 1] ?? 0)}</td>}
                <td>{fmtPunkte(l.werte[l.werte.length - 1] ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function PunkteLegende() {
  return (
    <div className="row small muted" style={{ gap: '6px 14px', flexWrap: 'wrap' }}>
      {PUNKTE_ARTEN.map((a) => (
        <span key={a} className="row" style={{ gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: PUNKTE_FARBE[a] }} /> {PUNKTE_NAME[a]}
        </span>
      ))}
    </div>
  );
}

/** Kategorien einer Übung, farbig und ohne Rahmen. */
export function KategorieText({ kategorie }: { kategorie: Kategorie }) {
  const a = anteil(kategorie);
  return (
    <span className="row small" style={{ gap: 8, fontWeight: 600 }}>
      {PUNKTE_ARTEN.filter((x) => (a[x] ?? 0) > 0).map((x) => <span key={x} style={{ color: PUNKTE_FARBE[x] }}>{PUNKTE_NAME[x]}</span>)}
    </span>
  );
}
