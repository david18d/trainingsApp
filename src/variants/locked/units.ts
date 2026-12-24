// LOCKED – Trainings-Katalog. Mit ⭐ markierte Favoriten bilden die Rotation für „Nächstes Training“.
import type { Unit, UnitItem } from '../../types';

type U = Omit<Unit, 'vordefiniert' | 'reihenfolge' | 'inRotation'>;
const i = (exerciseId: string, saetze: number, rest: Partial<UnitItem> = {}): UnitItem => ({ exerciseId, saetze, ...rest });
const AUFW = i('finger_aufwaermen', 1, { zielWdh: 6, zielHinweis: '6 Hangs steigernd' });
const EINKL = i('einklettern', 0, { zielMinuten: 15, zielHinweis: '15–20 min, Grad steigern' });

// `gruppen`: jede Kategorie, die mindestens 15 % der Punkte des Trainings bringt (prüft locked.test.ts)
const KATALOG: U[] = [
  // Finger
  { id: 'l_max_hangs', gruppe: 'finger', name: 'Max Hangs', dauerMin: 30, fingerEinheit: true,
    hinweis: 'Zusatzgewicht so wählen, dass 10 s gerade sauber gehen (ca. 85 % deines Max). Volle 3 min Pause.',
    items: [AUFW, i('max_hang_20', 5, { zielSekunden: 10, zielGewicht: 10, satzPauseSekunden: 180 })] },
  { id: 'l_min_edge', gruppe: 'finger', name: 'Min Edge', dauerMin: 25, fingerEinheit: true,
    items: [AUFW, i('min_edge', 5, { zielSekunden: 10, satzPauseSekunden: 180 })] },
  { id: 'l_einarm', gruppe: 'finger', name: 'Einarmig hängen', dauerMin: 30, fingerEinheit: true,
    items: [AUFW, i('einarm_hang', 4, { zielSekunden: 7, zielGewicht: -10, jeSeite: true, satzPauseSekunden: 180 })] },
  { id: 'l_repeaters', gruppe: 'finger', name: 'Repeaters 7:3', dauerMin: 30, fingerEinheit: true,
    items: [AUFW, i('repeaters', 4, { zielWdh: 6, zielGewicht: 0, halteSekunden: 7, pauseSekunden: 3, satzPauseSekunden: 180 })] },
  { id: 'l_griffe', gruppe: 'finger', name: 'Griffvielfalt', dauerMin: 35, fingerEinheit: true,
    items: [AUFW, i('max_hang_offen', 3, { zielSekunden: 10, satzPauseSekunden: 120 }), i('pinch_block', 3, { zielSekunden: 10, zielGewicht: 15, jeSeite: true, satzPauseSekunden: 90 }),
      i('sloper_hang', 3, { zielSekunden: 10, satzPauseSekunden: 120 }), i('wrist_curl', 2, { zielWdh: 15, zielGewicht: 10 })] },
  { id: 'l_finger_pflege', gruppe: 'finger', gruppen: ['finger', 'mobility'], name: 'Finger-Pflege', dauerMin: 10, keinZirkel: true,
    hinweis: 'Leicht! Etwa 40 % Belastung, Füße am Boden. Auch an Ruhetagen okay.',
    items: [i('abrahangs', 1, { zielWdh: 20, halteSekunden: 10, pauseSekunden: 20 }), i('sehnengleiten', 1, { zielWdh: 10 })] },

  // Zug & Power
  { id: 'l_klimmzugkraft', gruppe: 'zug', name: 'Klimmzugkraft', dauerMin: 40,
    items: [i('scapula_pullups', 2, { zielWdh: 8 }), i('klimmzug_gewicht', 5, { zielWdh: 3, zielGewicht: 20, satzPauseSekunden: 180 }),
      i('lockoff_90', 3, { zielSekunden: 5, zielGewicht: 0, jeSeite: true, satzPauseSekunden: 120 })] },
  { id: 'l_einarm_prog', gruppe: 'zug', name: 'Einarm-Progression', dauerMin: 40,
    items: [i('scapula_pullups', 2, { zielWdh: 8 }), i('offset_pullup', 4, { zielWdh: 3, jeSeite: true, satzPauseSekunden: 150 }),
      i('archer_pullup', 3, { zielWdh: 4, jeSeite: true, satzPauseSekunden: 120 }), i('typewriter', 3, { zielWdh: 4, satzPauseSekunden: 120 }),
      i('lockoff_oben', 3, { zielSekunden: 5, zielGewicht: 0, jeSeite: true, satzPauseSekunden: 120 })] },
  { id: 'l_campus', gruppe: 'zug', gruppen: ['zug', 'finger'], name: 'Campus & Power', dauerMin: 40, fingerEinheit: true, keinZirkel: true,
    hinweis: 'Nur ausgeruht und gut aufgewärmt. Jede Wiederholung explosiv, sonst aufhören.',
    items: [AUFW, i('campus_ladder', 5, { zielWdh: 1, zielHinweis: '1 Leiter', satzPauseSekunden: 180 }),
      i('campus_max_reach', 4, { zielWdh: 1, jeSeite: true, satzPauseSekunden: 180 }), i('power_pulls', 4, { zielWdh: 3, satzPauseSekunden: 150 })] },

  // Wand
  { id: 'l_limit', gruppe: 'wand', name: 'Limit Bouldern', dauerMin: 90, keinZirkel: true,
    hinweis: '3–5 Züge am absoluten Limit. 3–5 min Pause zwischen Versuchen – Qualität vor Menge.',
    items: [EINKL, i('limit_boulder', 0, { zielMinuten: 75, zielHinweis: '4–6 Boulder, je bis zu 5 Versuche' })] },
  { id: 'l_triples', gruppe: 'wand', name: 'Boulder Triples', dauerMin: 50, keinZirkel: true,
    items: [EINKL, i('boulder_triples', 5, { zielWdh: 3, zielHinweis: '3 Durchstiege', satzPauseSekunden: 240 })] },
  { id: 'l_4x4', gruppe: 'wand', name: '4×4', dauerMin: 45, keinZirkel: true,
    items: [EINKL, i('vier_mal_vier', 4, { zielWdh: 4, zielHinweis: '4 Boulder', satzPauseSekunden: 240 })] },
  { id: 'l_board', gruppe: 'wand', gruppen: ['wand', 'finger', 'zug', 'core'], name: 'Board-Session', dauerMin: 75, keinZirkel: true,
    items: [EINKL, i('board_session', 0, { zielMinuten: 60, zielHinweis: 'Benchmarks + Projekte' })] },
  { id: 'l_projekt', gruppe: 'wand', name: 'Projekt-Session', dauerMin: 90, keinZirkel: true,
    items: [EINKL, i('projekt', 0, { zielMinuten: 75, zielHinweis: 'Züge lösen, dann verbinden' })] },
  { id: 'l_flash', gruppe: 'wand', name: 'Flash & Technik', dauerMin: 60, keinZirkel: true,
    items: [EINKL, i('technik_drills', 3, { zielSekunden: 300 }), i('flash_training', 0, { zielMinuten: 25, zielHinweis: '6–10 neue Boulder' }), i('abklettern', 3, { zielWdh: 3 })] },
  { id: 'l_kraftausdauer', gruppe: 'wand', name: 'Kraftausdauer Wand', dauerMin: 50, keinZirkel: true,
    items: [EINKL, i('on_off', 4, { zielWdh: 4, halteSekunden: 60, pauseSekunden: 60, satzPauseSekunden: 180 }), i('linked_boulders', 3, { zielWdh: 2, zielHinweis: '2–3 verbunden', satzPauseSekunden: 240 })] },
  { id: 'l_pyramide', gruppe: 'wand', name: 'Routen-Pyramide', dauerMin: 90, keinZirkel: true,
    items: [i('routen_pyramide', 0, { zielMinuten: 90, zielHinweis: 'aufsteigend bis Limit und zurück' })] },
  { id: 'l_arc', gruppe: 'wand', name: 'ARC-Ausdauer', dauerMin: 75, keinZirkel: true,
    items: [i('arc', 3, { zielSekunden: 1200, satzPauseSekunden: 300 })] },
  { id: 'l_power_wand', gruppe: 'wand', gruppen: ['wand', 'zug'], name: 'Power an der Wand', dauerMin: 60, keinZirkel: true,
    items: [EINKL, i('dyno', 5, { zielWdh: 3, satzPauseSekunden: 120 }), i('ohne_fuesse', 4, { zielWdh: 2, zielHinweis: '2 Boulder', satzPauseSekunden: 180 }),
      i('comp_style', 0, { zielMinuten: 25, zielHinweis: '4–6 Boulder' })] },

  // Core
  { id: 'l_front_lever', gruppe: 'core', gruppen: ['core', 'zug'], name: 'Front-Lever-Session', dauerMin: 30,
    items: [i('scapula_pullups', 2, { zielWdh: 8 }), i('fl_adv_tuck', 5, { zielSekunden: 8, satzPauseSekunden: 120 }),
      i('fl_rows', 4, { zielWdh: 5, satzPauseSekunden: 120 }), i('beinheben_haengend', 3, { zielWdh: 8 })] },
  { id: 'l_core_zirkel', gruppe: 'core', name: 'Core-Zirkel', dauerMin: 30,
    items: [i('toes_to_bar', 4, { zielWdh: 8 }), i('scheibenwischer', 3, { zielWdh: 6 }), i('ab_wheel', 3, { zielWdh: 8 }),
      i('hollow_hold', 3, { zielSekunden: 30 }), i('l_sit', 3, { zielSekunden: 15 })] },
  { id: 'l_rumpfkraft', gruppe: 'core', name: 'Rumpfkraft schwer', dauerMin: 45,
    items: [i('kreuzheben', 4, { zielWdh: 5, zielGewicht: 80, satzPauseSekunden: 180 }), i('rdl_einbeinig', 3, { zielWdh: 8, zielGewicht: 16, jeSeite: true }),
      i('dragon_flag', 3, { zielWdh: 5 }), i('copenhagen', 3, { zielSekunden: 20, jeSeite: true })] },

  // Antagonisten
  { id: 'l_antagonisten', gruppe: 'anta', name: 'Antagonisten & Schulter', dauerMin: 40,
    items: [i('ring_liegestuetz', 4, { zielWdh: 10 }), i('dips', 3, { zielWdh: 8, zielGewicht: 0 }), i('schulterdruecken', 3, { zielWdh: 8, zielGewicht: 14 }),
      i('aussenrotation', 3, { zielWdh: 12, zielGewicht: 4, jeSeite: true }), i('ytw', 2, { zielWdh: 8 })] },
  { id: 'l_schulter_prehab', gruppe: 'anta', name: 'Schulter-Prehab', dauerMin: 30,
    items: [i('face_pull', 3, { zielWdh: 15, zielGewicht: 10 }), i('aussenrotation_90', 3, { zielWdh: 10, zielGewicht: 3, jeSeite: true }),
      i('serratus_pushup', 3, { zielWdh: 12 }), i('kb_bottom_up', 3, { zielWdh: 6, zielGewicht: 8, jeSeite: true }), i('turkish_getup', 2, { zielWdh: 3, zielGewicht: 12, jeSeite: true })] },
  { id: 'l_unterarm', gruppe: 'anta', gruppen: ['anta', 'finger'], name: 'Unterarm-Ausgleich', dauerMin: 20,
    items: [i('reverse_wrist_curl', 3, { zielWdh: 15, zielGewicht: 5 }), i('fingerstrecker', 3, { zielWdh: 20 }), i('pronation', 3, { zielWdh: 12, jeSeite: true }),
      i('finger_curls', 3, { zielWdh: 12, zielGewicht: 20 })] },
  { id: 'l_drueckkraft', gruppe: 'anta', name: 'Drückkraft', dauerMin: 40,
    items: [i('bankdruecken_kh', 4, { zielWdh: 6, zielGewicht: 22, satzPauseSekunden: 150 }), i('pike_pushup', 3, { zielWdh: 8 }), i('handstand', 3, { zielSekunden: 30 }),
      i('trizeps_kabel', 3, { zielWdh: 12, zielGewicht: 15 })] },

  // Mobility
  { id: 'l_huefte', gruppe: 'mobility', name: 'Hüfte & High Step', dauerMin: 25,
    items: [i('frog', 3, { zielSekunden: 60 }), i('pancake', 3, { zielSekunden: 60 }), i('hueftbeuger', 2, { zielSekunden: 45, jeSeite: true }),
      i('high_step_aktiv', 3, { zielWdh: 8, jeSeite: true }), i('tiefe_hocke', 2, { zielSekunden: 60 }), i('cossack', 2, { zielWdh: 8, jeSeite: true })] },
  { id: 'l_schulter_bws', gruppe: 'mobility', name: 'Schulter & Brustwirbel', dauerMin: 20,
    items: [i('dislocates', 2, { zielWdh: 12 }), i('bws_rotation', 2, { zielWdh: 8, jeSeite: true }), i('lat_dehnung', 2, { zielSekunden: 45 }),
      i('brust_dehnung', 2, { zielSekunden: 45, jeSeite: true }), i('unterarm_dehnung', 2, { zielSekunden: 30 })] },
  { id: 'l_ganzkoerper_mobi', gruppe: 'mobility', name: 'Ganzkörper-Mobility', dauerMin: 30,
    items: [i('hip_90_90', 2, { zielWdh: 8 }), i('frog', 2, { zielSekunden: 60 }), i('taube', 2, { zielSekunden: 45, jeSeite: true }), i('pike_dehnung', 2, { zielSekunden: 45 }),
      i('straddle_lifts', 2, { zielWdh: 10 }), i('dislocates', 2, { zielWdh: 12 }), i('unterarm_dehnung', 2, { zielSekunden: 30 })] },
  { id: 'l_aufwaermen', gruppe: 'mobility', gruppen: ['mobility', 'finger'], name: 'Aufwärmen vor dem Bouldern', dauerMin: 15, keinZirkel: true,
    items: [i('aufwaermen', 1, { zielSekunden: 300 }), i('dislocates', 1, { zielWdh: 12 }), i('bws_rotation', 1, { zielWdh: 8, jeSeite: true }),
      i('sehnengleiten', 1, { zielWdh: 10 }), AUFW] },

  // Kombis
  { id: 'l_max_finger_zug', gruppe: 'kombi', gruppen: ['kombi', 'finger', 'zug'], name: 'Max Finger & Zug', dauerMin: 75, fingerEinheit: true,
    items: [AUFW, i('max_hang_20', 5, { zielSekunden: 10, zielGewicht: 10, satzPauseSekunden: 180 }), i('klimmzug_gewicht', 4, { zielWdh: 3, zielGewicht: 20, satzPauseSekunden: 180 }),
      i('lockoff_90', 3, { zielSekunden: 5, zielGewicht: 0, jeSeite: true, satzPauseSekunden: 120 }), i('hollow_hold', 2, { zielSekunden: 30 })] },
  { id: 'l_bouldertag', gruppe: 'kombi', gruppen: ['kombi', 'wand', 'anta'], name: 'Bouldertag komplett', dauerMin: 120, keinZirkel: true,
    items: [EINKL, i('limit_boulder', 0, { zielMinuten: 50, zielHinweis: '3–4 Boulder am Limit' }), i('boulder_triples', 3, { zielWdh: 3, satzPauseSekunden: 240 }),
      i('ring_liegestuetz', 3, { zielWdh: 10 }), i('aussenrotation', 2, { zielWdh: 12, zielGewicht: 4, jeSeite: true })] },
  { id: 'l_kurz', gruppe: 'kombi', gruppen: ['kombi', 'finger', 'zug', 'core'], name: 'Kurz & knackig', dauerMin: 30, fingerEinheit: true,
    items: [AUFW, i('max_hang_20', 3, { zielSekunden: 10, zielGewicht: 10, satzPauseSekunden: 150 }), i('klimmzug_gewicht', 3, { zielWdh: 3, zielGewicht: 20, satzPauseSekunden: 150 }),
      i('toes_to_bar', 2, { zielWdh: 8 })] }
];

