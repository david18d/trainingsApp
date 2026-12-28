import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, loescheUebung, newId, setzeIntensitaet } from '../db';
import { Icon } from '../components/Icon';
import { ExerciseList } from '../components/ExerciseList';
import { IntensitaetBalken, IntensitaetWahl } from '../components/Intensitaet';
import { KategorieText } from '../components/Punkte';
import { KategorieKnoepfe, MESSARTEN } from '../components/UebungWahl';
import { bestwerte, MassWahl, UebungsFortschritt, UebungStern, useMass } from '../components/UebungsFortschritt';
import { ScreenHeader, Switch } from '../components/ui';
import { PARAM_KATALOG, mainParamIds, paramsOf } from '../logic/params';
import { nurZeit } from '../logic/plan';
import { MESSART_NAME, type Exercise, type Intensitaet, type Kategorie, type Messart, type ParamDef } from '../types';
import { V } from '../variant';

export function ExercisesScreen() {
  const app = useApp();
  const exercises = useLiveQuery(async () => (await db.exercises.toArray()).filter((e) => !e.geloescht), []);
  if (!exercises) return <div className="screen" />;
  return (
    <div className="screen">
      <div className="spread">
        <h1>Übungen</h1>
        <button className="btn small secondary" aria-label="Eigene Übung anlegen" onClick={() => app.push({ name: 'exerciseEdit' })}><Icon name="plus" size={18} /> Neu</button>
      </div>
      <ExerciseList exercises={exercises} pausierteZuerst onPick={(e) => app.push({ name: 'exerciseEdit', id: e.id })}
        hint={(e) => [e.pausiert ? 'pausiert' : '', e.vordefiniert ? '' : 'eigene'].filter(Boolean).join(' · ')} />
    </div>
  );
}

