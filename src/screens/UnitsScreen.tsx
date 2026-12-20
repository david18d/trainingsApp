import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId, loescheTraining } from '../db';
import { zielText } from '../logic/plan';
import { berechnePunkte } from '../logic/points';
import { ExerciseList } from '../components/ExerciseList';
import { PunkteChips } from '../components/Punkte';
import { UebungenListe } from '../components/UebungenListe';
import { IntensitaetBalken } from '../components/Intensitaet';
import { Icon } from '../components/Icon';
import { ScreenHeader, Stepper, Switch } from '../components/ui';
import type { Exercise, Unit, UnitItem } from '../types';
import { V } from '../variant';
import { GRUPPEN } from '../variants/locked/units';

export function UnitsScreen() {
  const app = useApp();
  const data = useLiveQuery(async () => ({
    units: await db.units.orderBy('reihenfolge').toArray(),
    exercises: await db.exercises.toArray()
  }), []);
  if (!data) return <div className="screen" />;
  const { units, exercises } = data;

  const copy = async (u: Unit) => {
    const max = Math.max(0, ...units.map((x) => x.reihenfolge));
    const id = newId();
    const { abschluss, hinweis, keinZirkel, fingerEinheit, dauerMin } = u;
    await db.units.put({
      id, name: `Kopie von ${u.name}`, vordefiniert: false, gruppe: V.id === 'locked' ? 'eigene' : undefined, items: structuredClone(u.items), reihenfolge: max + 1, inRotation: false,
      abschluss, hinweis, keinZirkel, fingerEinheit, dauerMin
    });
    app.push({ name: 'unitEdit', unitId: id });
  };

  const createEmpty = async () => {
    const max = Math.max(0, ...units.map((x) => x.reihenfolge));
    const id = newId();
    await db.units.put({ id, name: 'Mein Training', vordefiniert: false, items: [], reihenfolge: max + 1, inRotation: false });
    app.push({ name: 'unitEdit', unitId: id });
  };

  if (V.id === 'locked') return <Katalog units={units} exercises={exercises} copy={copy} createEmpty={createEmpty} />;

  return (
    <div className="screen">
      <h1>Trainings</h1>
      <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Trainings in der Rotation werden dir abwechselnd als „Nächstes Training“ vorgeschlagen. Starten kannst du jedes.</p>
      {units.map((u) => {
        const names = u.items.map((i) => exercises.find((e) => e.id === i.exerciseId)?.name).filter(Boolean);
        const punkte = berechnePunkte(u.items.map((i) => ({ exerciseId: i.exerciseId, schmerzVeraenderung: 'gleich' as const, saetze: Array.from({ length: i.saetze }, () => ({})) })), exercises);
        return (
          <section key={u.id} className="card stack" style={{ gap: 12 }}>
            <div className="spread" style={{ alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ fontSize: 19 }}>{u.name}</h3>
                <p className="small muted" style={{ marginTop: 4, lineHeight: 1.4 }}>
                  {names.length} {names.length === 1 ? 'Übung' : 'Übungen'}: {names.join(', ') || '–'}
                </p>
                <div style={{ marginTop: 6 }}><PunkteChips punkte={punkte} /></div>
              </div>
              <span className={u.vordefiniert ? 'tag grey' : 'tag'}>{u.vordefiniert ? 'Vorlage' : 'Eigene'}</span>
            </div>
            <Switch checked={u.inRotation} onChange={(v) => db.units.update(u.id, { inRotation: v })} label="In der Rotation" />
            <button className="btn" disabled={u.items.length === 0} onClick={() => app.push({ name: 'training', unitId: u.id })}>Starten</button>
            <div className={u.vordefiniert ? 'stack' : 'grid2'}>
              {!u.vordefiniert && (
                <button className="btn small secondary" style={{ width: '100%' }} onClick={() => app.push({ name: 'unitEdit', unitId: u.id })}><Icon name="edit" size={18} /> Bearbeiten</button>
              )}
              <button className="btn small secondary" style={{ width: '100%' }} onClick={() => copy(u)}><Icon name="copy" size={18} /> {u.vordefiniert ? 'Als Vorlage kopieren' : 'Kopieren'}</button>
            </div>
          </section>
        );
      })}
      <button className="btn secondary" onClick={createEmpty}><Icon name="plus" size={20} /> Eigenes Training erstellen</button>
    </div>
  );
}

