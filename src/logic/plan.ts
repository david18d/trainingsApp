import type { Exercise, Session, SessionEintrag, Unit, UnitItem } from '../types';
import { dayKey, weekStart } from './dates';
import { sessionDay } from './rules';

export interface FingerWarnung {
  stundenSeitLetzter: number | null;
  dieseWoche: number;
  text: string | null;
}

/** 48 h Abstand und max. 2× pro Woche für Finger-Einheiten – nur Warnung, keine Sperre. */
export function fingerWarnung(units: Unit[], sessions: Session[], now: Date = new Date()): FingerWarnung {
  const fingerIds = new Set(units.filter((u) => u.fingerEinheit).map((u) => u.id));
  const finger = sessions.filter((s) => s.finger ?? fingerIds.has(s.unitId)).sort((a, b) => b.datum.localeCompare(a.datum));
  const stunden = finger[0] ? (now.getTime() - new Date(finger[0].datum).getTime()) / 3600000 : null;
  const woche = finger.filter((s) => weekStart(sessionDay(s)) === weekStart(dayKey(now))).length;
  let text: string | null = null;
  if (stunden !== null && stunden < 48) {
    const h = Math.max(1, Math.round(stunden));
    text = `Deine letzte Finger-Einheit war vor ${h} h. Gönn den Fingern lieber mindestens 48 h Pause.`;
  } else if (woche >= 2) {
    text = 'Du hattest diese Woche schon 2 Finger-Einheiten. Mehr ist für die Sehnen nicht empfohlen.';
  }
  return { stundenSeitLetzter: stunden, dieseWoche: woche, text };
}

/** Boulder und Routen kann man nur beim Klettern eintragen, bei Übungen wie Yoga zählt allein die Zeit. */
export const nurZeit = (ex: Exercise | undefined) => ex?.messart === 'routen' && !!ex.kategorie && !ex.kategorie.split('+').includes('wand');

/** Zieltext für eine Variante, z. B. „4 × 5 Wdh · 10 s halten“ oder „4 × 8 Wdh je Seite“. */
export function zielText(v: UnitItem, ex: Exercise | undefined): string {
  const seite = v.jeSeite ? ' je Seite' : '';
  if (ex?.messart === 'routen') return [v.zielMinuten ? `${v.zielMinuten} min` : '', v.zielHinweis ?? (v.zielMinuten ? '' : nurZeit(ex) ? 'nach Zeit' : 'Routen')].filter(Boolean).join(' · ');
  const h = v.zielHinweis;
  const wdh = h ? (h.includes(' ') ? h : `${h} Wdh`) : `${v.zielWdh ?? 10} Wdh`;
  let inner: string;
  if (v.halteSekunden) inner = `${wdh}${seite} · ${v.halteSekunden} s halten`;
  else if (ex?.messart === 'zeit') inner = `${sek(v.zielSekunden ?? 20)}${seite}`;
  else if (ex?.messart === 'gewicht_zeit') inner = `${v.zielSekunden ?? 10} s${seite}${v.zielGewicht ? ` · ${v.zielGewicht > 0 ? '+' : '−'}${String(Math.abs(v.zielGewicht)).replace('.', ',')} kg` : ''}`;
  else inner = `${wdh}${seite}${v.zielGewicht ? ` · ${String(v.zielGewicht).replace('.', ',')} kg` : ''}`;
  return `${v.saetze} × ${inner}`;
}

/** 45 → „45 s“, 1200 → „20 min“ */
function sek(s: number): string {
  return s >= 120 && s % 60 === 0 ? `${s / 60} min` : `${s} s`;
}

/** Vorgaben für eine Übung, die jemand dazunimmt: wie in den Katalog-Trainings (samt Pausen), Satzzahl wie zuletzt. */
export function neuesItem(ex: Exercise, units: Unit[], last?: SessionEintrag): UnitItem {
  const vorlage = units.filter((u) => u.vordefiniert).flatMap((u) => u.items).find((i) => i.exerciseId === ex.id);
  if (ex.messart === 'routen') return { ...vorlage, exerciseId: ex.id, saetze: 0 };
  const saetze = last?.saetze.length || vorlage?.saetze || 3;
  if (vorlage) {
    // Zielanzeige an das anpassen, was zuletzt wirklich gemacht wurde
    const s = last?.saetze[0];
    return { ...vorlage, saetze, ...(s?.gewicht !== undefined ? { zielGewicht: s.gewicht } : {}), ...(s?.wdh !== undefined && !vorlage.zielHinweis ? { zielWdh: s.wdh } : {}), ...(s?.sekunden !== undefined ? { zielSekunden: s.sekunden } : {}) };
  }
  const item: UnitItem = { exerciseId: ex.id, saetze, satzPauseSekunden: (ex.intensitaet ?? 3) >= 4 ? 150 : 90 };
  if (ex.messart === 'zeit') item.zielSekunden = 20;
  if (ex.messart === 'gewicht_zeit') { item.zielSekunden = 10; item.zielGewicht = 0; }
  if (ex.messart === 'wdh' || ex.messart === 'gewicht_wdh') item.zielWdh = 10;
  if (ex.messart === 'gewicht_wdh') item.zielGewicht = 5;
  return item;
}

/** Übungen, die in letzter Zeit oft dran waren: jedes Training zählt, neuere mehr. */
export function haeufigeUebungen(exercises: Exercise[], sessions: Session[], jetzt: number, anzahl = 8): Exercise[] {
  const punkte = new Map<string, number>();
  for (const s of sessions) {
    const wochen = Math.max(0, (jetzt - new Date(s.datum).getTime()) / (7 * 86400000));
    for (const id of new Set(s.eintraege.map((e) => e.exerciseId))) punkte.set(id, (punkte.get(id) ?? 0) + 1 / (1 + wochen / 2));
  }
  return exercises.filter((e) => punkte.has(e.id) && !e.pausiert && !e.geloescht)
    .sort((a, b) => punkte.get(b.id)! - punkte.get(a.id)! || a.name.localeCompare(b.name, 'de')).slice(0, anzahl);
}

/** Harte Finger-Übung? */
export const istFingerHart = (ex: Exercise | undefined) => !!ex && ex.kategorie.split('+').includes('finger') && (ex.intensitaet ?? 3) >= 4;