export const LOCKED_UNITS: Omit<Unit, 'vordefiniert'>[] = KATALOG.map((u, k) => ({ ...u, reihenfolge: k + 1, inRotation: false }));

export const GRUPPEN: { id: string; name: string }[] = [
  { id: 'finger', name: 'Finger' },
  { id: 'zug', name: 'Zug & Power' },
  { id: 'wand', name: 'Wand' },
  { id: 'core', name: 'Core' },
  { id: 'anta', name: 'Antagonisten' },
  { id: 'mobility', name: 'Mobility' },
  { id: 'kombi', name: 'Kombis' }
];

const GRUPPEN_NAME: Record<string, string> = Object.fromEntries(GRUPPEN.map((g) => [g.id, g.name]));

/** Alle Kategorien eines Trainings, die erste zuerst. Leer, wenn es keine hat. */
export function gruppenVon(u: Pick<Unit, 'gruppe' | 'gruppen'>): string[] {
  return (u.gruppen ?? [u.gruppe ?? '']).filter((id) => GRUPPEN_NAME[id]);
}

export const gruppenText = (u: Pick<Unit, 'gruppe' | 'gruppen'>): string => gruppenVon(u).map((id) => GRUPPEN_NAME[id]).join(' + ');

/** Kategorie dazunehmen oder wieder herausnehmen */
export function gruppeUmschalten(u: Pick<Unit, 'gruppe' | 'gruppen'>, id: string): { gruppe: string; gruppen: string[] } {
  const alt = gruppenVon(u);
  const gruppen = alt.includes(id) ? alt.filter((g) => g !== id) : [...alt, id];
  return { gruppe: gruppen[0] ?? 'eigene', gruppen };
}
