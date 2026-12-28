import Dexie, { type EntityTable } from 'dexie';
import type { Achievement, Exercise, Intensitaet, ParamDef, PainLog, Session, Settings, Stats, TestErgebnis, Unit, WeekStatus } from './types';
import { V } from './variant';
import { dayKey } from './logic/dates';

export class AppDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  units!: EntityTable<Unit, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  painLogs!: EntityTable<PainLog, 'datum'>;
  achievements!: EntityTable<Achievement, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  weekStatus!: EntityTable<WeekStatus, 'wocheStart'>;
  stats!: EntityTable<Stats, 'id'>;
  tests!: EntityTable<TestErgebnis, 'id'>;

  constructor() {
    super(V.dbName);
    this.version(1).stores({
      exercises: 'id, kategorie',
      units: 'id, reihenfolge',
      sessions: 'id, datum, unitId',
      painLogs: 'datum',
      achievements: 'id',
      settings: 'id',
      weekStatus: 'wocheStart',
      stats: 'id'
    });
    // v2: Punkte-Kategorien statt Körperbereiche, Trainingsphasen entfernt
    this.version(2).stores({}).upgrade(async (tx) => {
      const map: Record<string, Exercise['kategorie']> = { ruecken_rumpf: 'gesundheit', kletterkraft: 'bouldern', ausgleich: 'gesundheit' };
      await tx.table('exercises').toCollection().modify((e: Exercise) => {
        if (map[e.kategorie]) e.kategorie = map[e.kategorie];
      });
      await tx.table('settings').toCollection().modify((s: Record<string, unknown>) => {
        delete s.aktuellePhase;
      });
    });
    // v3: Tests (LOCKED)
    this.version(3).stores({ tests: 'id, testId, datum' });
  }
}

export const db = new AppDB();

export const DEFAULT_SETTINGS: Omit<Settings, 'startDatum'> = {
  id: 'main',
  wochenziel: 3,
  schwelleUebungPausieren: 5,
  anzahlSchlimmerBisPause: 2,
  schwelleRuhetag: 6,
  backupErinnerungTage: 28,
  jokerProMonat: 1,
  physioSchritteZeigen: false
};

/** Ergänzt Felder, die neuere Versionen eingeführt haben. */
export function withDefaults(s: Settings | undefined): Settings {
  return { ...DEFAULT_SETTINGS, startDatum: dayKey(), ...(s ?? {}) } as Settings;
}

export const ALL_TABLES = ['exercises', 'units', 'sessions', 'painLogs', 'achievements', 'settings', 'weekStatus', 'stats', 'tests'] as const;

export function newId(): string {
  return crypto.randomUUID();
}

/** Legt beim ersten Start Einstellungen und Vorlagen an; ergänzt neue Vorlagen bei Updates. */
/** Parameter, die nachträglich zu Vorlagen dazukamen, auch bei schon angelegten Übungen ergänzen. */
const NEUE_PARAMS = ['hantel'];
function mitNeuenParams(aktuell: ParamDef[] | undefined, seed: ParamDef[] | undefined): ParamDef[] | undefined {
  const neu = (seed ?? []).filter((p) => NEUE_PARAMS.includes(p.id) && !(aktuell ?? []).some((a) => a.id === p.id));
  return neu.length ? [...(aktuell ?? []), ...neu] : aktuell;
}

