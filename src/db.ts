import Dexie, { type EntityTable } from 'dexie';
import type { Achievement, Exercise, PainLog, Session, Settings, Stats, Unit, WeekStatus } from './types';
import { SEED_EXERCISES, SEED_UNITS } from './seed';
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

  constructor() {
    super('backup-training');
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
  jokerProMonat: 1
};

export const ALL_TABLES = ['exercises', 'units', 'sessions', 'painLogs', 'achievements', 'settings', 'weekStatus', 'stats'] as const;

export function newId(): string {
  return crypto.randomUUID();
}

/** Legt beim ersten Start Einstellungen und Vorlagen an; ergänzt neue Vorlagen bei Updates. */
export async function ensureSeed(): Promise<void> {
  await db.transaction('rw', [db.settings, db.exercises, db.units, db.stats], async () => {
    if (!(await db.settings.get('main'))) {
      await db.settings.put({ ...DEFAULT_SETTINGS, startDatum: dayKey() });
    }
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
          name: e.name,
          beschreibung: e.beschreibung,
          kategorie: e.kategorie,
          messart: e.messart,
          parameter: existing.parameter ?? e.parameter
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
  });
}

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('main');
  return s ?? { ...DEFAULT_SETTINGS, startDatum: dayKey() };
}
