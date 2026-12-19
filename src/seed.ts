// Vordefinierte Übungen, Einheiten und Abschluss-Blöcke.
// Quelle: TRAININGSPLAN.md – ein recherchierter Vorschlag, keine Therapie.
// Übungen und Phasen-Freigaben bitte mit Physiotherapie/Arzt abstimmen.
// Die IDs nicht ändern, sonst gehen Verknüpfungen zum Verlauf verloren.

import type { AbschlussId, Exercise, Unit, UnitVariant } from './types';
import { katalog } from './logic/params';

type SeedExercise = Omit<Exercise, 'vordefiniert' | 'pausiert' | 'pausiertGrund'>;

const BRACING = 'Bauch leicht anspannen, als würdest du einen Stoß erwarten (nicht einziehen).';

export const SEED_EXERCISES: SeedExercise[] = [
  // ── Rücken & Rumpf ─────────────────────────────────────────
  {
    id: 'mcgill_curl_up', name: 'McGill Curl-up', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: `Rückenlage, ein Bein gestreckt, ein Knie gebeugt, Hände unter dem unteren Rücken. Kopf und Schultern nur ein kleines Stück anheben und halten – die Wirbelsäule rollt nicht ein. ${BRACING}`
  },
  {
    id: 'side_plank_knie', name: 'Side Plank auf Knien', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: `Seitstütz auf dem Unterarm, Knie gebeugt am Boden. Hüfte anheben, bis Knie, Hüfte und Schultern eine Linie bilden. ${BRACING}`
  },
  {
    id: 'side_plank', name: 'Side Plank auf Füßen', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: `Seitstütz auf dem Unterarm, Beine gestreckt. Körper in einer Linie, Hüfte nicht absacken lassen. ${BRACING}`
  },
  {
    id: 'bird_dog', name: 'Bird Dog', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: `Vierfüßlerstand. Gegenüberliegenden Arm und Bein langsam strecken und halten. Rücken bleibt ruhig und gerade, kein Hohlkreuz. ${BRACING}`
  },
  {
    id: 'bird_dog_last', name: 'Bird Dog mit Miniband/Fußgewicht', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: `Wie Bird Dog, aber mit Miniband um die Füße oder leichtem Fußgewicht. Rücken bleibt ruhig. ${BRACING}`,
    parameter: [katalog('band')]
  },
  {
    id: 'glute_bridge', name: 'Glute Bridge', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: 'Rückenlage, Füße aufgestellt. Becken anheben, bis Knie, Hüfte und Schultern eine Linie bilden, oben 2 s halten. Po anspannen, kein Hohlkreuz.'
  },
  {
    id: 'glute_bridge_einbeinig', name: 'Glute Bridge einbeinig', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: 'Wie Glute Bridge, ein Bein gestreckt in der Luft. Becken bleibt gerade, kippt nicht zur Seite.'
  },
  {
    id: 'clamshell', name: 'Clamshell mit Miniband', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: 'Seitlage, Knie gebeugt, Miniband über den Knien. Oberes Knie öffnen, Füße bleiben zusammen, Becken kippt nicht nach hinten.',
    parameter: [katalog('band')]
  },
  {
    id: 'dead_bug', name: 'Dead Bug', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: `Rückenlage, Arme und Beine in der Luft. Gegenüberliegenden Arm und Bein langsam absenken. Unterer Rücken bleibt am Boden. ${BRACING}`
  },
  {
    id: 'pallof_press', name: 'Pallof Press mit Band', kategorie: 'ruecken_rumpf', messart: 'wdh',
    beschreibung: `Band seitlich auf Brusthöhe befestigen. Band vor der Brust halten und gerade nach vorn drücken – der Körper darf sich nicht mitdrehen (Anti-Rotation). ${BRACING}`,
    parameter: [katalog('band')]
  },
  {
    id: 'suitcase_carry', name: 'Suitcase Carry', kategorie: 'ruecken_rumpf', messart: 'zeit',
    beschreibung: 'Kurzhantel in einer Hand, aufrecht gehen, nicht zur Seite neigen. Schultern auf gleicher Höhe.',
    parameter: [katalog('gewicht')]
  },
  // ── Beine & Hüfte ──────────────────────────────────────────
  {
    id: 'split_squat', name: 'Split Squat stationär', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Ausfallschritt-Stellung, Oberkörper aufrecht. Hinteres Knie senkrecht nach unten Richtung Boden, wieder hoch. Füße bleiben stehen.'
  },
  {
    id: 'goblet_squat_bank', name: 'Goblet Squat auf Bank', kategorie: 'ausgleich', messart: 'gewicht_wdh',
    beschreibung: 'Kurzhantel vor der Brust. In die Kniebeuge bis zum Sitzen auf der Bank, Rücken neutral, wieder aufstehen.'
  },
  {
    id: 'seitliches_gehen', name: 'Seitliches Gehen mit Miniband', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Miniband über den Knöcheln oder Knien, leicht in die Knie. Kleine Schritte zur Seite, Band bleibt gespannt. Wiederholungen = Schritte je Richtung.',
    parameter: [katalog('band')]
  },
  {
    id: 'wadenheben', name: 'Wadenheben', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Aufrecht stehen, ggf. an der Wand festhalten. Langsam auf die Zehenspitzen und kontrolliert wieder runter.'
  },
  {
    id: 'wadenheben_einbeinig', name: 'Wadenheben einbeinig', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Wie Wadenheben, auf einem Bein. An der Wand festhalten.'
  },
  // ── Zug & Schulter ─────────────────────────────────────────
  {
    id: 'ring_rows', name: 'Ring Rows', kategorie: 'kletterkraft', messart: 'wdh',
    beschreibung: 'An Ringen oder TRX schräg nach hinten lehnen, Körper gerade wie ein Brett. Brust zu den Ringen ziehen, Schulterblätter zusammen.',
    parameter: [katalog('hoehe')]
  },
  {
    id: 'lat_zug_band', name: 'Lat-Zug mit Theraband', kategorie: 'kletterkraft', messart: 'wdh',
    beschreibung: 'Kniend und aufrecht, Band oben befestigt. Ellbogen nach unten zur Hüfte ziehen, Schultern bleiben unten.',
    parameter: [katalog('band')]
  },
  {
    id: 'negativ_klimmzug', name: 'Negativ-Klimmzug', kategorie: 'kletterkraft', messart: 'wdh',
    beschreibung: 'Über einen Kasten in die obere Position einsteigen, dann 5 s lang langsam ablassen. Rumpf fest. Nicht abspringen – auf den Kasten absteigen.',
    parameter: [katalog('gewicht')]
  },
  {
    id: 'klimmzug', name: 'Klimmzug', kategorie: 'kletterkraft', messart: 'wdh',
    beschreibung: 'Sauberer Klimmzug ohne Schwung. Nicht von der Stange springen, sondern auf einen Kasten absteigen.',
    parameter: [katalog('gewicht')]
  },
  {
    id: 'schulterblatt_klimmzug', name: 'Scapula Pull-ups', kategorie: 'kletterkraft', messart: 'wdh',
    beschreibung: 'Im Hang mit gestreckten Armen nur die Schulterblätter nach unten ziehen, der Körper hebt sich ein paar Zentimeter. Füße dürfen auf einem Kasten stehen. Wird der Rücken dabei schlechter: abbrechen.'
  },
  {
    id: 'aussenrotation_band', name: 'Außenrotation mit Theraband', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Ellbogen 90° gebeugt am Körper, Unterarm mit dem Band langsam nach außen drehen. Schulter bleibt unten.',
    parameter: [katalog('band')]
  },
  {
    id: 'y_raises_band', name: 'Y-Raises mit Band', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Stehend, Band in beiden Händen. Arme schräg nach oben zu einem Y führen, Schulterblätter nach hinten-unten.',
    parameter: [katalog('band')]
  },
  {
    id: 'rudern_band', name: 'Rudern mit Band', kategorie: 'kletterkraft', messart: 'wdh',
    beschreibung: 'Band auf Brusthöhe befestigen. Ellbogen nah am Körper nach hinten ziehen, Schulterblätter zusammen. Aufrecht stehen.',
    parameter: [katalog('band')]
  },
  // ── Finger & Unterarm ──────────────────────────────────────
  {
    id: 'haengen_griffbrett', name: 'Hangboard mit Fußentlastung', kategorie: 'kletterkraft', messart: 'wdh',
    beschreibung: 'Füße auf einem Stuhl, großer Griff, niedrige Intensität. Schultern aktiv. Jede Wiederholung 10 s hängen, 20 s Pause. Nicht abspringen.',
    parameter: [katalog('leiste'), katalog('griff'), katalog('entlastung')]
  },
  {
    id: 'hangboard_frei', name: 'Hangboard ohne Fußentlastung', kategorie: 'kletterkraft', messart: 'zeit',
    beschreibung: 'Freies Hängen an der 20-mm-Leiste, Schultern aktiv. 2 min Pause zwischen den Sätzen. Auf einen Kasten absteigen, nicht springen.',
    parameter: [katalog('leiste'), katalog('griff'), katalog('gewicht')]
  },
  {
    id: 'loading_pin_erhoeht', name: 'Loading Pin erhöht', kategorie: 'kletterkraft', messart: 'zeit',
    beschreibung: 'Block mit Loading Pin auf einem Kasten, aufrecht stehen, leichte Last. Anheben und halten. Kein Bücken.',
    parameter: [katalog('gewicht'), katalog('leiste')]
  },
  {
    id: 'loading_pin_boden', name: 'Loading Pin vom Boden', kategorie: 'kletterkraft', messart: 'zeit',
    beschreibung: 'Last zwischen den Füßen, in die Knie gehen, Rücken neutral. Anheben und halten. Keine Maximalversuche.',
    parameter: [katalog('gewicht'), katalog('leiste')]
  },
  {
    id: 'reverse_wrist_curl', name: 'Reverse Wrist Curl', kategorie: 'kletterkraft', messart: 'gewicht_wdh',
    beschreibung: 'Unterarm auf Oberschenkel oder Bank, Kurzhantel mit Handrücken nach oben. Handgelenk langsam heben und senken.'
  },
  {
    id: 'liegestuetz', name: 'Liegestütz erhöht', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Hände an Ringen oder auf einer Bank, Körper gerade. Brust zur Unterlage, wieder hoch.',
    parameter: [katalog('hoehe')]
  },
  {
    id: 'liegestuetz_boden', name: 'Liegestütz am Boden', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Hände am Boden, Körper in einer Linie, Brust zum Boden.'
  },
  {
    id: 'ring_liegestuetz', name: 'Ring-Liegestütz', kategorie: 'ausgleich', messart: 'wdh',
    beschreibung: 'Liegestütz an tief hängenden Ringen. Ringe stabil halten, Körper gerade.'
  },
  // ── Klettern ───────────────────────────────────────────────
  {
    id: 'toprope_route', name: 'Toprope-Route', kategorie: 'kletterkraft', messart: 'routen',
    beschreibung: 'Leichte Routen, senkrecht oder Platte, deutlich unter deinem Niveau. Keine Überhänge, keine weiten Heelhooks oder Drop Knees, keine dynamischen Züge, nicht absichtlich stürzen. Ablassen und im Gurt sitzen ist okay.'
  }
];

