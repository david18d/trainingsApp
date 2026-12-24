// Zeiträume im Punkte-Diagramm: ganze Kalender-Wochen, -Monate usw., ihre Balken und der Vergleich mit anderen Zeiträumen.
import { addDays, dayKey, daysBetween, formatShort, parseDay, weekStart } from './dates';

export type Stufe = 'woche' | 'monat' | 'quartal' | 'jahr' | 'alles';
export type Einheit = 'Tag' | 'Woche' | 'Monat' | 'Jahr';
/** Alle Tage von `von` bis `bis` (einschließlich) */
export type Zeitraum = { von: string; bis: string };
/** Ein Balken; leeres `label` = ohne Beschriftung */
export type Balken = Zeitraum & { label: string };

const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONAT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MONAT_LANG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MONATE: Record<string, number> = { monat: 1, quartal: 3, jahr: 12 };

/** Fortlaufende Nummer des Monats, z. B. zum Rechnen über Jahresgrenzen */
const monatNr = (tag: string) => Number(tag.slice(0, 4)) * 12 + Number(tag.slice(5, 7)) - 1;
const monatsErster = (nr: number) => `${Math.floor(nr / 12)}-${String((nr % 12) + 1).padStart(2, '0')}-01`;
const monate = (nr: number, anzahl: number): Zeitraum => ({ von: monatsErster(nr), bis: addDays(monatsErster(nr + anzahl), -1) });

/** Stufen für −/+, kürzeste zuerst. „Alles“ gibt es erst, wenn das erste Training über ein Jahr her ist. */
export function stufen(erster: string, today: string): Stufe[] {
  return ['woche', 'monat', 'quartal', 'jahr', ...(daysBetween(erster, today) > 365 ? ['alles' as const] : [])];
}

/** Wie viele Zeiträume liegt der Tag zurück? 0 = im laufenden. */
export function zurueckBis(stufe: Stufe, tag: string, today: string): number {
  if (stufe === 'alles') return 0;
  if (stufe === 'woche') return daysBetween(weekStart(tag), weekStart(today)) / 7;
  const n = MONATE[stufe];
  return Math.floor(monatNr(today) / n) - Math.floor(monatNr(tag) / n);
}

export function zeitraum(stufe: Stufe, zurueck: number, erster: string, today: string): Zeitraum {
  if (stufe === 'alles') return { von: monatsErster(monatNr(erster)), bis: monate(monatNr(today), 1).bis };
  if (stufe === 'woche') {
    const von = addDays(weekStart(today), -7 * zurueck);
    return { von, bis: addDays(von, 6) };
  }
  const n = MONATE[stufe];
  return monate((Math.floor(monatNr(today) / n) - zurueck) * n, n);
}

export function zeitraumName(stufe: Stufe, z: Zeitraum): string {
  const jahr = z.von.slice(0, 4);
  const m = (tag: string) => monatNr(tag) % 12;
  if (stufe === 'woche') return `${formatShort(z.von)} – ${formatShort(z.bis)}`;
  if (stufe === 'monat') return `${MONAT_LANG[m(z.von)]} ${jahr}`;
  if (stufe === 'quartal') return `${MONAT[m(z.von)]} – ${MONAT[m(z.bis)]} ${jahr}`;
  if (stufe === 'jahr') return jahr;
  return `Seit ${MONAT_LANG[m(z.von)]} ${jahr}`;
}

/** Woche und Monat: ein Balken pro Tag, 3 Monate: pro Woche, Jahr: pro Monat, alles: pro Monat oder ab 2 Jahren pro Jahr. */
export function einheitVon(stufe: Stufe, z: Zeitraum): Einheit {
  if (stufe === 'woche' || stufe === 'monat') return 'Tag';
  if (stufe === 'quartal') return 'Woche';
  return stufe === 'alles' && monatNr(z.bis) - monatNr(z.von) >= 24 ? 'Jahr' : 'Monat';
}

/** Balken im Zeitraum, älteste zuerst. Zusammen decken sie ihn genau ab, Wochen am Rand sind also gekürzt. */
export function balkenIm(stufe: Stufe, z: Zeitraum): Balken[] {
  const einheit = einheitVon(stufe, z);
  const liste: Balken[] = [];
  for (let von = z.von; von <= z.bis;) {
    const nr = monatNr(von);
    const ende = einheit === 'Tag' ? von : einheit === 'Woche' ? addDays(weekStart(von), 6)
      : einheit === 'Monat' ? monate(nr, 1).bis : `${von.slice(0, 4)}-12-31`;
    const bis = ende < z.bis ? ende : z.bis;
    const tag = Number(von.slice(8));
    const label = stufe === 'woche' ? WOCHENTAG[parseDay(von).getDay()]
      : stufe === 'monat' ? (tag % 7 === 1 ? `${tag}.` : '')
      : stufe === 'quartal' ? (liste.length === 0 || monatNr(liste[liste.length - 1].von) !== nr ? MONAT[nr % 12] : '')
      : einheit === 'Jahr' ? von.slice(0, 4) : MONAT[nr % 12];
    liste.push({ von, bis, label });
    von = addDays(bis, 1);
  }
  return liste;
}

/** Punkte je Tag (YYYY-MM-DD) */
export type TagesPunkte = Map<string, number>;

export function summeIm(punkte: TagesPunkte, z: Zeitraum): number {
  let s = 0;
  for (const [tag, p] of punkte) if (tag >= z.von && tag <= z.bis) s += p;
  return s;
}

/** Stand am Ende jedes Tages, aufsummiert ab dem ersten Tag; endet spätestens mit `today`. */
export function aufsummiert(punkte: TagesPunkte, z: Zeitraum, today: string = dayKey()): number[] {
  const bis = z.bis < today ? z.bis : today;
  const werte: number[] = [];
  let s = 0;
  for (let tag = z.von; tag <= bis; tag = addDays(tag, 1)) werte.push((s += punkte.get(tag) ?? 0));
  return werte;
}

/** Zeitraum davor und der beste andere mit Punkten (bei Gleichstand der neuere). */
export function vergleich(punkte: TagesPunkte, stufe: Stufe, zurueck: number, erster: string, today: string): { davor: Zeitraum | null; bester: Zeitraum | null } {
  if (stufe === 'alles') return { davor: null, bester: null };
  const max = zurueckBis(stufe, erster, today);
  let bester: Zeitraum | null = null;
  let meiste = 0;
  for (let k = 0; k <= max; k++) {
    if (k === zurueck) continue;
    const z = zeitraum(stufe, k, erster, today);
    const s = summeIm(punkte, z);
    if (s > meiste) { meiste = s; bester = z; }
  }
  return { davor: zurueck < max ? zeitraum(stufe, zurueck + 1, erster, today) : null, bester };
}
