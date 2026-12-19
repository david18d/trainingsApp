// Intensität der vorgegebenen Übungen: 1 = sehr sanft … 5 = sehr anstrengend.
// Grobe Einschätzung der Gesamtbelastung (Rücken, Finger, Kraft). Pro Übung in der App änderbar.
import type { Intensitaet } from './types';

export const SEED_INTENSITAET: Record<string, Intensitaet> = {
  // Trainingsplan
  mcgill_curl_up: 2, side_plank_knie: 2, side_plank: 3, bird_dog: 2, bird_dog_last: 3,
  glute_bridge: 2, glute_bridge_einbeinig: 3, clamshell: 2, dead_bug: 2, pallof_press: 2,
  suitcase_carry: 3, split_squat: 3, goblet_squat_bank: 3, seitliches_gehen: 2, wadenheben: 1,
  wadenheben_einbeinig: 2, ring_rows: 3, lat_zug_band: 2, klimmzug: 4, schulterblatt_klimmzug: 3,
  aussenrotation_band: 1, y_raises_band: 2, rudern_band: 2, haengen_griffbrett: 3, hangboard_frei: 4,
  loading_pin_erhoeht: 3, loading_pin_boden: 4, reverse_wrist_curl: 2, liegestuetz: 2,
  liegestuetz_boden: 3, ring_liegestuetz: 4, toprope_route: 4,
  // Rumpf & Rücken
  katze_kuh: 1, beckenkippen: 1, bracing_liegend: 1, plank_knie: 2, plank: 3, bear_hold: 2,
  pallof_hold: 2, glute_bridge_marsch: 3, hip_thrust: 3, hip_hinge_stab: 1, einbeinig_hinge: 2,
  sphinx: 1, nervengleiten: 1, open_book: 1, bws_rolle: 1, spaziergang: 1,
  side_plank_wand: 1, dead_bug_gewicht: 3, holzhacker_halbknie: 3, stir_the_pot: 4, rollout_knie: 4,
  // Kraft unterer Rücken
  band_pull_through: 2, kb_deadlift: 3, rdl_kurzhantel: 4, rdl_einbeinig_kh: 3, rack_pull: 4,
  trap_bar_deadlift: 5, kreuzheben_langhantel: 5, kb_swing: 4, rueckenstrecker_45: 3,
  farmers_walk: 3, goblet_carry: 3,
  // Hüfte & Beine
  fire_hydrant: 2, beinheben_seitlich: 1, monster_walk: 2, step_up: 3, box_squat: 2,
  ausfallschritt_rueck: 3, wandsitzen: 3, einbeinstand: 1, copenhagen_knie: 3,
  goblet_squat: 3, bulgarian_split_squat: 4, step_down: 2, ausfallschritt_seitlich: 3, glute_bridge_halten: 2,
  // Ausdauer, Dehnen & Mobilität
  schwimmen: 2, radfahren: 2, hueftbeuger_dehnung: 1, gesaess_dehnung: 1, waden_dehnung: 1,
  frosch_dehnung: 2, hueft_90_90: 1, adduktoren_dehnung: 2, tiefe_hocke: 2, brust_dehnung: 1,
  lat_dehnung: 1, unterarm_dehnung: 1, thread_the_needle: 1, echse: 2, taube: 2, schulter_dislocates: 1,
  // Schulter & Drücken
  face_pull: 2, band_pull_apart: 1, ytw_schraegbank: 2, aussenrotation_seitlage: 1, wall_slide: 1,
  push_up_plus: 2, floor_press: 3, schulterdruecken_sitzend: 3, trizeps_band: 2, kh_rudern_einarmig: 3,
  wand_liegestuetz: 1, pike_push_up: 4, dips_barren: 4, kb_bottom_up_press: 3, reverse_fly: 2,
  // Finger & Unterarm
  repeaters: 4, max_hangs: 5, min_edge: 5, density_hangs: 4, sloper_hang: 3, pinch_block: 3,
  plate_pinch: 3, finger_curls: 2, wrist_roller: 2, unterarm_rotation: 1, fingerstrecker_band: 1,
  reiseimer: 1, wrist_curl: 2, pinch_haengen: 4, einarmig_block: 4,
  // Zug & Körperspannung
  klimmzug_band: 3, active_hang: 2, dead_hang: 2, lock_off_oben: 4, lock_off_90: 4, hammer_curl: 2,
  knieheben_hang: 4, tuck_front_lever: 5, klimmzug_gewicht: 5, typewriter: 5, archer_pullup: 5,
  einarmig_haengen: 5, scapula_dips: 3,
  // An der Wand
  quergang: 2, boulder_leicht: 4
};
