import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from './Icon';
import type { Celebration } from '../logic/engine';
import { V } from '../variant';

/** Umschalter zwischen Bereichen einer Seite. */
export function Segmente<T extends string>({ optionen, wert, onChange, label }: { optionen: readonly { id: T; name: string }[]; wert: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmente" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${optionen.length}, minmax(0, 1fr))` }}>
      {optionen.map((o) => <button key={o.id} aria-pressed={o.id === wert} onClick={() => onChange(o.id)}>{o.name}</button>)}
    </div>
  );
}

export function ScreenHeader({ title, onBack, backLabel = 'Zurück', right }: { title?: string; onBack?: () => void; backLabel?: string; right?: ReactNode }) {
  return (
    <div className="spread" style={{ minHeight: 44 }}>
      <div className="row" style={{ minWidth: 0 }}>
        {onBack && (
          <button className="icon-btn" onClick={onBack} aria-label={backLabel}>
            <Icon name={backLabel === 'Schließen' ? 'close' : 'back'} size={20} stroke={2.5} />
          </button>
        )}
        {title && <h2 style={{ fontSize: 22 }}>{title}</h2>}
      </div>
      {right}
    </div>
  );
}

export function Ring({ value, max, size = 92, stroke = 11, children, label }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode; label: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = max > 0 ? Math.min(value / max, 1) : 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'var(--peach)' }} strokeWidth={stroke} />
        {frac > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={`${c * frac} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ stroke: 'var(--orange)', transition: 'stroke-dasharray .4s' }} />
        )}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
    </div>
  );
}

/** Zahlenfeld, in das man auch Kommazahlen tippen kann (behält den Text, bis er gültig ist). */
export function NumField({ value, onChange, label, step = 1, min = 0, max = 9999, className = 'num-input', style }: {
  value: number | undefined; onChange: (v: number | undefined) => void; label: string;
  step?: number; min?: number; max?: number; className?: string; style?: CSSProperties;
}) {
  const fmt = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? '' : String(v).replace('.', ','));
  const [text, setText] = useState(fmt(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(fmt(value));
  }, [value, focused]);
  return (
    <input
      className={className}
      style={style}
      aria-label={label}
      inputMode={step % 1 === 0 ? 'numeric' : 'decimal'}
      value={text}
      onFocus={() => setFocused(true)}
      onBlur={() => { setFocused(false); setText(fmt(value)); }}
      onChange={(e) => {
        const raw = e.target.value.replace(/[^0-9.,]/g, '');
        setText(raw);
        if (raw === '') return onChange(undefined);
        const v = parseFloat(raw.replace(',', '.'));
        if (Number.isFinite(v)) onChange(Math.max(min, Math.min(max, v)));
      }}
    />
  );
}

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string }) {
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v / step) * step));
  return (
    <div className="stepper">
      <button type="button" aria-label={`${label} verringern`} onClick={() => onChange(clamp(value - step))}>−</button>
      <NumField className="" label={label} value={value} step={step} min={min} max={max} onChange={(v) => onChange(v ?? min)} />
      <button type="button" aria-label={`${label} erhöhen`} onClick={() => onChange(clamp(value + step))}>+</button>
    </div>
  );
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="toggle">
      <label htmlFor={id} style={{ flex: 1 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        {hint && <span className="muted small" style={{ display: 'block' }}>{hint}</span>}
      </label>
      <span className="switch">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span />
      </span>
    </div>
  );
}

const PAIN_NAMES = ['Kein Schmerz', 'Leicht', 'Mäßig', 'Deutlich', 'Stark', 'Schlimmster vorstellbarer Schmerz'];
const PAIN_DESCS = [
  'Alles entspannt.',
  'Merkt man, stört aber nicht.',
  'Lenkt ab, Alltag geht normal.',
  'Schränkt Bewegung und Alltag ein.',
  'An anderes denken fällt schwer.',
  'Schlimmer geht es nicht.'
];

export function painText(v: number): { title: string; desc: string } {
  if (v % 2 === 1) {
    return { title: `Zwischen ${PAIN_NAMES[(v - 1) / 2]} und ${PAIN_NAMES[(v + 1) / 2]}`, desc: `Irgendwo zwischen ${v - 1} und ${v + 1}.` };
  }
  return { title: `${v} – ${PAIN_NAMES[v / 2]}`, desc: PAIN_DESCS[v / 2] };
}

export function painColors(v: number) {
  const hue = 120 - v * 12;
  return { bg: `hsl(${hue}, 85%, 88%)`, border: `hsl(${hue}, 65%, 40%)`, solid: `hsl(${hue}, 70%, 45%)` };
}

export function PainSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const id = useId();
  const t = painText(value);
  const c = painColors(value);
  return (
    <div className="card stack" style={{ gap: 14 }}>
      <div className="row" style={{ gap: 16 }}>
        <div className="pain-bubble" style={{ background: c.bg, borderColor: c.border }} aria-hidden="true">{value}</div>
        <div aria-live="polite">
          <p className="display" style={{ fontWeight: 700, fontSize: 19 }}>{t.title}</p>
          <p className="muted" style={{ fontSize: 14, marginTop: 3 }}>{t.desc}</p>
        </div>
      </div>
      <div>
        <label htmlFor={id} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Schmerzstufe 0 bis 10</label>
        <input id={id} className="pain-range" type="range" min={0} max={10} step={1} value={value}
          aria-valuetext={t.title} onChange={(e) => onChange(Number(e.target.value))} />
        <div className="spread small muted" style={{ marginTop: 8, fontWeight: 500 }}>
          <span>0 kein</span><span>5</span><span>10 extrem</span>
        </div>
      </div>
    </div>
  );
}

export function EmergencyNotice() {
  return (
    <p className="notice alarm" role="note">
      <b>Sofort in die Notaufnahme</b> bei Taubheit im Gesäß-/Genitalbereich oder Problemen mit Blase/Darm.
    </p>
  );
}

export function LineChart({ points, max, unit, emptyText, color = 'var(--orange)', height = 170 }: {
  points: { label: string; value: number; color?: string }[];
  max?: number; unit?: string; emptyText: string; color?: string; height?: number;
}) {
  if (points.length === 0) return <p className="muted" style={{ padding: '24px 0', textAlign: 'center' }}>{emptyText}</p>;
  const top = max ?? Math.max(...points.map((p) => p.value), 1) * 1.15;
  const W = 340, H = height, padL = top >= 1000 ? 42 : 30, padR = 18, padT = 12, padB = 26;
  const x = (i: number) => padL + (points.length === 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (points.length - 1));
  const y = (v: number) => padT + (1 - v / top) * (H - padT - padB);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const ticks = [0, top / 2, top].map((v) => Math.round(v));
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const last = points[points.length - 1];
  return (
    <svg role="img" aria-label={`Diagramm, zuletzt ${last.value}${unit ? ' ' + unit : ''}`} viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} style={{ stroke: 'var(--line)' }} strokeWidth="1" />
          <text x={padL - 6} y={y(t) + 4} fontSize="11" textAnchor="end" style={{ fill: 'var(--muted)' }}>{t}</text>
        </g>
      ))}
      <path d={path} fill="none" style={{ stroke: color }} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.value)} r={points.length > 40 ? 2.5 : 4} style={{ fill: p.color ?? color }} />
      ))}
      {points.map((p, i) => (i % labelEvery === 0 || i === points.length - 1) && (
        <text key={'l' + i} x={x(i)} y={H - 6} fontSize="11" textAnchor="middle" style={{ fill: 'var(--muted)' }}>{p.label}</text>
      ))}
    </svg>
  );
}

const CONFETTI_COLORS = V.id === 'locked' ? ['#C8F03C', '#22D3EE', '#A78BFA', '#FB7185', '#34D399'] : ['#E2550B', '#F5A46E', '#FFE3CC', '#3E8E41', '#F5C211'];

export function CelebrationModal({ item, onClose }: { item: Celebration; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(() => (document.getElementById('celebrate-ok') as HTMLButtonElement | null)?.focus(), 50);
    return () => clearTimeout(t);
  }, [item]);
  return (
    <div className="celebrate-backdrop" onClick={onClose}>
      <div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="celebrate-title" onClick={(e) => e.stopPropagation()}>
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} className="confetti" aria-hidden="true" style={{ left: `${(i * 37) % 100}%`, background: CONFETTI_COLORS[i % 5], animationDelay: `${(i % 6) * 0.08}s` }} />
        ))}
        <div className="medal"><Icon name={item.icon} size={44} /></div>
        <h2 id="celebrate-title" style={{ fontSize: 24 }}>{item.titel}</h2>
        <p className="muted" style={{ fontSize: 16, lineHeight: 1.4 }}>{item.text}</p>
        <button id="celebrate-ok" className="btn" onClick={onClose} style={{ marginTop: 6 }}>Weiter so!</button>
      </div>
    </div>
  );
}
