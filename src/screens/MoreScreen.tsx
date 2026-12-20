import { useApp } from '../app-context';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ui';
import { V } from '../variant';

export function MoreScreen({ overlay = false }: { overlay?: boolean }) {
  const app = useApp();
  const rows: { label: string; icon: string; onClick: () => void }[] = [
    ...(V.schmerz ? [{ label: 'Schmerztagebuch', icon: 'heart', onClick: () => app.push({ name: 'painDiary' }) }] : []),
    { label: 'Übungen', icon: 'dumbbell', onClick: () => app.push({ name: 'exercises' }) },
    { label: 'Einstellungen & Sichern', icon: 'settings', onClick: () => app.push({ name: 'settings' }) }
  ];
  return (
    <div className="screen">
      {overlay ? <ScreenHeader title="Mehr" onBack={app.pop} /> : <h1>Mehr</h1>}
      <div className="stack" style={{ gap: 8 }}>
        {rows.map((r) => (
          <button key={r.label} className="link-row" onClick={r.onClick}>
            <span style={{ color: 'var(--orange-dark)', display: 'flex' }}><Icon name={r.icon} /></span>
            <span className="grow">{r.label}</span>
            <span style={{ color: 'var(--soft)', display: 'flex' }}><Icon name="chevron" size={18} /></span>
          </button>
        ))}
      </div>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 24, lineHeight: 1.5 }}>
        {V.id === 'locked' ? 'LOCKED · Locked in. Send it.' : 'BackUp · Stark zurück. Schritt für Schritt.'}<br />Alle Daten bleiben auf diesem {V.geraet}.
      </p>
    </div>
  );
}