const halten = (wdh: number, sek: number, pause = 5): Partial<UnitVariant> => ({ zielWdh: wdh, halteSekunden: sek, pauseSekunden: pause });

export const SEED_UNITS: Omit<Unit, 'vordefiniert'>[] = [
  {
    id: 'unit_a', name: 'A – Rücken-Basis', reihenfolge: 1, inRotation: true, abschluss: 'C1', dauerMin: 35,
    items: [
      { exerciseId: 'mcgill_curl_up', saetze: 4, ...halten(5, 10) },
      { exerciseId: 'side_plank_knie', saetze: 4, jeSeite: true, ...halten(4, 10),
        weitere: [{ exerciseId: 'side_plank', saetze: 4, jeSeite: true, phase: 2, ...halten(4, 10) }] },
      { exerciseId: 'bird_dog', saetze: 4, jeSeite: true, ...halten(4, 10),
        weitere: [{ exerciseId: 'bird_dog_last', saetze: 4, jeSeite: true, phase: 2, ...halten(4, 10) }] },
      { exerciseId: 'glute_bridge', saetze: 4, zielWdh: 12,
        weitere: [{ exerciseId: 'glute_bridge_einbeinig', saetze: 4, zielWdh: 8, jeSeite: true, phase: 2 }] },
      { exerciseId: 'clamshell', saetze: 4, zielWdh: 15, jeSeite: true }
    ]
  },
  {
    id: 'unit_b', name: 'B – Zug & Schulter', reihenfolge: 2, inRotation: true, abschluss: 'C2', dauerMin: 35,
    hinweis: 'Schultern und Finger vorher gut aufwärmen.',
    items: [
      { exerciseId: 'ring_rows', saetze: 4, zielWdh: 8 },
      { exerciseId: 'lat_zug_band', saetze: 4, zielWdh: 12,
        weitere: [
          { exerciseId: 'negativ_klimmzug', saetze: 4, zielWdh: 3, zielHinweis: '3–5', phase: 2 },
          { exerciseId: 'klimmzug', saetze: 4, zielWdh: 3, zielHinweis: 'max.', phase: 3 }
        ] },
      { exerciseId: 'schulterblatt_klimmzug', saetze: 4, zielWdh: 8 },
      { exerciseId: 'aussenrotation_band', saetze: 4, zielWdh: 15, jeSeite: true },
      { exerciseId: 'y_raises_band', saetze: 4, zielWdh: 12 }
    ]
  },
  {
    id: 'unit_c', name: 'C – Finger & Unterarm', reihenfolge: 3, inRotation: true, abschluss: 'C2', dauerMin: 35, fingerEinheit: true,
    hinweis: 'Schultern und Finger vorher gut aufwärmen. Höchstens 2× pro Woche, mindestens 48 h zwischen zwei Finger-Einheiten.',
    items: [
      { exerciseId: 'haengen_griffbrett', saetze: 4, ...halten(5, 10, 20),
        weitere: [{ exerciseId: 'hangboard_frei', saetze: 4, zielSekunden: 10, satzPauseSekunden: 120, phase: 3 }] },
      { exerciseId: 'loading_pin_erhoeht', saetze: 4, zielSekunden: 10, jeSeite: true,
        weitere: [{ exerciseId: 'loading_pin_boden', saetze: 4, zielSekunden: 10, jeSeite: true, phase: 2 }] },
      { exerciseId: 'reverse_wrist_curl', saetze: 4, zielWdh: 15, zielGewicht: 2 },
      { exerciseId: 'liegestuetz', saetze: 4, zielWdh: 8, zielHinweis: '8–12',
        weitere: [
          { exerciseId: 'liegestuetz_boden', saetze: 4, zielWdh: 8, zielHinweis: '8–12', phase: 2 },
          { exerciseId: 'ring_liegestuetz', saetze: 4, zielWdh: 8, zielHinweis: '8–12', phase: 3 }
        ] },
      { exerciseId: 'dead_bug', saetze: 4, zielWdh: 8, jeSeite: true }
    ]
  },
  {
    id: 'unit_d', name: 'D – Beine & Hüfte', reihenfolge: 4, inRotation: true, abschluss: 'C1', dauerMin: 35,
    items: [
      { exerciseId: 'split_squat', saetze: 4, zielWdh: 8, jeSeite: true,
        weitere: [{ exerciseId: 'goblet_squat_bank', saetze: 4, zielWdh: 10, zielGewicht: 8, phase: 2 }] },
      { exerciseId: 'glute_bridge_einbeinig', saetze: 4, zielWdh: 8, jeSeite: true },
      { exerciseId: 'seitliches_gehen', saetze: 4, zielWdh: 10, jeSeite: true, zielHinweis: '10 Schritte' },
      { exerciseId: 'bird_dog', saetze: 4, jeSeite: true, ...halten(4, 10),
        weitere: [
          { exerciseId: 'pallof_press', saetze: 4, zielWdh: 10, jeSeite: true, phase: 2 },
          { exerciseId: 'suitcase_carry', saetze: 4, zielSekunden: 30, jeSeite: true, phase: 3 }
        ] },
      { exerciseId: 'wadenheben', saetze: 4, zielWdh: 15,
        weitere: [{ exerciseId: 'wadenheben_einbeinig', saetze: 4, zielWdh: 10, jeSeite: true, phase: 2 }] }
    ]
  },
  {
    id: 'unit_e', name: 'E – Seilklettern Toprope', reihenfolge: 5, inRotation: true, abschluss: 'C2', dauerMin: 60,
    abPhase: 3, keinZirkel: true,
    hinweis: 'Selbst gut aufwärmen. 6–10 leichte Routen, senkrecht oder Platte, deutlich unter deinem Niveau.',
    items: [{ exerciseId: 'toprope_route', saetze: 0, zielHinweis: '6–10 Routen' }]
  }
];

