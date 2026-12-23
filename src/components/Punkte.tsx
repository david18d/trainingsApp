import { Icon } from './Icon';
import type { Kategorie, Punkte } from '../types';
import { anteil, fmtPunkte, PUNKTE_ARTEN, PUNKTE_FARBE, PUNKTE_HELL, PUNKTE_ICON, PUNKTE_NAME, summe } from '../logic/points';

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

/** Gestapelte Balken: Punkte pro Woche. */
export function PunkteBalken({ daten }: { daten: { label: string; punkte: Punkte }[] }) {
  const W = 340, H = 170, padL = 28, padB = 24, padT = 10;
  const max = Math.max(10, ...daten.map((d) => summe(d.punkte)));
  const nice = Math.ceil(max / 10) * 10;
  const bw = (W - padL - 6) / daten.length;
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Punkte pro Woche">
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
            {(i % 2 === daten.length % 2 || daten.length <= 6) && (
              <text x={x + w / 2} y={H - 8} fontSize={9.5} textAnchor="middle" style={{ fill: 'var(--soft)' }}>{d.label}</text>
            )}
          </g>
        );
      })}
    </svg>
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
