import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId } from '../db';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ui';
import { KATEGORIE_NAME, MESSART_NAME, type Exercise, type Kategorie, type Messart } from '../types';

const KATS: Kategorie[] = ['ruecken_rumpf', 'kletterkraft', 'ausgleich'];

export function ExercisesScreen() {
  const app = useApp();
  const exercises = useLiveQuery(() => db.exercises.toArray(), []);
  if (!exercises) return <div className="screen" />;
  const paused = exercises.filter((e) => e.pausiert);

  const reactivate = async (e: Exercise) => {
    await db.exercises.update(e.id, { pausiert: false, pausiertGrund: undefined });
    app.toast(`${e.name} ist wieder aktiv.`);
  };

  return (
    <div className="screen">
      <ScreenHeader title="Übungen" onBack={app.pop} />

      {paused.length > 0 && (
        <section className="stack">
          <h2>Pausiert</h2>
          {paused.map((e) => (
            <div key={e.id} className="card stack" style={{ gap: 10, background: '#FBF4EC' }}>
              <div>
                <h3>{e.name}</h3>
                <p className="small muted" style={{ marginTop: 4, lineHeight: 1.4 }}>Pausiert: {e.pausiertGrund ?? 'von dir pausiert'}. Kein Problem – deine Gesundheit geht vor.</p>
              </div>
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => reactivate(e)}>Wieder aktivieren</button>
            </div>
          ))}
        </section>
      )}

      {KATS.map((k) => (
        <section key={k} className="stack" style={{ gap: 8 }}>
          <h2>{KATEGORIE_NAME[k]}</h2>
          {exercises.filter((e) => e.kategorie === k).map((e) => (
            <button key={e.id} className="link-row" style={{ opacity: e.pausiert ? 0.6 : 1 }} onClick={() => app.push({ name: 'exerciseEdit', id: e.id })}>
              <span className="grow">
                <span style={{ display: 'block' }}>{e.name}</span>
                <span className="small muted" style={{ fontWeight: 500 }}>{MESSART_NAME[e.messart]}{e.pausiert ? ' · pausiert' : ''}{e.vordefiniert ? '' : ' · eigene'}</span>
              </span>
              <span style={{ color: 'var(--soft)' }}><Icon name="chevron" size={18} /></span>
            </button>
          ))}
        </section>
      ))}

      <button className="btn" onClick={() => app.push({ name: 'exerciseEdit' })}><Icon name="plus" size={20} /> Eigene Übung anlegen</button>
    </div>
  );
}

export function ExerciseEditScreen({ id }: { id?: string }) {
  const app = useApp();
  const existing = useLiveQuery(async (): Promise<Exercise | null> => (id ? (await db.exercises.get(id)) ?? null : null), [id]);
  const [form, setForm] = useState<Exercise | null>(null);

  useEffect(() => {
    if (existing === undefined || form) return;
    setForm(existing ?? { id: newId(), name: '', kategorie: 'ruecken_rumpf', messart: 'wdh', beschreibung: '', vordefiniert: false, pausiert: false });
  }, [existing, form]);

  if (!form) return <div className="screen" />;
  const readOnly = form.vordefiniert;
  const set = (p: Partial<Exercise>) => setForm({ ...form, ...p });

  const save = async () => {
    if (!form.name.trim()) return;
    await db.exercises.put({ ...form, name: form.name.trim() });
    app.pop();
  };

  const togglePause = async () => {
    const pausiert = !form.pausiert;
    const patch = { pausiert, pausiertGrund: pausiert ? 'von dir pausiert' : undefined };
    await db.exercises.update(form.id, patch);
    set(patch);
    app.toast(pausiert ? `${form.name} ist pausiert.` : `${form.name} ist wieder aktiv.`);
  };

  return (
    <div className="screen">
      <ScreenHeader title={id ? form.name || 'Übung' : 'Neue Übung'} onBack={app.pop} />

      {readOnly ? (
        <>
          <div className="row" style={{ gap: 8 }}>
            <span className="tag">{KATEGORIE_NAME[form.kategorie]}</span>
            <span className="tag grey">{MESSART_NAME[form.messart]}</span>
          </div>
          <p style={{ fontSize: 16, lineHeight: 1.55 }}>{form.beschreibung}</p>
        </>
      ) : (
        <>
          <div className="field">
            <label htmlFor="ex-name">Name</label>
            <input id="ex-name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Katze-Kuh" />
          </div>
          <div className="field">
            <span className="label">Bereich</span>
            <div className="grid3" style={{ gap: 6 }}>
              {KATS.map((k) => (
                <button key={k} className="chip" style={{ fontSize: 13, padding: '0 6px' }} aria-pressed={form.kategorie === k} onClick={() => set({ kategorie: k })}>{KATEGORIE_NAME[k]}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="label">Was wird gezählt?</span>
            <div className="stack" style={{ gap: 6 }}>
              {(['wdh', 'zeit', 'gewicht_wdh'] as Messart[]).map((m) => (
                <button key={m} className="chip" aria-pressed={form.messart === m} onClick={() => set({ messart: m })}>{MESSART_NAME[m]}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="ex-desc">Anleitung</label>
            <textarea id="ex-desc" className="input" value={form.beschreibung} onChange={(e) => set({ beschreibung: e.target.value })} placeholder="Worauf achtest du?" />
          </div>
          <button className="btn" disabled={!form.name.trim()} onClick={save}>Speichern</button>
        </>
      )}

      {id && (
        <div className="stack" style={{ marginTop: 8 }}>
          {form.pausiert && <p className="notice warn">Pausiert: {form.pausiertGrund ?? 'von dir pausiert'}.</p>}
          <button className="btn secondary" onClick={togglePause}>{form.pausiert ? 'Wieder aktivieren' : 'Übung pausieren'}</button>
        </div>
      )}
    </div>
  );
}
