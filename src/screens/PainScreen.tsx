import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db } from '../db';
import { Icon } from '../components/Icon';
import { EmergencyNotice, PainSlider, ScreenHeader, painColors } from '../components/ui';
import { ORT_NAME, type Ort, type PainLog } from '../types';
import { dayKey, formatLong } from '../logic/dates';
import { refresh } from '../logic/engine';

const ORTE: Ort[] = ['unterer_ruecken', 'gesaess', 'bein_links', 'bein_rechts'];

export function PainScreen({ datum }: { datum: string }) {
  const app = useApp();
  const existing = useLiveQuery(() => db.painLogs.get(datum).then((p) => p ?? null), [datum]);
  const [log, setLog] = useState<PainLog | null>(null);
  const [showNote, setShowNote] = useState(false);

  useEffect(() => {
    if (existing === undefined || log) return;
    setLog(existing ?? { datum, stufe: 0, orte: [], ausstrahlung: false, taubheitKribbeln: false, notiz: '' });
    if (existing?.notiz) setShowNote(true);
  }, [existing, datum, log]);

  if (!log) return <div className="screen" />;
  const set = (patch: Partial<PainLog>) => setLog({ ...log, ...patch });
  const toggleOrt = (o: Ort) => set({ orte: log.orte.includes(o) ? log.orte.filter((x) => x !== o) : [...log.orte, o] });

  const save = async () => {
    await db.painLogs.put(log);
    const c = await refresh();
    app.celebrate(c);
    app.pop();
    app.toast('Eingetragen. Danke, dass du auf dich achtest.');
  };

  return (
    <div className="screen">
      <ScreenHeader onBack={app.pop} backLabel="Schließen" right={<span className="muted" style={{ fontSize: 14, fontWeight: 500 }}>{datum === dayKey() ? 'Heute' : formatLong(datum)}</span>} />
      <h1 style={{ fontSize: 28 }}>Wie geht’s deinem Rücken{datum === dayKey() ? ' heute' : ''}?</h1>

      <PainSlider value={log.stufe} onChange={(v) => set({ stufe: v })} />

      <section className="stack">
        <p className="label">Wo spürst du es?</p>
        <div className="grid2">
          {ORTE.map((o) => (
            <button key={o} className="chip" aria-pressed={log.orte.includes(o)} onClick={() => toggleOrt(o)}>{ORT_NAME[o]}</button>
          ))}
        </div>
      </section>

      <section className="stack">
        <p className="label">Außerdem</p>
        <div className="grid2">
          <button className="chip" aria-pressed={log.ausstrahlung} onClick={() => set({ ausstrahlung: !log.ausstrahlung })}>Zieht ins Bein</button>
          <button className="chip" aria-pressed={log.taubheitKribbeln} onClick={() => set({ taubheitKribbeln: !log.taubheitKribbeln })}>Taub / Kribbeln</button>
        </div>
        {log.taubheitKribbeln && (
          <p className="notice warn" role="status">Taubheit oder Kribbeln bitte ärztlich abklären lassen.</p>
        )}
        {showNote ? (
          <textarea className="input" aria-label="Notiz" placeholder="Notiz (optional)" value={log.notiz} onChange={(e) => set({ notiz: e.target.value })} />
        ) : (
          <button className="btn ghost" style={{ justifyContent: 'flex-start', padding: 0 }} onClick={() => setShowNote(true)}>+ Notiz hinzufügen</button>
        )}
      </section>

      <div className="stack" style={{ marginTop: 'auto' }}>
        <button className="btn" onClick={save}>Speichern</button>
        <EmergencyNotice />
      </div>
    </div>
  );
}

export function PainDiaryScreen() {
  const app = useApp();
  const logs = useLiveQuery(() => db.painLogs.orderBy('datum').reverse().toArray(), []);
  const today = dayKey();
  const hasToday = logs?.some((l) => l.datum === today);

  return (
    <div className="screen">
      <ScreenHeader title="Schmerztagebuch" onBack={app.pop} />
      <EmergencyNotice />
      {!hasToday && (
        <button className="btn" onClick={() => app.push({ name: 'pain', datum: today })}>Schmerz heute eintragen</button>
      )}
      {logs && logs.length === 0 && <p className="muted">Noch keine Einträge. Ein Eintrag dauert nur ein paar Sekunden.</p>}
      <div className="stack" style={{ gap: 8 }}>
        {logs?.map((l) => (
          <button key={l.datum} className="link-row" onClick={() => app.push({ name: 'pain', datum: l.datum })}>
            <span className="pain-bubble" style={{ width: 40, height: 40, fontSize: 19, borderWidth: 2, background: painColors(l.stufe).bg, borderColor: painColors(l.stufe).border }}>{l.stufe}</span>
            <span className="grow">
              <span style={{ display: 'block' }}>{l.datum === today ? 'Heute' : formatLong(l.datum)}</span>
              <span className="small muted" style={{ fontWeight: 500 }}>
                {[...l.orte.map((o) => ORT_NAME[o]), l.ausstrahlung ? 'zieht ins Bein' : '', l.taubheitKribbeln ? 'Taub/Kribbeln' : '', l.ruhetag ? 'Ruhetag' : ''].filter(Boolean).join(' · ') || 'keine Details'}
              </span>
            </span>
            <span style={{ color: 'var(--soft)' }}><Icon name="edit" size={20} /></span>
          </button>
        ))}
      </div>
    </div>
  );
}
