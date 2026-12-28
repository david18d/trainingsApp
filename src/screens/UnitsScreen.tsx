import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useApp } from '../app-context';
import { db, newId, loescheTraining } from '../db';
import { neuesItem, zielText } from '../logic/plan';
import { planPunkte } from '../logic/points';
import { UebungWahl } from '../components/UebungWahl';
import { PunkteChips } from '../components/Punkte';
import { UebungenListe } from '../components/UebungenListe';
import { IntensitaetBalken } from '../components/Intensitaet';
import { Icon } from '../components/Icon';
import { ScreenHeader, Stepper } from '../components/ui';
import type { Exercise, Unit, UnitItem } from '../types';
import { V } from '../variant';
import { GRUPPEN, gruppenText, gruppenVon, gruppeUmschalten } from '../variants/locked/units';

export function UnitsScreen() {
  const app = useApp();
  const data = useLiveQuery(async () => ({
    units: await db.units.orderBy('reihenfolge').toArray(),
    exercises: await db.exercises.toArray(),
    karten: (await db.settings.get('main'))?.trainingsAnsicht === 'karten'
  }), []);
  if (!data) return <div className="screen" />;
  const { units, exercises, karten } = data;

  const copy = async (u: Unit) => {
    const max = Math.max(0, ...units.map((x) => x.reihenfolge));
    const id = newId();
    const { abschluss, hinweis, keinZirkel, fingerEinheit, dauerMin } = u;
    await db.units.put({
      id, name: `Kopie von ${u.name}`, vordefiniert: false, gruppe: 'eigene', items: structuredClone(u.items), reihenfolge: max + 1, inRotation: false,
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

  return <Katalog karten={karten} units={units} exercises={exercises} copy={copy} createEmpty={createEmpty} />;
}

/** Trainings-Katalog als kompakte Liste oder als Karten; Antippen zeigt die Übungen. */
function Katalog({ karten, units, exercises, copy, createEmpty }: { karten: boolean; units: Unit[]; exercises: Exercise[]; copy: (u: Unit) => void; createEmpty: () => void }) {
  const app = useApp();
  const favs = units.filter((u) => u.inRotation).length;
  const [filter, setFilter] = useState<string>(() => (favs > 0 ? 'fav' : 'alle'));
  const [offen, setOffen] = useState<string | null>(null);
  const gruppeVon = (u: Unit) => gruppenVon(u)[0] ?? 'eigene';
  // Ein Training steht in jeder seiner Kategorien, eigene immer auch unter „Eigene“; unter „Alle“ nur einmal, bei der ersten Kategorie
  const inGruppe = (u: Unit, id: string) => gruppeVon(u) === id || (filter !== 'alle' && (gruppenVon(u).includes(id) || (id === 'eigene' && !u.vordefiniert)));
  const gruppen = [{ id: 'eigene', name: 'Eigene' }, ...GRUPPEN].filter((g) => units.some((u) => gruppeVon(u) === g.id || gruppenVon(u).includes(g.id) || (g.id === 'eigene' && !u.vordefiniert)));
  const filterChips = [{ id: 'fav', name: 'Favoriten' }, { id: 'alle', name: 'Alle' }, ...gruppen];
  const abschnitte = filter === 'fav'
    ? [{ id: 'fav', name: '', liste: units.filter((u) => u.inRotation) }]
    : gruppen.filter((g) => filter === 'alle' || filter === g.id).map((g) => ({ ...g, name: filter === 'alle' ? g.name : '', liste: units.filter((u) => inGruppe(u, g.id)) }));

  const stern = (u: Unit) => (
    <button className="icon-btn blass" aria-label={u.inRotation ? `${u.name} aus Favoriten entfernen` : `${u.name} als Favorit markieren`} aria-pressed={u.inRotation}
      style={{ color: u.inRotation ? 'var(--orange)' : 'var(--soft)' }} onClick={() => db.units.update(u.id, { inRotation: !u.inRotation })}>
      <Icon name="star" size={22} filled={u.inRotation} />
    </button>
  );
  const meta = (u: Unit) => <>{!u.vordefiniert && gruppeVon(u) !== 'eigene' ? 'Eigenes · ' : ''}{gruppenVon(u).length > 1 ? `${gruppenText(u)} · ` : ''}{u.dauerMin ? `${u.dauerMin} min · ` : ''}{u.items.length} {u.items.length === 1 ? 'Übung' : 'Übungen'} <span className={offen === u.id ? 'pfeil auf' : 'pfeil'} style={{ display: 'inline-flex', verticalAlign: '-1px' }}><Icon name="chevron" size={11} /></span></>;
  const aendern = (u: Unit) => (u.vordefiniert
    ? <button className="btn small secondary" style={{ width: '100%' }} onClick={() => copy(u)}><Icon name="copy" size={18} /> Kopieren und anpassen</button>
    : (
      <div className="grid2">
        <button className="btn small secondary" style={{ width: '100%' }} onClick={() => app.push({ name: 'unitEdit', unitId: u.id })}><Icon name="edit" size={18} /> Bearbeiten</button>
        <button className="btn small secondary" style={{ width: '100%' }} onClick={() => copy(u)}><Icon name="copy" size={18} /> Kopieren</button>
      </div>
    ));

  const karte = (u: Unit) => {
    const auf = offen === u.id;
    const namen = u.items.map((i) => exercises.find((e) => e.id === i.exerciseId)?.name).filter(Boolean).join(' · ');
    return (
      <section key={u.id} className="card stack" style={{ gap: 12 }}>
        <div className="spread" style={{ alignItems: 'flex-start' }}>
          <button className="blank" style={{ flex: 1, minWidth: 0 }} aria-expanded={auf} aria-label={`Übungen von ${u.name}`} onClick={() => setOffen(auf ? null : u.id)}>
            <span className="small muted">{meta(u)}</span>
            <span className="display" style={{ display: 'block', fontWeight: 700, fontSize: 24, lineHeight: 1.1, textTransform: 'uppercase', marginTop: 2 }}>{u.name}</span>
            {!auf && <span className="small muted zweizeilig">{namen || 'Noch keine Übungen'}</span>}
          </button>
          {stern(u)}
        </div>
        <PunkteChips punkte={planPunkte(u.items, exercises)} />
        {auf && u.items.length > 0 && <UebungenListe unit={u} exercises={exercises} />}
        <button className="btn small" style={{ width: '100%' }} disabled={u.items.length === 0} onClick={() => app.push({ name: 'training', unitId: u.id })}>Starten</button>
        {auf && aendern(u)}
      </section>
    );
  };

  const zeile = (u: Unit) => {
    const auf = offen === u.id;
    return (
      <div key={u.id}>
        <div className="zeile">
          <button className="grow blank" aria-expanded={auf} aria-label={`Übungen von ${u.name}`} onClick={() => setOffen(auf ? null : u.id)}>
            <span className="titel">{u.name}</span>
            <span className="small muted">{meta(u)}</span>
          </button>
          {stern(u)}
          <button className="icon-btn los" aria-label={`${u.name} starten`} disabled={u.items.length === 0} onClick={() => app.push({ name: 'training', unitId: u.id })}>
            <Icon name="play" size={18} filled />
          </button>
        </div>
        {auf && (
          <div className="stack" style={{ gap: 12, paddingBottom: 14 }}>
            <PunkteChips punkte={planPunkte(u.items, exercises)} />
            {u.items.length > 0 ? <UebungenListe unit={u} exercises={exercises} /> : <p className="small muted">Noch keine Übungen.</p>}
            {aendern(u)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="screen">
      <div className="spread">
        <h1>Trainings</h1>
        <button className="btn small secondary" aria-label="Eigenes Training erstellen" onClick={createEmpty}><Icon name="plus" size={18} /> Neu</button>
      </div>
      <div className="row chip-scroll" style={{ gap: 6 }}>
        {filterChips.map((g) => <button key={g.id} className="chip klein" aria-pressed={filter === g.id} onClick={() => setFilter(g.id)}>{g.name}</button>)}
      </div>
      {filter === 'fav' && favs === 0 && <p className="muted" style={{ fontSize: 15, lineHeight: 1.45 }}>Noch keine Favoriten. Tipp unter „Alle“ auf den Stern – die App schlägt dir deine Favoriten dann abwechselnd vor.</p>}
      {abschnitte.filter((g) => g.liste.length > 0).map((g) => (
        <section key={g.id} className="stack" style={{ gap: 8 }}>
          {g.name && <span className="eyebrow">{g.name}</span>}
          {karten ? g.liste.map(karte) : <div className="card liste">{g.liste.map(zeile)}</div>}
        </section>
      ))}
    </div>
  );
}

export function UnitEditScreen({ unitId }: { unitId: string }) {
  const app = useApp();
  const data = useLiveQuery(async () => ({ unit: await db.units.get(unitId), units: await db.units.toArray(), exercises: await db.exercises.toArray(), sessions: await db.sessions.orderBy('datum').toArray() }), [unitId]);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!data) return <div className="screen" />;
  const { unit, units, exercises, sessions } = data;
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
    const last = [...sessions].reverse().flatMap((x) => x.eintraege).find((e) => e.exerciseId === ex.id && e.saetze.length > 0);
    const item = neuesItem(ex, units, last);
    setItems([...unit.items, ex.messart === 'routen' ? { ...item, zielMinuten: item.zielMinuten ?? 30 } : item]);
    setAdding(false);
  };


  return (
    <div className="screen">
      <ScreenHeader title="Training bearbeiten" onBack={app.pop} />
      <div className="field">
        <label htmlFor="unit-name">Name</label>
        <NameInput initial={unit.name} onSave={(name) => save({ name })} />
      </div>
      <div className="field">
        <span className="label">Kategorien</span>
        <div className="grid3" style={{ gap: 6 }} role="group" aria-label="Kategorien">
          {GRUPPEN.map((g) => (
            <button key={g.id} className="chip" style={{ fontSize: 13, padding: '0 4px' }} aria-pressed={gruppenVon(unit).includes(g.id)}
              onClick={() => save(gruppeUmschalten(unit, g.id))}>{g.name}</button>
          ))}
        </div>
        <span className="small muted">Du kannst mehrere wählen. Dein Training steht dann in jeder davon. Nochmal antippen nimmt es wieder raus.</span>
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
              {ex?.messart === 'routen' && <div className="spread"><span className="label">Minuten</span><Stepper label="Minuten" value={item.zielMinuten ?? 30} min={5} max={300} step={5} onChange={(v) => updateItem(i, { zielMinuten: v })} /></div>}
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
        <section className="stack">
          <div className="spread"><h2>Übung hinzufügen</h2><button className="icon-btn" aria-label="Schließen" onClick={() => setAdding(false)}><Icon name="close" size={18} /></button></div>
          <UebungWahl exercises={exercises} sessions={sessions} ohne={unit.items.map((i) => i.exerciseId)} onPick={add} />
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
