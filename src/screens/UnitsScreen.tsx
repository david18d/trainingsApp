import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId, withDefaults } from '../db';
import { resolveItem, unitAvailable, zielText } from '../logic/phase';
import { Icon } from '../components/Icon';
import { ScreenHeader, Stepper, Switch } from '../components/ui';
import { KATEGORIE_NAME, PHASE_NAME, type Exercise, type Kategorie, type Unit, type UnitItem } from '../types';

export function UnitsScreen() {
  const app = useApp();
  const data = useLiveQuery(async () => ({
    units: await db.units.orderBy('reihenfolge').toArray(),
    exercises: await db.exercises.toArray(),
    settings: withDefaults(await db.settings.get('main'))
  }), []);
  if (!data) return <div className="screen" />;
  const { units, exercises, settings } = data;
  const phase = settings.aktuellePhase;

  const copy = async (u: Unit) => {
    const max = Math.max(0, ...units.map((x) => x.reihenfolge));
    const id = newId();
    const { abschluss, hinweis, abPhase, keinZirkel, fingerEinheit, dauerMin } = u;
    await db.units.put({
      id, name: `Kopie von ${u.name}`, vordefiniert: false, items: structuredClone(u.items), reihenfolge: max + 1, inRotation: false,
      abschluss, hinweis, abPhase, keinZirkel, fingerEinheit, dauerMin
    });
    app.push({ name: 'unitEdit', unitId: id });
  };

  const createEmpty = async () => {
    const max = Math.max(0, ...units.map((x) => x.reihenfolge));
    const id = newId();
    await db.units.put({ id, name: 'Meine Einheit', vordefiniert: false, items: [], reihenfolge: max + 1, inRotation: false });
    app.push({ name: 'unitEdit', unitId: id });
  };

  return (
    <div className="screen">
      <h1>Einheiten</h1>
      <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Einheiten in der Rotation werden dir abwechselnd als „Nächste Einheit“ vorgeschlagen. Starten kannst du jede.</p>
      {units.map((u) => {
        const names = u.items
          .map((i) => resolveItem(i, phase))
          .map((v) => v && exercises.find((e) => e.id === v.exerciseId)?.name)
          .filter(Boolean);
        const frei = unitAvailable(u, phase);
        return (
          <section key={u.id} className="card stack" style={{ gap: 12, opacity: frei ? 1 : 0.6 }}>
            <div className="spread" style={{ alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ fontSize: 19 }}>{u.name}</h3>
                <p className="small muted" style={{ marginTop: 4, lineHeight: 1.4 }}>
                  {frei ? `${names.length} ${names.length === 1 ? 'Übung' : 'Übungen'}: ${names.join(', ') || '–'}` : `ab Phase ${u.abPhase} (${PHASE_NAME[u.abPhase ?? 1]})`}
                </p>
              </div>
              <span className={u.vordefiniert ? 'tag grey' : 'tag'}>{u.vordefiniert ? 'Vorlage' : 'Eigene'}</span>
            </div>
            <Switch checked={u.inRotation} onChange={(v) => db.units.update(u.id, { inRotation: v })} label="In der Rotation" />
            <button className="btn" disabled={u.items.length === 0 || !frei} onClick={() => app.push({ name: 'training', unitId: u.id })}>Starten</button>
            <div className={u.vordefiniert ? 'stack' : 'grid2'}>
              {!u.vordefiniert && (
                <button className="btn small secondary" style={{ width: '100%' }} onClick={() => app.push({ name: 'unitEdit', unitId: u.id })}><Icon name="edit" size={18} /> Bearbeiten</button>
              )}
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => copy(u)}><Icon name="copy" size={18} /> {u.vordefiniert ? 'Als Vorlage kopieren' : 'Kopieren'}</button>
            </div>
          </section>
        );
      })}
      <button className="btn secondary" onClick={createEmpty}><Icon name="plus" size={20} /> Neue leere Einheit</button>
    </div>
  );
}