export function ExerciseEditScreen({ id }: { id?: string }) {
  const app = useApp();
  const existing = useLiveQuery(async (): Promise<Exercise | null> => (id ? (await db.exercises.get(id)) ?? null : null), [id]);
  const trainiert = useLiveQuery(async () => (id ? (await db.sessions.orderBy('datum').toArray()).filter((s) => s.eintraege.some((e) => e.exerciseId === id)) : []), [id]) ?? [];
  const koerpergewicht = useLiveQuery(async () => (await db.settings.get('main'))?.koerpergewicht, []);
  const [mass, setMass] = useMass();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [form, setForm] = useState<Exercise | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (existing === undefined || form) return;
    const base = existing ?? { id: newId(), name: '', kategorie: '', intensitaet: 3 as const, messart: 'gewicht_wdh' as const, beschreibung: '', vordefiniert: false, pausiert: false };
    setForm({ ...base, parameter: paramsOf(base) });
  }, [existing, form]);

  if (!form) return <div className="screen" />;
  const readOnly = form.vordefiniert;
  const fortschritt = id && trainiert.length > 0 && (
    <section className="card stack">
      <h2>Dein Fortschritt</h2>
      <MassWahl wert={mass} onChange={setMass} />
      <p className="small">{bestwerte(form, trainiert, mass, koerpergewicht).map((b) => `Bestwert${b.hantel ? ` ${b.hantel}` : ''}: ${b.text}`).join(' · ')}</p>
      <UebungsFortschritt ex={form} sessions={trainiert} mass={mass} koerpergewicht={koerpergewicht} />
    </section>
  );
  const set = (p: Partial<Exercise>) => {
    setForm({ ...form, ...p });
    setDirty(true);
  };

  // Bei vorhandenen Übungen gilt die Stufe sofort, ohne „Speichern“
  const waehleIntensitaet = (intensitaet: Intensitaet) => {
    if (!existing) return set({ intensitaet });
    setForm({ ...form, intensitaet });
    void setzeIntensitaet(form.id, intensitaet);
  };

  const save = async () => {
    if (!form.name.trim()) return;
    const ids = (ps: ParamDef[] | undefined) => (ps ?? []).map((p) => p.id).sort().join(',');
    const paramGeaendert = !!existing && ids(paramsOf(existing)) !== ids(form.parameter);
    if (readOnly) await db.exercises.update(form.id, { parameter: form.parameter, parameterGeaendert: paramGeaendert || existing?.parameterGeaendert, kategorie: form.kategorie, name: form.name.trim(), beschreibung: form.beschreibung, textGeaendert: existing?.name !== form.name.trim() || existing?.beschreibung !== form.beschreibung || existing?.textGeaendert,
      kategorieGeaendert: existing?.kategorie !== form.kategorie || existing?.kategorieGeaendert,
      intensitaet: form.intensitaet, intensitaetGeaendert: existing?.intensitaet !== form.intensitaet || existing?.intensitaetGeaendert });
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
      <ScreenHeader title={id ? form.name || 'Übung' : 'Neue Übung'} onBack={app.pop}
        right={existing && <UebungStern ex={form} onChange={(favorit) => setForm({ ...form, favorit })} />} />

      {readOnly ? (
        <>
          <div className="row" style={{ gap: 14 }}>
            <KategorieText kategorie={form.kategorie} />
            <IntensitaetBalken wert={form.intensitaet} text />
          </div>
          <p style={{ fontSize: 16, lineHeight: 1.55 }}>{form.beschreibung}</p>
          <IntensitaetWahl value={form.intensitaet ?? 3} nachZeit={!!form.punkteProStunde || form.messart === 'routen'} onChange={waehleIntensitaet} />
          {fortschritt}
          <details className="card klapp">
            <summary>Übung anpassen</summary>
            <div className="stack" style={{ gap: 20, paddingTop: 14 }}>
              <div className="field">
                <label htmlFor="ex-name">Name</label>
                <input id="ex-name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Maschinenrudern" />
              </div>
              <div className="field">
                <label htmlFor="ex-desc">Anleitung</label>
                <textarea id="ex-desc" className="input" value={form.beschreibung} onChange={(e) => set({ beschreibung: e.target.value })} placeholder="Worauf achtest du?" />
              </div>
              <KategorieWahl value={form.kategorie} onChange={(kategorie) => set({ kategorie })} />
              {!nurZeit(form) && <ParamEditor messart={form.messart} params={form.parameter ?? []} onChange={(parameter) => set({ parameter })} />}
            </div>
          </details>
        </>
      ) : (
        <>
          <div className="field">
            <label htmlFor="ex-name">Name</label>
            <input id="ex-name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Maschinenrudern" />
          </div>
          <div className="field">
            <span className="label">Was zählst du?</span>
            <div className="grid2" style={{ gap: 6 }}>
              {MESSARTEN.map((m) => (
                <button key={m} className="chip" style={{ fontSize: 13, padding: '0 4px' }} aria-pressed={form.messart === m} onClick={() => set({ messart: m, parameter: paramsOf({ messart: m, parameter: form.parameter }) })}>{MESSART_NAME[m]}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="label">Wofür?</span>
            <KategorieKnoepfe value={form.kategorie} onChange={(kategorie) => set({ kategorie })} />
          </div>
          <IntensitaetWahl value={form.intensitaet ?? 3} nachZeit={!!form.punkteProStunde || form.messart === 'routen'} onChange={waehleIntensitaet} />
          <details className="card klapp">
            <summary>Mehr einstellen</summary>
            <div className="stack" style={{ gap: 20, paddingTop: 14 }}>
              <div className="field">
                <label htmlFor="ex-desc">Anleitung</label>
                <textarea id="ex-desc" className="input" value={form.beschreibung} onChange={(e) => set({ beschreibung: e.target.value })} placeholder="Worauf achtest du?" />
              </div>
              {!nurZeit(form) && <ParamEditor messart={form.messart} params={form.parameter ?? []} onChange={(parameter) => set({ parameter })} />}
            </div>
          </details>
          {fortschritt}
        </>
      )}

      {(!readOnly || dirty) && (
        <button className="btn" disabled={!form.name.trim() || !form.kategorie} onClick={save}>Speichern</button>
      )}

      {id && (
        <div className="stack" style={{ marginTop: 8 }}>
          {form.pausiert && <p className="notice warn">Pausiert: {form.pausiertGrund ?? 'von dir pausiert'}.</p>}
          <button className={form.pausiert ? 'btn secondary' : 'btn ghost'} onClick={togglePause}>{form.pausiert ? 'Wieder aktivieren' : 'Übung pausieren'}</button>
          {!V.schmerz && !readOnly && (confirmDelete ? (
            <div className="card stack">
              <p>„{form.name}“ wirklich löschen? Sie verschwindet auch aus deinen eigenen Trainings. Dein Verlauf bleibt erhalten.</p>
              <div className="grid2">
                <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setConfirmDelete(false)}>Behalten</button>
                <button className="btn small dark" style={{ width: '100%' }} onClick={async () => { await loescheUebung(form.id); app.toast(`${form.name} ist gelöscht.`); app.pop(); }}>Löschen</button>
              </div>
            </div>
          ) : (
            <button className="btn ghost" onClick={() => setConfirmDelete(true)}>Übung löschen</button>
          ))}
        </div>
      )}
    </div>
  );
}

function ParamEditor({ messart, params, onChange }: { messart: Messart; params: ParamDef[]; onChange: (p: ParamDef[]) => void }) {
  const [custom, setCustom] = useState<ParamDef | null>(null);
  const main = mainParamIds(messart);
  const available = PARAM_KATALOG.filter((k) => !params.some((p) => p.id === k.id) && (V.schmerz || k.id !== 'schmerz'));

  return (
    <section className="stack" style={{ gap: 12 }}>
      <p className="small muted" style={{ lineHeight: 1.4 }}>Diese Werte kannst du im Training bei der Übung eintragen.</p>
      {params.map((p) => (
        <div key={p.id} className="spread" style={{ minHeight: 44, borderTop: '1px solid var(--set-border)', paddingTop: 8 }}>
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

function KategorieWahl({ value, onChange }: { value: Kategorie; onChange: (k: Kategorie) => void }) {
  return (
    <div className="field">
      <span className="label">Punkte für (bis zu zwei)</span>
      <KategorieKnoepfe value={value} onChange={(k) => k && onChange(k)} />
    </div>
  );
}