const GRUPPEN_NAME: Record<string, string> = Object.fromEntries(GRUPPEN.map((g) => [g.id, g.name]));

/** LOCKED: Trainings-Katalog mit Gruppen-Filter und Favoriten-Stern. */
function Katalog({ units, exercises, copy, createEmpty }: { units: Unit[]; exercises: Exercise[]; copy: (u: Unit) => void; createEmpty: () => void }) {
  const app = useApp();
  const favs = units.filter((u) => u.inRotation).length;
  const [filter, setFilter] = useState<string>(() => (favs > 0 ? 'fav' : 'alle'));
  const [offen, setOffen] = useState<string | null>(null);
  const gruppen = [...GRUPPEN, { id: 'eigene', name: 'Eigene' }];
  const sichtbar = units.filter((u) => filter === 'alle' || (filter === 'fav' ? u.inRotation : (u.gruppe ?? 'eigene') === filter));
  return (
    <div className="screen">
      <h1>Trainings</h1>
      <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Markier deine Trainings mit dem Stern. Favoriten schlägt dir die App abwechselnd als „Nächstes Training“ vor.</p>
      <div className="row chip-scroll" style={{ gap: 6 }}>
        <button className="chip" style={{ minHeight: 38, fontSize: 13, whiteSpace: 'nowrap' }} aria-pressed={filter === 'fav'} onClick={() => setFilter('fav')}>★ Favoriten ({favs})</button>
        <button className="chip" style={{ minHeight: 38, fontSize: 13 }} aria-pressed={filter === 'alle'} onClick={() => setFilter('alle')}>Alle</button>
        {gruppen.filter((g) => units.some((u) => (u.gruppe ?? 'eigene') === g.id)).map((g) => (
          <button key={g.id} className="chip" style={{ minHeight: 38, fontSize: 13, whiteSpace: 'nowrap' }} aria-pressed={filter === g.id} onClick={() => setFilter(g.id)}>{g.name}</button>
        ))}
      </div>
      {sichtbar.length === 0 && filter === 'fav' && (
        <p className="notice peach">Noch keine Favoriten. Tipp bei „Alle“ auf den Stern neben einem Training.</p>
      )}
      {sichtbar.map((u) => {
        const names = u.items.map((i) => exercises.find((e) => e.id === i.exerciseId)?.name).filter(Boolean);
        const punkte = berechnePunkte(u.items.map((i) => ({ exerciseId: i.exerciseId, schmerzVeraenderung: 'gleich' as const, saetze: Array.from({ length: i.saetze }, () => ({})) })), exercises);
        const auf = offen === u.id;
        return (
          <section key={u.id} className="card stack" style={{ gap: 10 }}>
            <div className="spread" style={{ alignItems: 'flex-start' }}>
              <button style={{ all: 'unset', cursor: 'pointer', minWidth: 0, flex: 1 }} aria-expanded={auf} aria-label={`Übungen von ${u.name}`}
                onClick={() => u.items.length && setOffen(auf ? null : u.id)}>
                <span className="eyebrow">{GRUPPEN_NAME[u.gruppe ?? ''] ?? 'Eigenes'}{u.dauerMin ? ` · ${u.dauerMin} min` : ''}</span>
                <h3 className="display" style={{ fontSize: 22, textTransform: 'uppercase', marginTop: 2 }}>{u.name}</h3>
                {!auf && <p className="small muted" style={{ marginTop: 4, lineHeight: 1.4 }}>{names.join(' · ') || 'Noch keine Übungen'}</p>}
                {u.items.length > 0 && <p className="small" style={{ marginTop: 4, color: 'var(--orange)', fontWeight: 600 }}>{auf ? 'Übungen zuklappen ▴' : `${u.items.length} ${u.items.length === 1 ? 'Übung' : 'Übungen'} ansehen ▾`}</p>}
              </button>
              <button className="icon-btn" aria-label={u.inRotation ? `${u.name} aus Favoriten entfernen` : `${u.name} als Favorit markieren`} aria-pressed={u.inRotation}
                style={{ background: 'transparent', color: u.inRotation ? 'var(--orange)' : 'var(--soft)' }}
                onClick={() => db.units.update(u.id, { inRotation: !u.inRotation })}>
                <Icon name="star" size={26} filled={u.inRotation} />
              </button>
            </div>
            {auf && <UebungenListe unit={u} exercises={exercises} />}
            <PunkteChips punkte={punkte} />
            <div className="row" style={{ gap: 8 }}>
              <button className="btn small" style={{ flex: 1 }} disabled={u.items.length === 0} onClick={() => app.push({ name: 'training', unitId: u.id })}>Starten</button>
              {!u.vordefiniert && <button className="icon-btn" aria-label="Bearbeiten" onClick={() => app.push({ name: 'unitEdit', unitId: u.id })}><Icon name="edit" size={18} /></button>}
              <button className="icon-btn" aria-label={u.vordefiniert ? 'Als Vorlage kopieren' : 'Kopieren'} onClick={() => copy(u)}><Icon name="copy" size={18} /></button>
            </div>
          </section>
        );
      })}
      <button className="btn secondary" onClick={createEmpty}><Icon name="plus" size={20} /> Eigenes Training erstellen</button>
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
  if (!unit) return <div className="screen"><ScreenHeader onBack={app.pop} /><p>Dieses Training gibt es nicht mehr.</p></div>;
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
    if (ex.messart === 'gewicht_zeit') { item.zielSekunden = 10; item.zielGewicht = 0; }
    setItems([...unit.items, item]);
    setAdding(false);
  };


  return (
    <div className="screen">
      <ScreenHeader title="Training bearbeiten" onBack={app.pop} />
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
                  <p className="row small muted" style={{ marginTop: 2, gap: 8, flexWrap: 'wrap' }}>{ex ? V.kategorieName(ex.kategorie) : ''} · {zielText(item, ex)} {ex && <IntensitaetBalken wert={ex.intensitaet} />}</p>
                </div>
                <div className="row" style={{ gap: 4 }}>
                  <button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label="Nach oben" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={18} /></button>
                  <button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label="Nach unten" disabled={i === unit.items.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={18} /></button>
                  <button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label="Entfernen" onClick={() => setItems(unit.items.filter((_, k) => k !== i))}><Icon name="trash" size={18} /></button>
                </div>
              </div>
              {ex?.messart !== 'routen' && <div className="spread"><span className="label">Sätze</span><Stepper label="Sätze" value={item.saetze} min={1} max={10} onChange={(v) => updateItem(i, { saetze: v })} /></div>}
              {(ex?.messart === 'zeit' || ex?.messart === 'gewicht_zeit') && (
                <div className="spread"><span className="label">Sekunden</span><Stepper label="Sekunden" value={item.zielSekunden ?? 20} min={5} max={600} step={5} onChange={(v) => updateItem(i, { zielSekunden: v })} /></div>
              )}
              {(ex?.messart === 'wdh' || ex?.messart === 'gewicht_wdh') && (
                <div className="spread"><span className="label">Wiederholungen</span><Stepper label="Wiederholungen" value={item.zielWdh ?? 10} min={1} max={100} onChange={(v) => updateItem(i, { zielWdh: v })} /></div>
              )}
              {(ex?.messart === 'gewicht_wdh' || ex?.messart === 'gewicht_zeit') && (
                <div className="spread"><span className="label">{ex.messart === 'gewicht_zeit' ? 'Zusatzgewicht (kg)' : 'Gewicht (kg)'}</span><Stepper label="Gewicht" value={item.zielGewicht ?? 5} min={ex.messart === 'gewicht_zeit' ? -100 : 0} max={200} step={0.5} onChange={(v) => updateItem(i, { zielGewicht: v })} /></div>
              )}
            </section>
          );
        })}
      </div>

      {adding ? (
        <section className="card stack">
          <div className="spread"><h3>Übung hinzufügen</h3><button className="icon-btn" style={{ background: 'var(--cream)' }} aria-label="Schließen" onClick={() => setAdding(false)}><Icon name="close" size={18} /></button></div>
          <ExerciseList exercises={exercises.filter((e) => !e.geloescht)} onPick={add} icon="plus" />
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
            <button className="btn small dark" style={{ width: '100%' }} onClick={async () => { await loescheTraining(unit.id); app.pop(); }}>Löschen</button>
          </div>
        </div>
      ) : (
        <button className="btn ghost" onClick={() => setConfirmDelete(true)}>Training löschen</button>
      )}
    </div>
  );
}

function NameInput({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <input id="unit-name" className="input" value={value} onChange={(e) => setValue(e.target.value)}
      onBlur={() => onSave(value.trim() || 'Mein Training')} />
  );
}
