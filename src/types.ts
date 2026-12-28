/**
 * Punkte-Kategorie einer Übung. Welche es gibt, legt die App-Variante fest
 * (BackUp: gesundheit, bouldern, beide; LOCKED: finger, zug, … oder zwei mit „+“ verbunden).
 */
export type Kategorie = string;
/** 1 = sehr sanft … 5 = sehr anstrengend */
export type Intensitaet = 1 | 2 | 3 | 4 | 5;
export type Messart = 'wdh' | 'zeit' | 'gewicht_wdh' | 'gewicht_zeit' | 'routen';
export type AbschlussId = 'C1' | 'C2';
export type SchmerzVeraenderung = 'besser' | 'gleich' | 'schlimmer';
export type Ort = 'unterer_ruecken' | 'gesaess' | 'bein_links' | 'bein_rechts';
export type WochenStatusArt = 'erreicht' | 'schmerzwoche' | 'joker' | 'verpasst';

export type ParamTyp = 'zahl' | 'text' | 'auswahl';

/** Ein Wert, der bei einer Übung erfasst wird (z. B. Leistentiefe in mm). */
export interface ParamDef {
  id: string;
  name: string;
  einheit: string;
  typ: ParamTyp;
  /** true: pro Satz eintragen, false: einmal pro Übung */
  proSatz: boolean;
  schritt?: number;
  /** Bei typ 'auswahl' */
  optionen?: string[];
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
  /** Kategorie einer Vorlage selbst geändert – nicht mehr aus den Vorlagen überschreiben */
  kategorieGeaendert?: boolean;
  /** Name oder Anleitung einer Vorlage selbst geändert */
  textGeaendert?: boolean;
  /** Parameter-Auswahl selbst geändert */
  parameterGeaendert?: boolean;
  /** Stern: steht unter Fortschritt bei den Favoriten */
  favorit?: boolean;
  /** Gelöscht, bleibt nur für den Verlauf erhalten */
  geloescht?: boolean;
  intensitaet?: Intensitaet;
  /** Intensität einer Vorlage selbst geändert */
  intensitaetGeaendert?: boolean;
  /** Punkte nach Zeit statt pro Satz: Punkte je Punkte-Art für eine Stunde */
  punkteProStunde?: Record<string, number>;
}

/** Eine Übung in einem Training, mit Vorgaben. */
export interface UnitItem {
  exerciseId: string;
  saetze: number;
  zielWdh?: number;
  zielSekunden?: number;
  zielGewicht?: number;
  /** Anzeige statt der genauen Zahl, z. B. „8–12“ oder „max.“ */
  zielHinweis?: string;
  /** Jede Wiederholung so lange halten (geführter Timer) */
  halteSekunden?: number;
  /** Pause zwischen den Wiederholungen beim geführten Timer */
  pauseSekunden?: number;
  /** Pause zwischen den Sätzen */
  satzPauseSekunden?: number;
  jeSeite?: boolean;
  /** Geplante Dauer bei Übungen, die nach Zeit zählen */
  zielMinuten?: number;
}

export interface Unit {
  id: string;
  name: string;
  vordefiniert: boolean;
  items: UnitItem[];
  reihenfolge: number;
  /** Teil der festen Rotation für „Nächste Einheit“ (LOCKED: Favorit) */
  inRotation: boolean;
  /** Gruppe im Trainings-Katalog (LOCKED), z. B. finger */
  gruppe?: string;
  /** Mehrere Gruppen; die erste ist gleich `gruppe`. Fehlt bei Trainings mit nur einer. */
  gruppen?: string[];
  abschluss?: AbschlussId;
  /** Hinweis beim Start der Einheit */
  hinweis?: string;
  keinZirkel?: boolean;
  /** Finger-Einheit: 48 h Abstand, max. 2× pro Woche */
  fingerEinheit?: boolean;
  dauerMin?: number;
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
  /** Dauer bei Übungen, die nach Zeit zählen */
  minuten?: number;
}

export interface Session {
  id: string;
  /** ISO-Zeitpunkt des Abschlusses */
  datum: string;
  unitId: string;
  /** Name des Trainings, falls es inzwischen gelöscht wurde oder ein freies war */
  unitName?: string;
  /** Enthielt harte Finger-Übungen (für den Hinweis auf 48 h Pause) */
  finger?: boolean;
  eintraege: SessionEintrag[];
  /** Sekunden */
  dauer: number;
  modus?: 'normal' | 'zirkel';
  /** Beim Speichern berechnete Punkte */
  punkte?: Punkte;
  abschlussErledigt?: boolean;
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

export type StartAnsicht = 'fokus' | 'kompakt' | 'ausfuehrlich';
export type TrainingsAnsicht = 'liste' | 'karten';

export interface Settings {
  id: 'main';
  wochenziel: number;
  schwelleUebungPausieren: number;
  anzahlSchlimmerBisPause: number;
  schwelleRuhetag: number;
  letztesBackup?: string;
  backupErinnerungTage: number;
  /** Mitteilungen (nur Android-App) und ihre Uhrzeit als volle Stunde */
  trainingErinnern?: boolean;
  sichernErinnern?: boolean;
  erinnerungStunde?: number;
  jokerProMonat: number;
  /** Tag der ersten Nutzung, YYYY-MM-DD */
  startDatum: string;
  /** Abschluss-Schritte „nur nach Anleitung durch Physio“ anzeigen */
  physioSchritteZeigen: boolean;
  /** Körpergewicht in kg (für Tests in % Körpergewicht) */
  koerpergewicht?: number;
  /** Ansicht: Aufbau der Startseite, der Trainingsliste und Platz des Start-Reiters */
  startAnsicht?: StartAnsicht;
  trainingsAnsicht?: TrainingsAnsicht;
  startMitte?: boolean;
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

/** Punkte je Punkte-Art, z. B. { gesundheit: 4, bouldern: 2 } */
export type Punkte = Record<string, number>;

/** Ein Testergebnis (LOCKED), z. B. Max Hang 20 mm mit +25 kg. */
export interface TestErgebnis {
  id: string;
  testId: string;
  /** YYYY-MM-DD */
  datum: string;
  /** Rohwert in der Einheit des Tests */
  wert: number;
  /** Körpergewicht zum Zeitpunkt des Tests */
  koerpergewicht?: number;
  notiz?: string;
}

export const ORT_NAME: Record<Ort, string> = {
  unterer_ruecken: 'Unterer Rücken',
  gesaess: 'Gesäß',
  bein_links: 'Bein links',
  bein_rechts: 'Bein rechts'
};

export const MESSART_NAME: Record<Messart, string> = {
  wdh: 'Wiederholungen',
  zeit: 'Haltezeit',
  gewicht_wdh: 'Gewicht + Wiederholungen',
  gewicht_zeit: 'Gewicht + Haltezeit',
  routen: 'Dauer in Minuten'
};

export const INTENSITAET_NAME: Record<Intensitaet, string> = {
  1: 'sehr sanft',
  2: 'leicht',
  3: 'mittel',
  4: 'anstrengend',
  5: 'sehr anstrengend'
};
