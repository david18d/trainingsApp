import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { Icon } from './Icon';
import type { Exercise, Kategorie, Punkte, Session } from '../types';
import { dayKey, formatShort } from '../logic/dates';
import { sessionDay } from '../logic/rules';
import { balkenIm, bewegeFenster, einheitVon, maxTage, MIN_TAGE, naechsteStufe, type Fenster } from '../logic/zeitfenster';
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

/** Maße des Balkendiagramms (viewBox); der Zoom rechnet damit Fingerpositionen in Tage um. */
const W = 340, PAD_L = 28, PAD_R = 6;

/** Gestapelte Balken je Zeitraum. */
export function PunkteBalken({ daten, titel = 'Punkte pro Woche' }: { daten: { label: string; punkte: Punkte }[]; titel?: string }) {
  const H = 170, padL = PAD_L, padB = 24, padT = 10;
  const max = Math.max(10, ...daten.map((d) => summe(d.punkte)));
  const nice = Math.ceil(max / 10) * 10;
  const bw = (W - padL - PAD_R) / daten.length;
  // Nur so viele Beschriftungen, wie nebeneinander passen; der neueste Balken ist immer dabei
  const schritt = Math.ceil(36 / bw);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={titel}>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={W} y1={y(nice * f)} y2={y(nice * f)} style={{ stroke: 'var(--line)' }} strokeWidth={1} />
          <text x={padL - 6} y={y(nice * f) + 4} fontSize={10} textAnchor="end" style={{ fill: 'var(--soft)' }}>{Math.round(nice * f)}</text>
        </g>
      ))}
      {daten.map((d, i) => {
        const x = padL + i * bw + bw * 0.18;
        const w = bw * 0.64;
        let unten = 0;
        return (
          <g key={i}>
            {PUNKTE_ARTEN.map((a) => {
              const v = d.punkte[a] ?? 0;
              if (v <= 0) return null;
              const rect = <rect key={a} x={x} y={y(unten + v)} width={w} height={y(unten) - y(unten + v)} rx={2} fill={PUNKTE_FARBE[a]} />;
              unten += v;
              return rect;
            })}
            {(daten.length - 1 - i) % schritt === 0 && (
              <text x={Math.min(x + w / 2, W - 14)} y={H - 8} fontSize={9.5} textAnchor="middle" style={{ fill: 'var(--soft)' }}>{d.label}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

const MEHRZAHL = { Tag: 'Tage', Woche: 'Wochen', Monat: 'Monate' } as const;

/**
 * Punkte pro Tag, Woche oder Monat, je nach Zoom: zwei Finger oder −/+ zoomen, seitlich wischen verschiebt.
 */
export function PunkteDiagramm({ sessions, exercises, art }: { sessions: Session[]; exercises: Exercise[]; art?: PunkteArt }) {
  const today = dayKey();
  const [fenster, setFenster] = useState<Fenster>({ tage: 84, versatz: 0 });
  const max = useMemo(() => maxTage(sessions, today), [sessions, today]);
  const proTraining = useMemo(() => sessions.map((s) => ({ tag: sessionDay(s), punkte: sessionPunkte(s, exercises) })), [sessions, exercises]);
  const flaeche = useRef<HTMLDivElement>(null);
  const finger = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ fenster: Fenster; mitte: number; abstand: number } | null>(null);

  const einheit = einheitVon(fenster.tage);
  const titel = `Punkte pro ${einheit}`;
  const balken = balkenIm(fenster, today);
  const daten = balken.map((b) => {
    const p = proTraining.filter((t) => t.tag >= b.von && t.tag <= b.bis).reduce((sum, t) => add(sum, t.punkte), NULL_PUNKTE);
    return { label: b.label, punkte: art ? { [art]: p[art] ?? 0 } : p };
  });
  const von = balken[0].von;
  const bis = balken[balken.length - 1].bis;
  const mitJahr = (d: string) => (von.slice(0, 4) === bis.slice(0, 4) ? formatShort(d) : `${formatShort(d)}${d.slice(2, 4)}`);

  /** Mitte der Finger als Anteil der Diagrammbreite (0 = links) und ihr Abstand. */
  const geste = () => {
    const r = flaeche.current!.getBoundingClientRect();
    const p = [...finger.current.values()];
    const px = p.reduce((s, f) => s + f.x, 0) / p.length;
    const mitte = (((px - r.left) / r.width) * W - PAD_L) / (W - PAD_L - PAD_R);
    return { mitte, abstand: p.length > 1 ? Math.max(20, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)) : 0 };
  };
  const neuStart = () => { start.current = finger.current.size ? { fenster, ...geste() } : null; };
  const runter = (e: PointerEvent<HTMLDivElement>) => {
    if (finger.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    neuStart();
  };
  const bewegt = (e: PointerEvent<HTMLDivElement>) => {
    if (!finger.current.has(e.pointerId) || !start.current) return;
    finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = start.current;
    const g = geste();
    setFenster(bewegeFenster(s.fenster, s.abstand && g.abstand ? s.abstand / g.abstand : 1, s.mitte, g.mitte, max));
  };
  const hoch = (e: PointerEvent<HTMLDivElement>) => {
    if (finger.current.delete(e.pointerId)) neuStart();
  };
  // Knöpfe halten den rechten Rand fest, damit die neuesten Trainings sichtbar bleiben
  const zoom = (laenger: boolean) => setFenster((f) => naechsteStufe(f, laenger, max));
  const knopf = (laenger: boolean, aus: boolean) => (
    <button className="icon-btn" aria-label={laenger ? 'Längeren Zeitraum zeigen' : 'Kürzeren Zeitraum zeigen'} disabled={aus}
      style={{ background: 'var(--track)', opacity: aus ? 0.4 : 1 }} onClick={() => zoom(laenger)}><Icon name={laenger ? 'minus' : 'plus'} size={20} /></button>
  );

  return (
    <>
      <div className="spread">
        <div className="stack" style={{ gap: 2 }}>
          <h2>{titel}</h2>
          <span className="small muted" aria-live="polite">{mitJahr(von)} – {mitJahr(bis)} · {balken.length} {MEHRZAHL[einheit]}</span>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {knopf(true, fenster.tage >= max)}
          {knopf(false, fenster.tage <= MIN_TAGE)}
        </div>
      </div>
      <div ref={flaeche} style={{ touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none', cursor: 'grab' }}
        onPointerDown={runter} onPointerMove={bewegt} onPointerUp={hoch} onPointerCancel={hoch}>
        <PunkteBalken daten={daten} titel={titel} />
      </div>
    </>
  );
}

export function PunkteLegende() {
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