export function UnitEditScreen({ unitId }: { unitId: string }) {
  const app = useApp();
  const data = useLiveQuery(async () => ({ unit: await db.units.get(unitId), exercises: await db.exercises.toArray() }), [unitId]);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!data) return <div className="screen" />;
  const { unit, exercises } = data;
  if (!unit) return <div className="screen"><ScreenHeader onBack={app.pop} /><p>Diese Einheit gibt es nicht mehr.</p></div>;
  if (unit.vordefiniert) {
    return <div className="screen"><ScreenHeader onBack={app.pop} /><p>Vorlagen können nicht bearbeitet werden. Kopiere sie, um sie anzupassen.</p></div>;
  }

  const save = (patch: Partial<Unit>) => db.units.update(unit.id, patch);
  const setItems = (items: UnitItem[]) => save({ items });
  const updateItem = (i: number, patch: Partial<UnitItem>) => setItems(unit.items.map((it, k) => (k === i ? { ...it, ...patch } : it)));
  const move = (i: number, dir: -1 | 1) => {
    const items = [...unit.items];
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    setItems(items);
  };
  const add = (ex: Exercise) => {
    const item: UnitItem = { exerciseId: ex.id, saetze: ex.messart === 'routen' ? 0 : 3 };
    if (ex.messart === 'zeit') item.zielSekunden = 20;
    if (ex.messart === 'wdh') item.zielWdh = 10;
    if (ex.messart === 'gewicht_wdh') { item.zielWdh = 10; item.zielGewicht = 5; }
    setItems([...unit.items, item]);
    setAdding(false);
  };

  const groups = (['ruecken_rumpf', 'kletterkraft', 'ausgleich'] as Kategorie[]).map((k) => ({ k, list: exercises.filter((e) => e.kategorie === k) }));

  return (
    <div className="screen">
      <ScreenHeader title="Einheit bearbeiten" onBack={app.pop} />
      <div className="field">
        <label htmlFor="unit-name">Name</label>
        <NameInput initial={unit.name} onSave={(name) => save({ name })} />
      </div>

      <div className="stack">
        {unit.items.length === 0 && <p className="muted">Noch keine Übungen. Füge unten welche hinzu.</p>}
        {unit.items.map((item, i) => {
          const ex = exercises.find((e) => e.id === item.exerciseId);
          return (
            <section key={i} className="card stack" style={{ gap: 12 }}>
              <div className="spread" style={{ alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <h3>{ex?.name ?? 'Unbekannte Übung'}</h3>
                  <p className="small muted" style={{ marginTop: 2 }}>{ex ? KATEGORIE_NAME[ex.kategorie] : ''} · {zielText(item, ex)}</p>
                  {item.weitere?.map((w) => (
                    <p key={w.exerciseId} className="small muted" style={{ marginTop: 2 }}>
                      ab Phase {w.phase}: {exercises.find((e) => e.id === w.exerciseId)?.name ?? '–'}
                    </p>
                  ))}
                </div>
                <div className="row" style={{ gap: 4 }}>
                  <button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label="Nach oben" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={18} /></button>
                  <button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label="Nach unten" disabled={i === unit.items.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={18} /></button>
                  <button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label="Entfernen" onClick={() => setItems(unit.items.filter((_, k) => k !== i))}><Icon name="trash" size={18} /></button>
                </div>
              </div>
              {ex?.messart !== 'routen' && <div className="spread"><span className="label">Sätze</span><Stepper label="Sätze" value={item.saetze} min={1} max={10} onChange={(v) => updateItem(i, { saetze: v })} /></div>}
              {ex?.messart === 'zeit' && (
                <div className="spread"><span className="label">Sekunden</span><Stepper label="Sekunden" value={item.zielSekunden ?? 20} min={5} max={600} step={5} onChange={(v) => updateItem(i, { zielSekunden: v })} /></div>
              )}
              {(ex?.messart === 'wdh' || ex?.messart === 'gewicht_wdh') && (
                <div className="spread"><span className="label">Wiederholungen</span><Stepper label="Wiederholungen" value={item.zielWdh ?? 10} min={1} max={100} onChange={(v) => updateItem(i, { zielWdh: v })} /></div>
              )}
              {ex?.messart === 'gewicht_wdh' && (
                <div className="spread"><span className="label">Gewicht (kg)</span><Stepper label="Gewicht" value={item.zielGewicht ?? 5} min={0} max={200} step={0.5} onChange={(v) => updateItem(i, { zielGewicht: v })} /></div>
              )}
            </section>
          );
        })}
      </div>

      {adding ? (
        <section className="card stack">
          <div className="spread"><h3>Übung hinzufügen</h3><button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label="Schließen" onClick={() => setAdding(false)}><Icon name="close" size={18} /></button></div>
          {groups.map((g) => (
            <div key={g.k} className="stack" style={{ gap: 6 }}>
              <p className="small muted" style={{ fontWeight: 700, marginTop: 6 }}>{KATEGORIE_NAME[g.k]}</p>
              {g.list.map((ex) => (
                <button key={ex.id} className="link-row" style={{ background: 'var(--cream)', minHeight: 50 }} onClick={() => add(ex)}>
                  <span className="grow">{ex.name}{ex.pausiert ? ' (pausiert)' : ''}</span>
                  <Icon name="plus" size={20} />
                </button>
              ))}
            </div>
          ))}
          <button className="btn ghost" onClick={() => app.push({ name: 'exerciseEdit' })}>Eigene Übung anlegen</button>
        </section>
      ) : (
        <button className="btn secondary" onClick={() => setAdding(true)}><Icon name="plus" size={20} /> Übung hinzufügen</button>
      )}

      {confirmDelete ? (
        <div className="card stack">
          <p>„{unit.name}“ wirklich löschen? Dein Verlauf bleibt erhalten.</p>
          <div className="grid2">
            <button className="btn small secondary" style={{ width: '100%' }} onClick={() => setConfirmDelete(false)}>Behalten</button>
            <button className="btn small dark" style={{ width: '100%' }} onClick={async () => { await db.units.delete(unit.id); app.pop(); }}>Löschen</button>
          </div>
        </div>
      ) : (
        <button className="btn ghost" onClick={() => setConfirmDelete(true)}>Einheit löschen</button>
      )}
    </div>
  );
}

function NameInput({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <input id="unit-name" className="input" value={value} onChange={(e) => setValue(e.target.value)}
      onBlur={() => onSave(value.trim() || 'Meine Einheit')} />
  );
}
