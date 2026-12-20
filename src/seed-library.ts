// Übungs-Datenbank: weitere Übungen zum freien Zusammenstellen von Trainings.
// Zusammengestellt aus gängigen Physio-Übungen für den unteren Rücken (u. a. McGill)
// und klettertypischem Kraft-, Finger- und Ausgleichstraining (u. a. Lattice Training).
// Bewusst weggelassen: Übungen mit starker Wirbelsäulenbeugung unter Last (Sit-ups, Crunches,
// Russian Twists), Sprünge, Campus-Board und exzentrisch betonte Übungen.
// Kreuzheben-Varianten sind enthalten, mit Hinweis auf Abstimmung mit Physio.
// Die IDs nicht ändern, sonst gehen Verknüpfungen zum Verlauf verloren.

import type { ParamDef } from './types';
import type { SeedExercise } from './seed';
import { katalog } from './logic/param-katalog';

const BRACING = 'Bauch leicht anspannen, Rücken neutral.';
const ABSTEIGEN = 'Nicht abspringen – auf einen Kasten absteigen.';
const breite: ParamDef = { id: 'breite', name: 'Griffbreite', einheit: 'mm', typ: 'zahl', proSatz: false, schritt: 5 };

export const LIBRARY_EXERCISES: SeedExercise[] = [
  // ── Gesundheit: Rumpf & Rücken ──────────────────────────────
  {
    id: 'katze_kuh', name: 'Katze-Kuh (sanft)', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Vierfüßlerstand. Rücken langsam leicht rund machen, dann leicht ins Hohlkreuz – nur im schmerzfreien Bereich, kein Endanschlag. Gut zum Aufwärmen.'
  },
  {
    id: 'beckenkippen', name: 'Beckenkippen in Rückenlage', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Rückenlage, Füße aufgestellt. Becken ganz sanft vor und zurück kippen. Kleine, ruhige Bewegung.'
  },
  {
    id: 'bracing_liegend', name: 'Bracing im Liegen', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Rückenlage, Füße aufgestellt. Bauchmuskeln rundum leicht anspannen, ohne den Bauch einzuziehen, und ruhig weiteratmen.'
  },
  {
    id: 'plank_knie', name: 'Unterarmstütz auf Knien', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: `Unterarme unter den Schultern, Knie am Boden, Körper von Knie bis Kopf in einer Linie. ${BRACING}`
  },
  {
    id: 'plank', name: 'Unterarmstütz (Plank)', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: `Unterarme unter den Schultern, Körper gerade wie ein Brett, Po nicht hochstrecken, kein Hohlkreuz. ${BRACING}`
  },
  {
    id: 'bear_hold', name: 'Bear Hold (Vierfüßler schwebend)', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: `Vierfüßlerstand, Knie 2–3 cm vom Boden abheben und halten. Rücken bleibt flach wie ein Tisch. ${BRACING}`
  },
  {
    id: 'pallof_hold', name: 'Pallof Hold (halten)', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: `Band seitlich auf Brusthöhe. Arme nach vorn strecken und gegen den Zug ruhig halten, ohne dich mitzudrehen. ${BRACING}`,
    parameter: [katalog('band')]
  },
  {
    id: 'glute_bridge_marsch', name: 'Glute Bridge mit Marschieren', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Becken in die Brücke heben und oben abwechselnd ein Knie leicht anheben. Becken bleibt waagerecht und kippt nicht weg.'
  },
  {
    id: 'hip_thrust', name: 'Hip Thrust an der Bank', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: 'Schulterblätter an einer Bank, Gewicht auf der Hüfte. Becken heben, bis Oberkörper und Oberschenkel eine Linie bilden. Kein Hohlkreuz oben.'
  },
  {
    id: 'hip_hinge_stab', name: 'Hip Hinge mit Stab', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Stab am Rücken (Hinterkopf, Brustwirbelsäule, Steißbein berühren ihn). Aus der Hüfte nach vorn neigen, Knie leicht gebeugt. Lernt rückenfreundliches Bücken.'
  },
  {
    id: 'einbeinig_hinge', name: 'Einbeiniges Hüftbeugen ohne Gewicht', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Auf einem Bein stehen, Oberkörper und freies Bein wie eine Wippe nach vorn neigen. Rücken bleibt lang, Becken waagerecht. Gern mit Halt an der Wand.'
  },
  {
    id: 'sphinx', name: 'Sphinx (Bauchlage auf Unterarmen)', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Bauchlage, auf die Unterarme stützen, locker liegen lassen. Nur wenn dein Physio Extension empfiehlt. Zieht es ins Bein: sofort aufhören.'
  },
  {
    id: 'nervengleiten', name: 'Nervengleiten Ischias (Slider)', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Nur nach Anleitung durch Physio. Sitzend Knie strecken und gleichzeitig den Kopf heben, beim Beugen Kopf senken. Sanft, ohne Dehnschmerz.'
  },
  {
    id: 'open_book', name: 'Open Book (Brustwirbelsäule drehen)', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Seitlage, Knie angewinkelt und übereinander. Oberen Arm wie ein Buch nach hinten öffnen, Blick folgt der Hand. Becken bleibt liegen.'
  },
  {
    id: 'bws_rolle', name: 'Brustwirbelsäule über Faszienrolle', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Rolle quer unter dem oberen Rücken, Hände am Hinterkopf. Oberen Rücken sanft über die Rolle strecken. Nicht im Lendenbereich rollen.'
  },
  {
    id: 'spaziergang', name: 'Zügiger Spaziergang', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Aufrecht und locker gehen, Arme mitschwingen. Gehen tut den Bandscheiben meist gut. Zeit in Sekunden (30 min = 1800 s).'
  },

  // ── Gesundheit: Hüfte & Beine ──────────────────────────────
  {
    id: 'fire_hydrant', name: 'Fire Hydrant', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: `Vierfüßlerstand. Gebeugtes Knie seitlich anheben, Becken bleibt ruhig und dreht nicht mit. ${BRACING}`,
    parameter: [katalog('band')]
  },
  {
    id: 'beinheben_seitlich', name: 'Seitliches Beinheben im Liegen', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Seitlage, unteres Bein gebeugt. Oberes Bein gestreckt leicht nach hinten oben anheben, Zehen zeigen nach vorn.'
  },
  {
    id: 'monster_walk', name: 'Monster Walk mit Miniband', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Miniband um die Knöchel, leichte Kniebeuge. Diagonal nach vorn gehen, Knie zeigen nach außen. Oberkörper aufrecht.',
    parameter: [katalog('band')]
  },
  {
    id: 'step_up', name: 'Step-up auf Kasten', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Ganzen Fuß auf den Kasten, über die Ferse hochdrücken, ohne mit dem unteren Bein abzustoßen. Langsam wieder runter. Oberkörper aufrecht.',
    parameter: [katalog('hoehe'), katalog('gewicht')]
  },
  {
    id: 'box_squat', name: 'Kniebeuge auf Box', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: `Kurz auf einer Box oder Bank absitzen und wieder aufstehen. Rücken neutral, Knie folgen den Zehen. ${BRACING}`
  },
  {
    id: 'ausfallschritt_rueck', name: 'Ausfallschritt rückwärts', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Einen großen Schritt zurück, hinteres Knie Richtung Boden, Oberkörper aufrecht. Gern mit Halt an der Wand.'
  },
  {
    id: 'wandsitzen', name: 'Wandsitzen', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Rücken an der Wand, Knie etwa 90° gebeugt, als säßest du auf einem Stuhl. Rücken bleibt flach an der Wand.'
  },
  {
    id: 'einbeinstand', name: 'Einbeinstand', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Auf einem Bein stehen, Knie leicht gebeugt. Schwerer: Augen zu oder auf einem Kissen. Für Balance und Fußgelenke.'
  },
  {
    id: 'copenhagen_knie', name: 'Copenhagen Plank auf Knien', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Seitstütz auf dem Unterarm, oberes Knie auf einer Bank, unteres Bein frei. Hüfte anheben und halten. Kräftigt die Adduktoren – wichtig für Hüftpositionen beim Klettern.'
  },

  // ── Gesundheit: Dehnen & Mobilität ─────────────────────────
  {
    id: 'hueftbeuger_dehnung', name: 'Hüftbeuger-Dehnung kniend', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Halbkniestand. Po anspannen und Becken leicht nach vorn schieben, bis es vorn an der Hüfte zieht. Kein Hohlkreuz.'
  },
  {
    id: 'gesaess_dehnung', name: 'Gesäßdehnung in Rückenlage (Figur 4)', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Rückenlage, einen Fuß auf das andere Knie legen, das untere Bein sanft zur Brust ziehen. Kopf und Rücken bleiben liegen.'
  },
  {
    id: 'waden_dehnung', name: 'Wadendehnung an der Wand', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Hände an der Wand, ein Bein nach hinten, Ferse bleibt am Boden. Hinteres Knie gestreckt, dann leicht gebeugt.'
  },
  {
    id: 'frosch_dehnung', name: 'Froschdehnung', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Vierfüßlerstand, Knie weit auseinander, Unterschenkel parallel. Becken sanft nach hinten schieben. Öffnet die Hüfte fürs Antreten an der Wand. Rücken neutral.'
  },
  {
    id: 'hueft_90_90', name: '90/90-Hüftrotation', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Sitzen, beide Knie 90° gebeugt (eins vorn, eins seitlich). Knie langsam auf die andere Seite drehen, mit Händen hinter dir abstützen.'
  },
  {
    id: 'adduktoren_dehnung', name: 'Seitliche Adduktorendehnung', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Breiter Stand, Gewicht auf ein Bein verlagern und in dieses Knie gehen, anderes Bein gestreckt. Oberkörper aufrecht, Hände gern abstützen.'
  },
  {
    id: 'tiefe_hocke', name: 'Tiefe Hocke mit Halt', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'An einem Türrahmen festhalten und tief in die Hocke sinken, Fersen am Boden. Rücken bleibt lang. Nur wenn das schmerzfrei geht.'
  },
  {
    id: 'brust_dehnung', name: 'Brustdehnung im Türrahmen', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Unterarm in Schulterhöhe an den Türrahmen, Oberkörper sanft wegdrehen, bis es in der Brust zieht. Gegen die Haltung vom Klettern.'
  },
  {
    id: 'lat_dehnung', name: 'Lat-Dehnung an der Bank', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Kniend, Ellbogen auf einer Bank, Hände zusammen. Brust sanft Richtung Boden sinken lassen. Kein Hohlkreuz.'
  },
  {
    id: 'unterarm_dehnung', name: 'Unterarmdehnung Beuger & Strecker', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Arm gestreckt, Finger mit der anderen Hand sanft nach hinten ziehen, dann Handrücken nach unten beugen. Jeweils ruhig halten.'
  },

  // ── Ausgleich: Schulter & Drücken ──────────────────────────
  {
    id: 'face_pull', name: 'Face Pull mit Band', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Band auf Kopfhöhe. Zum Gesicht ziehen, Ellbogen hoch und nach außen, am Ende Hände nach hinten drehen. Für gesunde Schultern.',
    parameter: [katalog('band')]
  },
  {
    id: 'band_pull_apart', name: 'Band Pull-Apart', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Band schulterbreit vor der Brust, Arme gestreckt. Band auseinanderziehen, Schulterblätter zusammen, Schultern unten.',
    parameter: [katalog('band')]
  },
  {
    id: 'ytw_schraegbank', name: 'Y-T-W auf der Schrägbank', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Bauch auf einer schrägen Bank, Brust gestützt. Arme nacheinander als Y, T und W anheben. Leichte oder keine Gewichte.',
    parameter: [katalog('gewicht')]
  },
  {
    id: 'aussenrotation_seitlage', name: 'Außenrotation in Seitlage', kategorie: 'beide', messart: 'gewicht_wdh',
    beschreibung: 'Seitlage, oberer Ellbogen 90° gebeugt am Körper, kleine Hantel. Unterarm nach oben drehen. Rotatorenmanschette.'
  },
  {
    id: 'wall_slide', name: 'Serratus Wall Slide', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Unterarme an der Wand, leicht hineindrücken und an der Wand nach oben schieben. Schulterblätter gleiten um den Brustkorb.'
  },
  {
    id: 'push_up_plus', name: 'Push-up Plus', kategorie: 'beide', messart: 'wdh',
    beschreibung: `Im Unterarm- oder Liegestütz nur die Schulterblätter auseinander- und zusammenschieben, Arme bleiben gestreckt. ${BRACING}`
  },
  {
    id: 'floor_press', name: 'Floor Press mit Kurzhanteln', kategorie: 'beide', messart: 'gewicht_wdh',
    beschreibung: 'Rückenlage am Boden, Knie aufgestellt. Hanteln von der Brust nach oben drücken, Oberarme setzen unten am Boden ab. Rückenfreundliches Drücken.'
  },
  {
    id: 'schulterdruecken_sitzend', name: 'Schulterdrücken sitzend', kategorie: 'beide', messart: 'gewicht_wdh',
    beschreibung: 'Aufrecht auf einer Bank mit Lehne, Kurzhanteln über den Kopf drücken. Kein Hohlkreuz, Rücken an der Lehne.'
  },
  {
    id: 'trizeps_band', name: 'Trizepsdrücken mit Band', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Band oben befestigt, Ellbogen am Körper. Unterarme nach unten strecken.',
    parameter: [katalog('band')]
  },
  {
    id: 'kh_rudern_einarmig', name: 'Einarmiges Rudern mit Bankstütz', kategorie: 'beide', messart: 'gewicht_wdh',
    beschreibung: 'Knie und Hand auf einer Bank, Rücken flach. Hantel zur Hüfte ziehen, Schulter nicht hochziehen. Rumpf bleibt ruhig.'
  },

  // ── Bouldern: Finger & Unterarm ────────────────────────────
  {
    id: 'repeaters', name: 'Hangboard Repeaters 7:3', kategorie: 'bouldern', messart: 'wdh',
    beschreibung: `6 Wiederholungen: 7 s hängen, 3 s Pause. Schultern aktiv, Halbkrimp oder offene Hand. Ausdauernde Fingerkraft. Mit Fußentlastung beginnen. ${ABSTEIGEN}`,
    parameter: [katalog('leiste'), katalog('griff'), katalog('entlastung')]
  },
  {
    id: 'max_hangs', name: 'Max Hangs 10 s', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `10 s an einer Leiste hängen, ca. 3 min Pause. Last so wählen, dass noch 2–3 s Reserve bleiben. Nicht bis zum Versagen. ${ABSTEIGEN}`,
    parameter: [katalog('leiste'), katalog('griff'), katalog('gewicht'), katalog('entlastung')]
  },
  {
    id: 'min_edge', name: 'Minimum-Edge-Hangs', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `Mit Körpergewicht an der kleinsten Leiste hängen, die du 10 s sauber halten kannst. Nur ausgeruht. ${ABSTEIGEN}`,
    parameter: [katalog('leiste'), katalog('griff')]
  },
  {
    id: 'density_hangs', name: 'Density Hangs', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `Lange Hänger (20–40 s) an einer mittleren Leiste mit moderater Last, wenige Sätze. Kräftigt Sehnen und Ausdauer. ${ABSTEIGEN}`,
    parameter: [katalog('leiste'), katalog('griff'), katalog('entlastung')]
  },
  {
    id: 'sloper_hang', name: 'Sloper-Hängen', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `An einem runden Sloper mit offener Hand hängen, Schultern aktiv, Füße gern entlastet. ${ABSTEIGEN}`,
    parameter: [katalog('griff'), katalog('entlastung')]
  },
  {
    id: 'pinch_block', name: 'Pinch Block heben', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: 'Block mit Gewicht zwischen Daumen und Fingern seitlich neben dem Körper anheben und halten. Aufrecht stehen, Block auf einer Erhöhung abstellen – nicht bücken.',
    parameter: [katalog('gewicht'), breite]
  },
  {
    id: 'plate_pinch', name: 'Hantelscheiben-Zange (Plate Pinch)', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: 'Zwei Hantelscheiben glatte Seite nach außen zusammen greifen und halten. Von einer Erhöhung aufnehmen, nicht vom Boden.',
    parameter: [katalog('gewicht')]
  },
  {
    id: 'finger_curls', name: 'Finger Curls mit Kurzhantel', kategorie: 'bouldern', messart: 'gewicht_wdh',
    beschreibung: 'Unterarm auf dem Oberschenkel, Handfläche nach oben. Hantel in die Fingerspitzen rollen lassen und wieder in die Faust einrollen. Leichtes Gewicht.'
  },
  {
    id: 'wrist_roller', name: 'Wrist Roller', kategorie: 'beide', messart: 'gewicht_wdh',
    beschreibung: 'Gewicht an einer Schnur durch Drehen der Stange aufrollen, Arme vor dem Körper. Vorwärts und rückwärts – Beuger und Strecker. Aufrecht stehen.'
  },
  {
    id: 'unterarm_rotation', name: 'Unterarm-Rotation mit Hammer', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Unterarm aufgelegt, Hammer oder einseitig beschwerte Hantel langsam nach innen und außen drehen. Beugt Ellbogenproblemen vor.',
    parameter: [katalog('gewicht')]
  },
  {
    id: 'fingerstrecker_band', name: 'Fingerstrecker mit Gummi', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Gummiband um die Fingerspitzen, Finger gegen den Widerstand spreizen und öffnen. Ausgleich zum vielen Zugreifen.',
    parameter: [katalog('band')]
  },
  {
    id: 'reiseimer', name: 'Reiseimer-Training', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Hand in einen Eimer mit Reis stecken und greifen, öffnen, drehen. Kräftigt Finger und Unterarm sanft in alle Richtungen.'
  },

  // ── Bouldern: Zug & Körperspannung ─────────────────────────
  {
    id: 'klimmzug_band', name: 'Klimmzug mit Band-Unterstützung', kategorie: 'bouldern', messart: 'wdh',
    beschreibung: `Band an der Stange, Knie oder Fuß ins Band. Sauber hochziehen ohne Schwung. ${ABSTEIGEN}`,
    parameter: [katalog('band')]
  },
  {
    id: 'active_hang', name: 'Aktives Hängen', kategorie: 'beide', messart: 'zeit',
    beschreibung: `An der Stange hängen, Schulterblätter leicht nach unten ziehen, Arme gestreckt. Rumpf ruhig, nicht schwingen. ${ABSTEIGEN}`
  },
  {
    id: 'dead_hang', name: 'Lockeres Hängen an der Stange', kategorie: 'beide', messart: 'zeit',
    beschreibung: `Entspannt an der Stange hängen, Füße gern auf einer Erhöhung leicht entlastet. Kann den Rücken entlasten – bei Ziehen ins Bein aufhören. ${ABSTEIGEN}`
  },
  {
    id: 'lock_off_oben', name: 'Lock-off oben halten', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `Mit beiden Armen hochziehen, Kinn über der Stange halten. Schultern unten, Rumpf fest. ${ABSTEIGEN}`
  },
  {
    id: 'lock_off_90', name: 'Lock-off 90° halten', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `Hochziehen und mit 90° im Ellbogen halten. Die schwerste Position – kurz und sauber. ${ABSTEIGEN}`
  },
  {
    id: 'hammer_curl', name: 'Hammer Curl', kategorie: 'bouldern', messart: 'gewicht_wdh',
    beschreibung: 'Aufrecht stehen, Daumen zeigen nach oben. Hanteln zur Schulter beugen, Ellbogen bleiben am Körper. Gut für Lock-offs und Ellbogen.'
  },
  {
    id: 'knieheben_hang', name: 'Knieheben im Hang', kategorie: 'bouldern', messart: 'wdh',
    beschreibung: `An der Stange hängen und die Knie kontrolliert bis zur Hüfthöhe heben. Becken nicht einrollen, nicht schwingen. Bei Rückenschmerz weglassen. ${ABSTEIGEN}`
  },
  {
    id: 'tuck_front_lever', name: 'Tuck Front Lever', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `Fortgeschritten. Im Hang Knie zur Brust, Rücken waagerecht, Arme gestreckt nach unten drücken. Nur wenn der Rücken stabil ist. ${ABSTEIGEN}`
  },

  // ── Gesundheit: Kraft für den unteren Rücken ───────────────
  // Rücken, die Last gewohnt sind, sind belastbarer. Mit leichten Varianten beginnen,
  // langsam steigern und schwere Varianten mit Physio abstimmen.
  {
    id: 'band_pull_through', name: 'Pull-Through mit Band', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Band hinter dir tief befestigen, zwischen den Beinen greifen. Aus der Hüfte nach vorn beugen und durch Po-Anspannen aufrichten. Sanfter Einstieg ins Hüftbeugen mit Widerstand.',
    parameter: [katalog('band')]
  },
  {
    id: 'kb_deadlift', name: 'Kettlebell-Kreuzheben', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: `Kettlebell zwischen den Füßen, aus der Hüfte beugen, Rücken neutral, Kettlebell nah am Körper hochziehen. Leicht anfangen, gern von einer Erhöhung. ${BRACING} Mit Physio abstimmen.`,
    parameter: [katalog('hoehe')]
  },
  {
    id: 'rdl_kurzhantel', name: 'Rumänisches Kreuzheben mit Kurzhanteln', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: `Hanteln vor den Oberschenkeln, Knie leicht gebeugt. Hüfte nach hinten schieben, bis die Rückseite der Beine zieht, dann aufrichten. Rücken bleibt gerade. ${BRACING}`
  },
  {
    id: 'rdl_einbeinig_kh', name: 'Einbeiniges Kreuzheben mit Kurzhantel', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: 'Hantel in der Hand gegenüber dem Standbein. Wie eine Wippe nach vorn neigen, Becken bleibt waagerecht. Gern mit Halt an der Wand.'
  },
  {
    id: 'rack_pull', name: 'Kreuzheben von Erhöhung (Rack Pull)', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: `Langhantel oder Trap Bar startet auf Kniehöhe (Blöcke, Rack). Kürzerer Weg, weniger Belastung als vom Boden. ${BRACING} Mit Physio abstimmen.`,
    parameter: [katalog('hoehe')]
  },
  {
    id: 'trap_bar_deadlift', name: 'Kreuzheben mit Trap Bar', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: `In der Sechskant-Stange stehen, Griffe seitlich. Mit neutralem Rücken aus den Beinen hochdrücken. Rückenfreundlichste Kreuzheben-Variante. ${BRACING} Erst nach Freigabe durch Physio.`
  },
  {
    id: 'kreuzheben_langhantel', name: 'Kreuzheben mit Langhantel', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: `Klassisches Kreuzheben vom Boden. Stange nah am Schienbein, Rücken neutral, Druck aus den Beinen. Technik zuerst, Gewicht später. Nie mit rundem Rücken. Erst nach Freigabe durch Physio.`
  },
  {
    id: 'kb_swing', name: 'Kettlebell Swing', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: 'Schwungvolles Hüftbeugen: Kettlebell zwischen den Beinen nach hinten, durch kräftiges Hüftstrecken nach vorn bis Brusthöhe. Kommt aus der Hüfte, nicht aus dem Rücken. Erst wenn Kreuzheben sicher sitzt.'
  },
  {
    id: 'rueckenstrecker_45', name: 'Rückenstrecker am 45°-Gerät', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Hüfte am Polster, Rücken bleibt neutral – die Bewegung kommt aus der Hüfte, nicht durch Einrollen. Oben nicht ins Hohlkreuz. Mit Physio abstimmen.',
    parameter: [katalog('gewicht')]
  },
  {
    id: 'farmers_walk', name: "Farmer's Walk", kategorie: 'beide', messart: 'zeit',
    beschreibung: `Schwere Hanteln oder Kettlebells in beiden Händen, aufrecht und ruhig gehen. Schultern unten. Kräftigt Rumpf und Griff. Gewichte von einer Erhöhung aufnehmen. ${BRACING}`,
    parameter: [katalog('gewicht')]
  },
  {
    id: 'goblet_carry', name: 'Goblet Carry', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: `Kettlebell vor der Brust halten und aufrecht gehen. Nicht nach hinten lehnen. ${BRACING}`,
    parameter: [katalog('gewicht')]
  },
  {
    id: 'goblet_squat', name: 'Goblet Squat', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: `Kettlebell vor der Brust, so tief in die Hocke wie der Rücken gerade bleibt. Knie folgen den Zehen. ${BRACING}`
  },
  {
    id: 'bulgarian_split_squat', name: 'Bulgarian Split Squat', kategorie: 'gesundheit', messart: 'gewicht_wdh',
    beschreibung: 'Hinterer Fuß auf einer Bank, vorderes Bein beugen, bis das hintere Knie fast den Boden berührt. Oberkörper aufrecht. Gern mit Halt.'
  },
  {
    id: 'step_down', name: 'Step-down vom Kasten', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Auf einem Kasten stehen, ein Bein langsam nach unten tippen und wieder hochkommen. Knie bleibt über dem Fuß, Becken waagerecht.',
    parameter: [katalog('hoehe')]
  },
  {
    id: 'ausfallschritt_seitlich', name: 'Seitlicher Ausfallschritt', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Großer Schritt zur Seite, in dieses Bein setzen, anderes Bein bleibt gestreckt. Oberkörper aufrecht. Gut für Hüfte und Adduktoren.'
  },
  {
    id: 'glute_bridge_halten', name: 'Glute Bridge halten', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Becken in die Brücke heben und oben halten. Po anspannen, kein Hohlkreuz.'
  },

  // ── Gesundheit: Rumpf, mehr ─────────────────────────────────
  {
    id: 'side_plank_wand', name: 'Seitstütz an der Wand (stehend)', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Seitlich zur Wand stehen, Unterarm an der Wand, Füße etwas weg. Körper gerade halten. Sanfter Einstieg in den Seitstütz.'
  },
  {
    id: 'dead_bug_gewicht', name: 'Dead Bug mit Gewicht', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: `Wie Dead Bug, dabei eine leichte Hantel oder Kettlebell mit gestreckten Armen über der Brust halten. Unterer Rücken bleibt am Boden. ${BRACING}`,
    parameter: [katalog('gewicht')]
  },
  {
    id: 'holzhacker_halbknie', name: 'Holzhacker im Halbkniestand', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: `Halbkniestand, Band schräg oben befestigt. Band diagonal vor dem Körper nach unten ziehen, Rumpf bleibt stabil und dreht nicht mit. ${BRACING}`,
    parameter: [katalog('band')]
  },
  {
    id: 'stir_the_pot', name: 'Stir the Pot (Plank auf Ball)', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: `Unterarme auf einem Gymnastikball, Körper im Plank. Mit den Unterarmen kleine Kreise rühren, Rumpf bleibt ruhig. ${BRACING}`
  },
  {
    id: 'rollout_knie', name: 'Rollout auf Knien', kategorie: 'beide', messart: 'wdh',
    beschreibung: `Kniend mit Bauchroller oder Ball nach vorn rollen, nur so weit wie kein Hohlkreuz entsteht, zurück. Starke Rumpfspannung fürs Klettern. ${BRACING}`
  },

  // ── Gesundheit: Ausdauer & Mobilität, mehr ─────────────────
  {
    id: 'schwimmen', name: 'Schwimmen (Rücken oder Kraul)', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Ruhig schwimmen. Brustschwimmen mit Kopf über Wasser eher meiden (Hohlkreuz). Zeit in Sekunden.'
  },
  {
    id: 'radfahren', name: 'Radfahren oder Ergometer', kategorie: 'gesundheit', messart: 'zeit',
    beschreibung: 'Locker treten, aufrechte Sitzposition. Zeit in Sekunden.'
  },
  {
    id: 'thread_the_needle', name: 'Thread the Needle (BWS-Rotation)', kategorie: 'gesundheit', messart: 'wdh',
    beschreibung: 'Vierfüßlerstand, einen Arm unter dem Körper durchfädeln, dann nach oben aufdrehen. Bewegung aus dem oberen Rücken, Becken bleibt ruhig.'
  },
  {
    id: 'echse', name: 'Echsen-Dehnung (Lizard)', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Tiefer Ausfallschritt, beide Hände innen neben dem vorderen Fuß. Hüfte sinken lassen. Öffnet Hüfte für hohe Tritte.'
  },
  {
    id: 'taube', name: 'Taube (Hüftdehnung)', kategorie: 'beide', messart: 'zeit',
    beschreibung: 'Vorderes Bein angewinkelt vor dem Körper, hinteres gestreckt. Oberkörper aufrecht oder auf die Unterarme. Gern mit Kissen unter der Hüfte.'
  },
  {
    id: 'schulter_dislocates', name: 'Schulterkreisen mit Band', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Band weit greifen, mit gestreckten Armen langsam über den Kopf nach hinten und zurück führen. Kein Hohlkreuz.',
    parameter: [katalog('band')]
  },

  // ── Ausgleich: Drücken & Schulter, mehr ─────────────────────
  {
    id: 'wand_liegestuetz', name: 'Liegestütz an der Wand', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Hände an der Wand, Körper gerade, Brust zur Wand und zurück. Sanftester Einstieg ins Drücken.'
  },
  {
    id: 'pike_push_up', name: 'Pike Push-up', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Po hoch (umgekehrtes V), Kopf zwischen den Händen Richtung Boden senken und hochdrücken. Kräftigt die Schultern als Ausgleich zum Ziehen.'
  },
  {
    id: 'dips_barren', name: 'Dips am Barren', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Am Barren stützen, nur so tief, wie die Schultern sich gut anfühlen. Schultern unten, Oberkörper leicht nach vorn. Mit Band erleichtern möglich.',
    parameter: [katalog('gewicht')]
  },
  {
    id: 'kb_bottom_up_press', name: 'Bottom-up Press mit Kettlebell', kategorie: 'beide', messart: 'gewicht_wdh',
    beschreibung: 'Kettlebell kopfüber (Boden nach oben) halten und kontrolliert über den Kopf drücken. Trainiert Schulterstabilität und Griff. Leicht anfangen.'
  },
  {
    id: 'reverse_fly', name: 'Reverse Fly auf der Schrägbank', kategorie: 'beide', messart: 'gewicht_wdh',
    beschreibung: 'Brust auf einer schrägen Bank, leichte Hanteln mit fast gestreckten Armen seitlich anheben. Schulterblätter zusammen. Für den oberen Rücken.'
  },

  // ── Bouldern: mehr Zug & Finger ─────────────────────────────
  {
    id: 'klimmzug_gewicht', name: 'Klimmzug mit Zusatzgewicht', kategorie: 'bouldern', messart: 'gewicht_wdh',
    beschreibung: `Mit Gewichtsweste oder Gurt. Wenige saubere Wiederholungen, lange Pausen. ${ABSTEIGEN}`
  },
  {
    id: 'typewriter', name: 'Typewriter Pull-ups', kategorie: 'bouldern', messart: 'wdh',
    beschreibung: `Weit greifen, hochziehen und oben seitlich von einer Hand zur anderen verschieben. Sehr anspruchsvoll, gut für einarmige Kraft. ${ABSTEIGEN}`
  },
  {
    id: 'archer_pullup', name: 'Archer Pull-ups', kategorie: 'bouldern', messart: 'wdh',
    beschreibung: `Weiter Griff, zu einer Seite hochziehen, der andere Arm bleibt fast gestreckt. Vorstufe zum einarmigen Klimmzug. ${ABSTEIGEN}`
  },
  {
    id: 'einarmig_haengen', name: 'Einarmiges Hängen mit Entlastung', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `An einer Hand hängen, andere Hand hält eine Bandschlaufe oder Füße entlasten. Schulter aktiv. ${ABSTEIGEN}`,
    parameter: [katalog('entlastung'), katalog('griff')]
  },
  {
    id: 'pinch_haengen', name: 'Pinch-Hängen am Hangboard', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: `An Zangengriffen hängen, Füße gern entlastet. Daumen drückt aktiv dagegen. ${ABSTEIGEN}`,
    parameter: [breite, katalog('entlastung')]
  },
  {
    id: 'einarmig_block', name: 'Einarmiges Heben am Block', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: 'Griffblock mit Gewicht einarmig seitlich neben dem Körper anheben und halten, aufrecht stehen. Block auf einer Erhöhung abstellen.',
    parameter: [katalog('gewicht'), katalog('leiste'), katalog('griff')]
  },
  {
    id: 'wrist_curl', name: 'Handgelenk-Curl (Beuger)', kategorie: 'beide', messart: 'gewicht_wdh',
    beschreibung: 'Unterarm auf dem Oberschenkel, Handfläche nach oben, Handgelenk mit leichter Hantel heben und senken.'
  },
  {
    id: 'scapula_dips', name: 'Scapula Dips', kategorie: 'beide', messart: 'wdh',
    beschreibung: 'Im Stütz am Barren mit gestreckten Armen nur die Schultern senken und hochdrücken. Für stabile Schulterblätter beim Mantlen.'
  },

  // ── Bouldern: an der Wand ──────────────────────────────────
  {
    id: 'quergang', name: 'Quergang (Traversieren)', kategorie: 'bouldern', messart: 'zeit',
    beschreibung: 'Locker in Bodennähe an der Wand entlangklettern. Saubere Tritte, ruhige Bewegungen. Herunter steigen statt springen.'
  },
  {
    id: 'boulder_leicht', name: 'Leichter Boulder', kategorie: 'bouldern', messart: 'routen',
    beschreibung: 'Leichte Boulder deutlich unter deinem Niveau, ohne dynamische Züge. Immer abklettern oder kontrolliert absteigen – nicht abspringen.'
  }
];
