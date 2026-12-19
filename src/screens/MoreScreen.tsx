import { useApp } from '../app-context';
import { Icon } from '../components/Icon';

export function MoreScreen() {
  const app = useApp();
  const rows: { label: string; icon: string; onClick: () => void }[] = [
    { label: 'Schmerztagebuch', icon: 'heart', onClick: () => app.push({ name: 'painDiary' }) },
    { label: 'Übungen', icon: 'dumbbell', onClick: () => app.push({ name: 'exercises' }) },
    { label: 'Einstellungen & Sichern', icon: 'settings', onClick: () => app.push({ name: 'settings' }) }
  ];
  return (
    <div className="screen">
      <h1>Mehr</h1>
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
        BackUp · Stark zurück. Schritt für Schritt.<br />Alle Daten bleiben auf diesem iPhone.
      </p>
    </div>
  );
}
