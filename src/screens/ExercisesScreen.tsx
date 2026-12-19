import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId } from '../db';
import { Icon } from '../components/Icon';
import { ScreenHeader, Switch } from '../components/ui';
import { PARAM_KATALOG, mainParamIds, paramsOf } from '../logic/params';
import { KATEGORIE_NAME, MESSART_NAME, type Exercise, type Kategorie, type Messart, type ParamDef } from '../types';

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
                <span className="small muted" style={{ fontWeight: 500 }}>{paramsOf(e).map((p) => p.name).join(', ')}{e.pausiert ? ' · pausiert' : ''}{e.vordefiniert ? '' : ' · eigene'}</span>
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
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (existing === undefined || form) return;
    const base = existing ?? { id: newId(), name: '', kategorie: 'ruecken_rumpf' as const, messart: 'wdh' as const, beschreibung: '', vordefiniert: false, pausiert: false };
    setForm({ ...base, parameter: paramsOf(base) });
  }, [existing, form]);

  if (!form) return <div className="screen" />;
  const readOnly = form.vordefiniert;
  const set = (p: Partial<Exercise>) => {
    setForm({ ...form, ...p });
    setDirty(true);
  };

  const save = async () => {
    if (!form.name.trim()) return;
    if (readOnly) await db.exercises.update(form.id, { parameter: form.parameter });
    else await db.exercises.put({ ...form, name: form.name.trim() });
    app.pop();
  };

  const togglePause = async () => {
    const pausiert = !form.pausiert;
    const patch = { pausiert, pausiertGrund: pausiert ? 'von dir pausiert' : undefined };
    await db.exercises.update(form.id, patch);
    setForm({ ...form, ...patch });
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
            <span className="label">Was wird hauptsächlich gezählt?</span>
            <div className="stack" style={{ gap: 6 }}>
              {(['wdh', 'zeit', 'gewicht_wdh'] as Messart[]).map((m) => (
                <button key={m} className="chip" aria-pressed={form.messart === m} onClick={() => set({ messart: m, parameter: paramsOf({ messart: m, parameter: form.parameter }) })}>{MESSART_NAME[m]}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label htmlFor="ex-desc">Anleitung</label>
            <textarea id="ex-desc" className="input" value={form.beschreibung} onChange={(e) => set({ beschreibung: e.target.value })} placeholder="Worauf achtest du?" />
          </div>
        </>
      )}

      <ParamEditor messart={form.messart} params={form.parameter ?? []} onChange={(parameter) => set({ parameter })} />

      {(!readOnly || dirty) && (
        <button className="btn" disabled={!form.name.trim()} onClick={save}>Speichern</button>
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

function ParamEditor({ messart, params, onChange }: { messart: Messart; params: ParamDef[]; onChange: (p: ParamDef[]) => void }) {
  const [custom, setCustom] = useState<ParamDef | null>(null);
  const main = mainParamIds(messart);
  const available = PARAM_KATALOG.filter((k) => !params.some((p) => p.id === k.id));

  return (
    <section className="card stack" style={{ gap: 12 }}>
      <div>
        <h3>Was trägst du ein?</h3>
        <p className="small muted" style={{ marginTop: 4, lineHeight: 1.4 }}>Diese Werte kannst du im Training bei der Übung eintragen.</p>
      </div>
      {params.map((p) => (
        <div key={p.id} className="spread" style={{ minHeight: 44, borderTop: '1px solid #F3E4D6', paddingTop: 8 }}>
          <div>
            <p style={{ fontWeight: 600 }}>{p.name}{p.einheit ? ` (${p.einheit})` : ''}</p>
            <p className="small muted">{p.proSatz ? 'pro Satz' : 'einmal pro Übung'}</p>
          </div>
          {main.includes(p.id) ? (
            <span className="small muted">Hauptwert</span>
          ) : (
            <button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label={`${p.name} entfernen`} onClick={() => onChange(params.filter((x) => x.id !== p.id))}>
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>
      ))}

      {available.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <p className="small muted" style={{ fontWeight: 700 }}>Hinzufügen</p>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            {available.map((k) => (
              <button key={k.id} className="chip" style={{ minHeight: 40, fontSize: 14 }} onClick={() => onChange([...params, k])}>
                + {k.name}{k.einheit ? ` (${k.einheit})` : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      {custom ? (
        <div className="stack" style={{ background: 'var(--cream)', borderRadius: 16, padding: 12 }}>
          <div className="grid2">
            <div className="field">
              <label htmlFor="p-name">Name</label>
              <input id="p-name" className="input" value={custom.name} placeholder="z. B. Neigung" onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="p-unit">Einheit</label>
              <input id="p-unit" className="input" value={custom.einheit} placeholder="z. B. °" onChange={(e) => setCustom({ ...custom, einheit: e.target.value })} />
            </div>
          </div>
          <div className="grid2">
            <button className="chip" aria-pressed={custom.typ === 'zahl'} onClick={() => setCustom({ ...custom, typ: 'zahl' })}>Zahl</button>
            <button className="chip" aria-pressed={custom.typ === 'text'} onClick={() => setCustom({ ...custom, typ: 'text' })}>Text</button>
          </div>
          <Switch checked={custom.proSatz} onChange={(v) => setCustom({ ...custom, proSatz: v })} label="Pro Satz eintragen" hint="Aus: einmal pro Übung" />
          <div className="grid2">
            <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setCustom(null)}>Abbrechen</button>
            <button className="btn small" style={{ width: '100%' }} disabled={!custom.name.trim()} onClick={() => {
              onChange([...params, { ...custom, name: custom.name.trim(), einheit: custom.einheit.trim(), schritt: custom.typ === 'zahl' ? 0.5 : undefined }]);
              setCustom(null);
            }}>Hinzufügen</button>
          </div>
        </div>
      ) : (
        <button className="btn ghost" style={{ justifyContent: 'flex-start', padding: 0 }}
          onClick={() => setCustom({ id: `eigen_${newId()}`, name: '', einheit: '', typ: 'zahl', proSatz: false })}>
          + Eigener Parameter
        </button>
      )}
    </section>
  );
}
