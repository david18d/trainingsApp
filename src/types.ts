export type Kategorie = 'ruecken_rumpf' | 'kletterkraft' | 'ausgleich';
export type Messart = 'wdh' | 'zeit' | 'gewicht_wdh';
export type SchmerzVeraenderung = 'besser' | 'gleich' | 'schlimmer';
export type Ort = 'unterer_ruecken' | 'gesaess' | 'bein_links' | 'bein_rechts';
export type WochenStatusArt = 'erreicht' | 'schmerzwoche' | 'joker' | 'verpasst';

export type ParamTyp = 'zahl' | 'text';

/** Ein Wert, der bei einer Übung erfasst wird (z. B. Leistentiefe in mm). */
export interface ParamDef {
  id: string;
  name: string;
  einheit: string;
  typ: ParamTyp;
  /** true: pro Satz eintragen, false: einmal pro Übung */
  proSatz: boolean;
  schritt?: number;
}

export type ParamWert = number | string;

export interface Exercise {
  id: string;
  name: string;
  kategorie: Kategorie;
  messart: Messart;
  beschreibung: string;
  vordefiniert: boolean;
  pausiert: boolean;
  pausiertGrund?: string;
  /** Erfasste Parameter; fehlt er, gelten die Standardwerte der Messart */
  parameter?: ParamDef[];
}

export interface UnitItem {
  exerciseId: string;
  saetze: number;
  zielWdh?: number;
  zielSekunden?: number;
  zielGewicht?: number;
}

export interface Unit {
  id: string;
  name: string;
  vordefiniert: boolean;
  items: UnitItem[];
  reihenfolge: number;
  /** Teil der festen Rotation für „Nächste Einheit“ */
  inRotation: boolean;
}

export interface SatzWert {
  wdh?: number;
  sekunden?: number;
  gewicht?: number;
  /** Weitere Parameter pro Satz */
  werte?: Record<string, ParamWert>;
}

export interface SessionEintrag {
  exerciseId: string;
  saetze: SatzWert[];
  schmerzVeraenderung: SchmerzVeraenderung;
  schmerzWert?: number;
  /** Parameter, die einmal pro Übung gelten (z. B. Leistentiefe) */
  werte?: Record<string, ParamWert>;
}

export interface Session {
  id: string;
  /** ISO-Zeitpunkt des Abschlusses */
  datum: string;
  unitId: string;
  eintraege: SessionEintrag[];
  /** Sekunden */
  dauer: number;
}

export interface PainLog {
  /** YYYY-MM-DD (lokal) */
  datum: string;
  stufe: number;
  orte: Ort[];
  ausstrahlung: boolean;
  taubheitKribbeln: boolean;
  notiz: string;
  /** Vorgeschlagenen Ruhetag angenommen */
  ruhetag?: boolean;
}

export interface Achievement {
  id: string;
  titel: string;
  beschreibung: string;
  icon: string;
  freigeschaltetAm: string;
}

export interface Settings {
  id: 'main';
  wochenziel: number;
  schwelleUebungPausieren: number;
  anzahlSchlimmerBisPause: number;
  schwelleRuhetag: number;
  letztesBackup?: string;
  backupErinnerungTage: number;
  jokerProMonat: number;
  /** Tag der ersten Nutzung, YYYY-MM-DD */
  startDatum: string;
}

export interface WeekStatus {
  /** Montag, YYYY-MM-DD */
  wocheStart: string;
  status: WochenStatusArt;
  anzahlSessions: number;
}

export interface Stats {
  id: 'main';
  aktuelleSerie: number;
  besteSerie: number;
  einheitenGesamt: number;
}

export const KATEGORIE_NAME: Record<Kategorie, string> = {
  ruecken_rumpf: 'Rücken & Rumpf',
  kletterkraft: 'Kletterkraft',
  ausgleich: 'Ausgleich'
};

export const ORT_NAME: Record<Ort, string> = {
  unterer_ruecken: 'Unterer Rücken',
  gesaess: 'Gesäß',
  bein_links: 'Bein links',
  bein_rechts: 'Bein rechts'
};

export const MESSART_NAME: Record<Messart, string> = {
  wdh: 'Wiederholungen',
  zeit: 'Haltezeit',
  gewicht_wdh: 'Gewicht + Wiederholungen'
};
