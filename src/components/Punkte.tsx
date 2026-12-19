import { Icon } from './Icon';
import type { Kategorie, Punkte } from '../types';
import { fmtPunkte, levelInfo, PUNKTE_ARTEN, PUNKTE_FARBE, PUNKTE_HELL, PUNKTE_ICON, PUNKTE_NAME, type PunkteArt } from '../logic/points';

/** Level-Karte einer Punkteart: Level, Balken bis zum nächsten Level, optional Wochenpunkte. */
export function LevelKarte({ art, gesamt, woche }: { art: PunkteArt; gesamt: number; woche?: number }) {
  const info = levelInfo(gesamt);
  return (
    <section className="card stack" style={{ gap: 8, padding: '14px 14px' }}>
      <div className="row" style={{ gap: 8 }}>
        <span className="punkte-icon" style={{ background: PUNKTE_HELL[art], color: PUNKTE_FARBE[art] }}>
          <Icon name={PUNKTE_ICON[art]} size={20} stroke={2.4} />
        </span>
        <div className="stack" style={{ gap: 0, minWidth: 0 }}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>{PUNKTE_NAME[art]}</span>
          <span className="small muted">Level {info.level}</span>
        </div>
      </div>
      {woche !== undefined ? (
        <p className="display" style={{ fontWeight: 800, fontSize: 30, lineHeight: 1, color: PUNKTE_FARBE[art] }}>
          {fmtPunkte(woche)}<span className="small muted" style={{ fontWeight: 600, marginLeft: 6, fontFamily: 'inherit' }}>diese Woche</span>
        </p>
      ) : (
        <p className="display" style={{ fontWeight: 800, fontSize: 30, lineHeight: 1, color: PUNKTE_FARBE[art] }}>
          {fmtPunkte(gesamt)}<span className="small muted" style={{ fontWeight: 600, marginLeft: 6, fontFamily: 'inherit' }}>Punkte</span>
        </p>
      )}
      <span className="bar" role="img" aria-label={`Level ${info.level}, noch ${fmtPunkte(info.bisNaechstes)} Punkte bis Level ${info.level + 1}`}>
        <span style={{ width: `${(info.imLevel / info.spanne) * 100}%`, background: PUNKTE_FARBE[art] }} />
      </span>
      <span className="muted" style={{ fontSize: 12 }}>noch {fmtPunkte(info.bisNaechstes)} bis Level {info.level + 1}</span>
    </section>
  );
}

export function LevelKarten({ gesamt, woche }: { gesamt: Punkte; woche?: Punkte }) {
  return (
    <div className="grid2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      {PUNKTE_ARTEN.map((a) => <LevelKarte key={a} art={a} gesamt={gesamt[a]} woche={woche?.[a]} />)}
    </div>
  );
}

/** Kleine Chips „+4 Gesundheit“ */
export function PunkteChips({ punkte, plus = true }: { punkte: Punkte; plus?: boolean }) {
  return (
    <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      {PUNKTE_ARTEN.filter((a) => punkte[a] > 0).map((a) => (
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
  const max = Math.max(10, ...daten.map((d) => d.punkte.gesundheit + d.punkte.bouldern));
  const nice = Math.ceil(max / 10) * 10;
  const bw = (W - padL - 6) / daten.length;
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Punkte pro Woche">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={W} y1={y(nice * f)} y2={y(nice * f)} stroke="#F0DCCB" strokeWidth={1} />
          <text x={padL - 6} y={y(nice * f) + 4} fontSize={10} textAnchor="end" fill="#8A7766">{Math.round(nice * f)}</text>
        </g>
      ))}
      {daten.map((d, i) => {
        const x = padL + i * bw + bw * 0.18;
        const w = bw * 0.64;
        const g = d.punkte.gesundheit, b = d.punkte.bouldern;
        return (
          <g key={i}>
            {g > 0 && <rect x={x} y={y(g)} width={w} height={y(0) - y(g)} rx={3} fill={PUNKTE_FARBE.gesundheit} />}
            {b > 0 && <rect x={x} y={y(g + b)} width={w} height={y(g) - y(g + b)} rx={3} fill={PUNKTE_FARBE.bouldern} />}
            {(i % 2 === daten.length % 2 || daten.length <= 6) && (
              <text x={x + w / 2} y={H - 8} fontSize={9.5} textAnchor="middle" fill="#8A7766">{d.label}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function PunkteLegende() {
  return (
    <div className="row small muted" style={{ gap: 14 }}>
      {PUNKTE_ARTEN.map((a) => (
        <span key={a} className="row" style={{ gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: PUNKTE_FARBE[a] }} /> {PUNKTE_NAME[a]}
        </span>
      ))}
    </div>
  );
}

/** Kategorie einer Übung als farbige Chips. */
export function KategorieChips({ kategorie }: { kategorie: Kategorie }) {
  const arten: PunkteArt[] = kategorie === 'beide' ? ['gesundheit', 'bouldern'] : [kategorie];
  return (
    <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      {arten.map((a) => (
        <span key={a} className="punkte-chip" style={{ background: PUNKTE_HELL[a], color: PUNKTE_FARBE[a], padding: '2px 8px', fontSize: 12 }}>
          <Icon name={PUNKTE_ICON[a]} size={13} stroke={2.4} />{kategorie === 'beide' ? '½ ' : ''}{PUNKTE_NAME[a]}
        </span>
      ))}
    </span>
  );
}