export async function ensureSeed(): Promise<void> {
  const SEED_EXERCISES = V.exercises;
  const SEED_UNITS = V.units;
  await db.transaction('rw', [db.settings, db.exercises, db.units, db.stats, db.sessions], async () => {
    await db.settings.put(withDefaults(await db.settings.get('main')));
    if (!(await db.stats.get('main'))) {
      await db.stats.put({ id: 'main', aktuelleSerie: 0, besteSerie: 0, einheitenGesamt: 0 });
    }
    for (const e of SEED_EXERCISES) {
      const existing = await db.exercises.get(e.id);
      if (!existing) {
        await db.exercises.put({ ...e, vordefiniert: true, pausiert: false });
      } else if (existing.vordefiniert) {
        // Texte aus seed.ts übernehmen; Pausen-Status und eigene Parameter-Auswahl behalten
        await db.exercises.update(e.id, {
          name: existing.textGeaendert ? existing.name : e.name,
          beschreibung: existing.textGeaendert ? existing.beschreibung : e.beschreibung,
          kategorie: existing.kategorieGeaendert ? existing.kategorie : e.kategorie,
          intensitaet: existing.intensitaetGeaendert ? existing.intensitaet : e.intensitaet,
          messart: e.messart,
          punkteProStunde: e.punkteProStunde,
          parameter: existing.parameterGeaendert ? existing.parameter : mitNeuenParams(existing.parameter ?? e.parameter, e.parameter)
        });
      }
    }
    for (const u of SEED_UNITS) {
      const existing = await db.units.get(u.id);
      if (!existing) {
        await db.units.put({ ...u, vordefiniert: true });
      } else {
        // Vordefinierte Einheiten sind nicht editierbar → immer aus seed.ts, Rotation-Einstellung behalten
        await db.units.put({ ...u, vordefiniert: true, inRotation: existing.inRotation, reihenfolge: existing.reihenfolge });
      }
    }
    // Vorlagen, die es in seed.ts nicht mehr gibt, entfernen (Verlauf bleibt erhalten)
    const seedIds = new Set(SEED_UNITS.map((u) => u.id));
    const stale = (await db.units.toArray()).filter((u) => u.vordefiniert && !seedIds.has(u.id));
    if (stale.length) await db.units.bulkDelete(stale.map((u) => u.id));

    // Vordefinierte Übungen, die es nicht mehr gibt: löschen, wenn nirgends benutzt, sonst als eigene behalten
    const seedEx = new Set(SEED_EXERCISES.map((e) => e.id));
    const staleEx = (await db.exercises.toArray()).filter((e) => e.vordefiniert && !seedEx.has(e.id));
    if (staleEx.length) {
      const [sessions, units] = await Promise.all([db.sessions.toArray(), db.units.toArray()]);
      for (const e of staleEx) {
        const used = sessions.some((s) => s.eintraege.some((x) => x.exerciseId === e.id)) || units.some((u) => u.items.some((i) => i.exerciseId === e.id));
        if (used) await db.exercises.update(e.id, { vordefiniert: false });
        else await db.exercises.delete(e.id);
      }
    }
  });
}

export async function getSettings(): Promise<Settings> {
  return withDefaults(await db.settings.get('main'));
}

/**
 * Intensität sofort speichern. Früher gelöschte Übungen mit demselben Namen ziehen mit,
 * weil alte Trainings noch auf sie verweisen.
 */
export async function setzeIntensitaet(id: string, intensitaet: Intensitaet): Promise<void> {
  await db.transaction('rw', db.exercises, async () => {
    const ex = await db.exercises.get(id);
    if (!ex) return;
    const name = ex.name.trim().toLowerCase();
    const alte = (await db.exercises.toArray()).filter((e) => e.geloescht && e.name.trim().toLowerCase() === name);
    for (const e of [ex, ...alte]) await db.exercises.update(e.id, { intensitaet, intensitaetGeaendert: true });
  });
}

/** Eigene Übung löschen. Kommt sie im Verlauf vor, bleibt sie dafür unsichtbar erhalten. */
export async function loescheUebung(id: string): Promise<void> {
  await db.transaction('rw', [db.exercises, db.units, db.sessions], async () => {
    for (const u of await db.units.toArray()) {
      if (!u.vordefiniert && u.items.some((i) => i.exerciseId === id)) await db.units.update(u.id, { items: u.items.filter((i) => i.exerciseId !== id) });
    }
    const benutzt = (await db.sessions.toArray()).some((s) => s.eintraege.some((e) => e.exerciseId === id));
    if (benutzt) await db.exercises.update(id, { geloescht: true, pausiert: false });
    else await db.exercises.delete(id);
  });
}

/** Eigenes Training löschen; der Verlauf behält seinen Namen. */
export async function loescheTraining(unitId: string): Promise<void> {
  await db.transaction('rw', [db.units, db.sessions], async () => {
    const unit = await db.units.get(unitId);
    if (unit) await db.sessions.where('unitId').equals(unitId).modify({ unitName: unit.name });
    await db.units.delete(unitId);
  });
}

/** Alles löschen: Daten dieser App und ihre Zwischenstände im Browser. */
export async function werkseinstellungen(): Promise<void> {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) await db.table(t).clear();
  });
  for (const store of [localStorage, sessionStorage]) {
    for (const k of Object.keys(store)) if (k.startsWith(`${V.speicher}-`)) store.removeItem(k);
  }
}