export interface AbschlussSchritt {
  id: string;
  text: string;
  dauer: string;
  /** Nur nach Anleitung durch Physio – standardmäßig ausgeblendet */
  physio?: string;
}

export const ABSCHLUSS: Record<AbschlussId, { name: string; schritte: AbschlussSchritt[] }> = {
  C1: {
    name: 'Abschluss Rücken & Hüfte',
    schritte: [
      { id: 'hueftbeuger', text: 'Hüftbeuger-Dehnung kniend', dauer: '30 s je Seite' },
      { id: 'brust_wand', text: 'Brustdehnung an Wand oder Säule', dauer: '30 s' },
      { id: 'nervengleiten', text: 'Nervengleiten Ischiasnerv (Slider)', dauer: '10 × je Bein', physio: 'nur nach Anleitung durch Physio' },
      { id: 'mckenzie', text: 'McKenzie Press-up (Bauchlage, Oberkörper hochdrücken)', dauer: '10 ×', physio: 'nur wenn Physio Extension empfiehlt' }
    ]
  },
  C2: {
    name: 'Abschluss Oberkörper',
    schritte: [
      { id: 'brust_tuer', text: 'Brustdehnung im Türrahmen', dauer: '30 s' },
      { id: 'lat', text: 'Lat-Dehnung an der Stange (Füße bleiben am Boden)', dauer: '2 × 20 s' },
      { id: 'unterarm', text: 'Unterarmdehnung Beuger und Strecker', dauer: 'je 30 s' }
    ]
  }
};

/** Kurze Grundregeln, die beim Start einer Einheit angezeigt werden. */
export const GRUNDREGELN = [
  'Bauch leicht anspannen (Bracing), nicht einziehen.',
  'Zieht der Schmerz weiter ins Bein: Übung sofort abbrechen. Zieht er sich Richtung Rücken zurück, ist das gut.',
  'Leichter Schmerz ist okay, wenn er innerhalb von 24 h wieder auf das Ausgangsniveau zurückgeht.',
  'Nie vom Gerät springen – auf Kasten oder Hocker absteigen.'
];
