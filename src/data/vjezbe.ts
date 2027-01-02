import type { Kategorija, Misic, Oprema, OpremaVjezbe, Problem, Vjezba, Zglob } from '../types';
import { RANG_KAO } from './rangVarijanti';
import { DODATNE } from './vjezbe-dodatne';
import { prevedi } from '../lib/jezik';

/**
 * Built-in exercises.
 *
 * `faktor` converts this exercise's estimated 1RM (or reps / seconds) into the
 * equivalent of its `standard` lift, so a dumbbell press can move the bench rank.
 * The factors are rough training-floor ratios meant to be calibrated with real data.
 *
 * Ids are stored in users' data (sets, plans, swaps), so an id is never renamed. An exercise that leaves the library
 * moves to UKINUTE, so old workouts keep its name.
 */
export const VJEZBE: Vjezba[] = [
  // Chest: barbell and dumbbell presses
  { id: 'bench', naziv: 'Bench Press (Barbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], oprez: ['zapesce', 'lakat'], standard: 'bench', faktor: 1 },
  { id: 'bench_kosi', naziv: 'Incline Bench Press (Barbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps'], tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], oprez: ['zapesce'], standard: 'bench', faktor: 1.18 },
  { id: 'decline_bench_press', naziv: 'Decline Bench Press (Barbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['rame', 'zapesce'], standard: null, faktor: 1 },
  { id: 'floor_press', naziv: 'Floor Press (Barbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['lakat', 'zapesce'], standard: null, faktor: 1 },
  { id: 'bucice_ravna', naziv: 'Bench Press (Dumbbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], standard: 'bench', faktor: 2.5, poRuci: true },
  { id: 'bucice_kosa', naziv: 'Incline Bench Press (Dumbbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], standard: 'bench', faktor: 2.8, poRuci: true },
  { id: 'decline_bench_press_dumbbell', naziv: 'Decline Bench Press (Dumbbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1, poRuci: true },
  { id: 'neutral_grip_bench_press_dumbbell', naziv: 'Neutral-Grip Bench Press (Dumbbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, poRuci: true },
  { id: 'floor_press_dumbbell', naziv: 'Floor Press (Dumbbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['lakat'], standard: null, faktor: 1, poRuci: true },
  { id: 'hex_press', naziv: 'Hex Press (Dumbbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['lakat'], standard: null, faktor: 1, poRuci: true },

  // Chest: Smith machine, machines and cables
  { id: 'smith_kosi', naziv: 'Incline Press (Smith Machine)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: 'bench', faktor: 1.2 },
  { id: 'bench_press_smith', naziv: 'Bench Press (Smith Machine)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame', 'zapesce'], standard: null, faktor: 1 },
  { id: 'sprava_prsa', naziv: 'Chest Press (Machine)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: 'bench', faktor: 1.05 },
  { id: 'incline_chest_press_machine', naziv: 'Incline Chest Press (Machine)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'iso_lateral_chest_press', naziv: 'Iso-Lateral Chest Press (Hammer Strength)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1 },
  { id: 'iso_lateral_incline_press', naziv: 'Iso-Lateral Incline Press (Hammer Strength)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'iso_lateral_decline_press', naziv: 'Iso-Lateral Decline Press (Hammer Strength)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1 },
  { id: 'cable_chest_press', naziv: 'Chest Press (Cable)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'band_chest_press', naziv: 'Chest Press (Band)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1 },

  // Chest: flyes
  { id: 'letenje_sprava', naziv: 'Pec Deck Fly (Machine)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'letenje_kabel', naziv: 'Chest Fly (Cable)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: ['rame'], raspon: [12, 15], standard: null, faktor: 1 },
  { id: 'low_to_high_cable_fly', naziv: 'Low-to-High Chest Fly (Cable)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'high_to_low_cable_fly', naziv: 'High-to-Low Chest Fly (Cable)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'incline_cable_fly', naziv: 'Incline Chest Fly (Cable)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'chest_fly_dumbbell', naziv: 'Chest Fly (Dumbbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'incline_chest_fly_dumbbell', naziv: 'Incline Chest Fly (Dumbbell)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'svend_press', naziv: 'Svend Press (Plate)', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps'], tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1 },

  // Chest: push-ups and dips
  { id: 'sklekovi', naziv: 'Push-Up', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['zapesce', 'rame'], standard: null, faktor: 1 },
  { id: 'knee_push_up', naziv: 'Knee Push-Up', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['zapesce'], standard: null, faktor: 1 },
  { id: 'incline_push_up', naziv: 'Incline Push-Up', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['zapesce'], standard: null, faktor: 1 },
  { id: 'decline_push_up', naziv: 'Decline Push-Up', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['zapesce', 'rame'], standard: null, faktor: 1 },
  { id: 'wide_push_up', naziv: 'Wide Push-Up', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['zapesce', 'rame'], standard: null, faktor: 1 },
  { id: 'archer_push_up', naziv: 'Archer Push-Up', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['zapesce', 'rame', 'lakat'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'clap_push_up', naziv: 'Clap Push-Up', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['zapesce'], oprez: ['rame', 'lakat'], standard: null, faktor: 1 },
  { id: 'pseudo_planche_push_up', naziv: 'Pseudo Planche Push-Up', kategorija: 'potisak', misic: 'prsa', sporedni: ['prednje_rame', 'triceps', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['zapesce'], oprez: ['rame', 'lakat'], standard: null, faktor: 1 },
  { id: 'weighted_push_up', naziv: 'Push-Up (Weighted)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame', 'trbuh'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['zapesce', 'rame'], standard: null, faktor: 1 },
  { id: 'propadanja', naziv: 'Chest Dip', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'ponavljanja', oprema: 'sprava', opterecuje: ['rame', 'lakat'], oprez: ['zapesce'], pomoc: true, standard: null, faktor: 1 },
  { id: 'weighted_chest_dip', naziv: 'Chest Dip (Weighted)', kategorija: 'potisak', misic: 'prsa', sporedni: ['triceps', 'prednje_rame'], tip: 'kg', oprema: 'sipka_zgibovi', opterecuje: ['rame', 'lakat'], oprez: ['zapesce'], standard: null, faktor: 1 },

  // Back: pull-ups and chin-ups
  { id: 'zgibovi', naziv: 'Pull-Up', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame', 'lakat'], pomoc: true, standard: 'pullups', faktor: 1 },
  { id: 'wide_grip_pull_up', naziv: 'Wide-Grip Pull-Up', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'biceps', 'straznje_rame', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: ['rame'], oprez: ['lakat'], pomoc: true, standard: 'pullups', faktor: 1 },
  { id: 'neutral_grip_pull_up', naziv: 'Neutral-Grip Pull-Up', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame', 'lakat'], pomoc: true, standard: 'pullups', faktor: 0.95 },
  { id: 'chin_up', naziv: 'Chin-Up', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: ['lakat'], oprez: ['rame', 'zapesce'], pomoc: true, standard: 'pullups', faktor: 0.9 },
  { id: 'weighted_pull_up', naziv: 'Pull-Up (Weighted)', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja', 'podlaktice'], tip: 'kg', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame', 'lakat'], standard: null, faktor: 1 },
  { id: 'weighted_chin_up', naziv: 'Chin-Up (Weighted)', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja', 'podlaktice'], tip: 'kg', oprema: 'sipka_zgibovi', opterecuje: ['lakat'], oprez: ['rame', 'zapesce'], standard: null, faktor: 1 },
  { id: 'negative_pull_up', naziv: 'Negative Pull-Up', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame', 'lakat'], standard: null, faktor: 1 },
  { id: 'scapular_pull_up', naziv: 'Scapular Pull-Up', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'muscle_up', naziv: 'Muscle-Up', kategorija: 'vuca', misic: 'lats', sporedni: ['triceps', 'biceps', 'prsa', 'gornja_ledja'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: ['rame', 'lakat'], oprez: ['zapesce'], standard: null, faktor: 1 },

  // Back: pulldowns and straight-arm work
  { id: 'lat_pull', naziv: 'Lat Pulldown (Cable)', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja', 'straznje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], standard: 'row', faktor: 1.05 },
  { id: 'wide_grip_lat_pulldown', naziv: 'Wide-Grip Lat Pulldown (Cable)', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'biceps', 'straznje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'close_grip_lat_pulldown', naziv: 'Close-Grip Lat Pulldown (Cable)', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja'], tip: 'kg', oprema: 'kabel', opterecuje: [], standard: null, faktor: 1 },
  { id: 'reverse_grip_lat_pulldown', naziv: 'Reverse-Grip Lat Pulldown (Cable)', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['lakat'], standard: null, faktor: 1 },
  { id: 'single_arm_lat_pulldown', naziv: 'Single-Arm Lat Pulldown (Cable)', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja'], tip: 'kg', oprema: 'kabel', opterecuje: [], jednostrano: true, standard: null, faktor: 1 },
  { id: 'iso_lateral_pulldown', naziv: 'Iso-Lateral Pulldown (Hammer Strength)', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1 },
  { id: 'iso_lateral_high_row', naziv: 'Iso-Lateral High Row (Hammer Strength)', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'biceps', 'straznje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1 },
  { id: 'band_lat_pulldown', naziv: 'Lat Pulldown (Band)', kategorija: 'vuca', misic: 'lats', sporedni: ['biceps', 'gornja_ledja'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1 },
  { id: 'straight_arm_pulldown', naziv: 'Straight-Arm Pulldown (Cable)', kategorija: 'vuca', misic: 'lats', sporedni: ['triceps', 'straznje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'pullover_dumbbell', naziv: 'Pullover (Dumbbell)', kategorija: 'vuca', misic: 'lats', sporedni: ['prsa', 'triceps'], tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'pullover_machine', naziv: 'Pullover (Machine)', kategorija: 'vuca', misic: 'lats', sporedni: ['triceps', 'prsa'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },

  // Back: rows
  { id: 'veslanje_sipka', naziv: 'Bent Over Row (Barbell)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'biceps', 'straznje_rame', 'donja_ledja'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'row', faktor: 1 },
  { id: 'pendlay_row', naziv: 'Pendlay Row (Barbell)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'straznje_rame', 'biceps', 'donja_ledja'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'row', faktor: 1 },
  { id: 'reverse_grip_barbell_row', naziv: 'Reverse-Grip Bent Over Row (Barbell)', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'biceps', 'donja_ledja'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], oprez: ['lakat', 'zapesce'], standard: null, faktor: 1 },
  { id: 't_bar_row', naziv: 'T-Bar Row', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'biceps', 'straznje_rame', 'donja_ledja'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: null, faktor: 1 },
  { id: 'meadows_row', naziv: 'Meadows Row', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'straznje_rame', 'biceps', 'podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['ledja'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'seal_row', naziv: 'Seal Row (Barbell)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'straznje_rame', 'biceps'], tip: 'kg', oprema: 'sipka', opterecuje: [], standard: null, faktor: 1 },
  { id: 'bent_over_row_smith', naziv: 'Bent Over Row (Smith Machine)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'biceps', 'straznje_rame', 'donja_ledja'], tip: 'kg', oprema: 'sprava', opterecuje: ['ledja'], standard: null, faktor: 1 },
  { id: 'veslanje_bucica', naziv: 'One-Arm Row (Dumbbell)', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'biceps', 'straznje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], jednostrano: true, standard: 'row', faktor: 1.75, poRuci: true },
  { id: 'bent_over_row_dumbbell', naziv: 'Bent Over Row (Dumbbell)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'biceps', 'straznje_rame', 'donja_ledja'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, poRuci: true },
  { id: 'chest_supported_row_dumbbell', naziv: 'Chest-Supported Row (Dumbbell)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'straznje_rame', 'biceps'], tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, poRuci: true },
  { id: 'renegade_row', naziv: 'Renegade Row (Dumbbell)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'trbuh', 'biceps', 'kosi'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['zapesce', 'ledja'], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'kettlebell_row', naziv: 'One-Arm Row (Kettlebell)', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'biceps', 'straznje_rame'], tip: 'kg', oprema: 'kettlebell', opterecuje: [], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'veslanje_kabel', naziv: 'Seated Row (Cable)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'biceps', 'straznje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], standard: 'row', faktor: 0.9 },
  { id: 'wide_grip_cable_row', naziv: 'Wide-Grip Seated Row (Cable)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['straznje_rame', 'lats', 'biceps'], tip: 'kg', oprema: 'kabel', opterecuje: [], standard: null, faktor: 1 },
  { id: 'single_arm_cable_row', naziv: 'Single-Arm Seated Row (Cable)', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'biceps', 'straznje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], jednostrano: true, standard: null, faktor: 1 },
  { id: 'high_cable_row', naziv: 'High Row (Cable)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['straznje_rame', 'lats', 'biceps'], tip: 'kg', oprema: 'kabel', opterecuje: [], standard: null, faktor: 1 },
  { id: 'veslanje_oslonac', naziv: 'Chest-Supported Row (Machine)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'straznje_rame', 'biceps'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: 'row', faktor: 0.9 },
  { id: 'chest_supported_t_bar_row', naziv: 'Chest-Supported T-Bar Row', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'straznje_rame', 'biceps'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1 },
  { id: 'iso_lateral_row', naziv: 'Iso-Lateral Row (Hammer Strength)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'biceps', 'straznje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1 },
  { id: 'iso_lateral_low_row', naziv: 'Iso-Lateral Low Row (Hammer Strength)', kategorija: 'vuca', misic: 'lats', sporedni: ['gornja_ledja', 'biceps'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1 },
  { id: 'australsko', naziv: 'Inverted Row', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'biceps', 'straznje_rame', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'band_row', naziv: 'Row (Band)', kategorija: 'vuca', misic: 'gornja_ledja', sporedni: ['lats', 'biceps', 'straznje_rame'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1 },

  // Back: traps
  { id: 'shrug_barbell', naziv: 'Shrug (Barbell)', kategorija: 'vuca', misic: 'trapez', sporedni: ['podlaktice', 'gornja_ledja'], tip: 'kg', oprema: 'sipka', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'shrug_dumbbell', naziv: 'Shrug (Dumbbell)', kategorija: 'vuca', misic: 'trapez', sporedni: ['podlaktice', 'gornja_ledja'], tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'shrug_machine', naziv: 'Shrug (Machine)', kategorija: 'vuca', misic: 'trapez', sporedni: ['gornja_ledja', 'podlaktice'], tip: 'kg', oprema: 'sprava', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'shrug_smith', naziv: 'Shrug (Smith Machine)', kategorija: 'vuca', misic: 'trapez', sporedni: ['podlaktice', 'gornja_ledja'], tip: 'kg', oprema: 'sprava', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1 },

  // Shoulders: overhead presses
  { id: 'vojnicki', naziv: 'Overhead Press (Barbell)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame', 'trapez', 'trbuh'], tip: 'kg', oprema: 'sipka', opterecuje: ['rame', 'ledja'], oprez: ['zapesce'], standard: 'ohp', faktor: 1 },
  { id: 'seated_overhead_press', naziv: 'Seated Overhead Press (Barbell)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame', 'trapez'], tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], oprez: ['zapesce'], standard: 'ohp', faktor: 1.05 },
  { id: 'push_press', naziv: 'Push Press (Barbell)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'kvadriceps', 'bocno_rame', 'trapez'], tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], oprez: ['ledja', 'koljeno', 'zapesce'], standard: null, faktor: 1 },
  { id: 'bucice_iznad', naziv: 'Shoulder Press (Dumbbell)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame', 'trapez'], tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], standard: 'ohp', faktor: 1.96, poRuci: true },
  { id: 'single_arm_shoulder_press_dumbbell', naziv: 'Single-Arm Shoulder Press (Dumbbell)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame', 'kosi'], tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'arnold', naziv: 'Arnold Press (Dumbbell)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['bocno_rame', 'triceps'], tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], standard: 'ohp', faktor: 2.6, poRuci: true },
  { id: 'potisak_iznad_sprava', naziv: 'Shoulder Press (Machine)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'shoulder_press_smith', naziv: 'Shoulder Press (Smith Machine)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'iso_lateral_shoulder_press', naziv: 'Iso-Lateral Shoulder Press (Hammer Strength)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'landmine', naziv: 'Landmine Press', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['prsa', 'triceps', 'trbuh'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'band_overhead_press', naziv: 'Overhead Press (Band)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'pike_sklek', naziv: 'Pike Push-Up', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'prsa', 'bocno_rame'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['rame', 'zapesce'], standard: null, faktor: 1 },
  { id: 'handstand_push_up', naziv: 'Handstand Push-Up', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame', 'trapez', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['rame', 'zapesce'], oprez: ['lakat'], standard: null, faktor: 1 },
  { id: 'wall_handstand_hold', naziv: 'Wall Handstand Hold', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'trapez', 'trbuh'], tip: 'vrijeme', oprema: 'bez', opterecuje: ['zapesce'], oprez: ['rame'], standard: null, faktor: 1 },

  // Shoulders: front raises
  { id: 'front_raise_dumbbell', naziv: 'Front Raise (Dumbbell)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['prsa', 'bocno_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'front_raise_barbell', naziv: 'Front Raise (Barbell)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['prsa', 'bocno_rame'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'front_raise_cable', naziv: 'Front Raise (Cable)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['prsa', 'bocno_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'front_raise_plate', naziv: 'Front Raise (Plate)', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['prsa', 'bocno_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },

  // Shoulders: side delts
  { id: 'lateralno', naziv: 'Lateral Raise (Dumbbell)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'prednje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], raspon: [12, 20], standard: null, faktor: 1, poRuci: true },
  { id: 'lean_away_lateral_raise', naziv: 'Lean-Away Lateral Raise (Dumbbell)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'prednje_rame'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'lateralno_kabel', naziv: 'Lateral Raise (Cable)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'prednje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1, raspon: [12, 20], jednostrano: true },
  { id: 'cable_y_raise', naziv: 'Y-Raise (Cable)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'straznje_rame'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'lateralno_sprava', naziv: 'Lateral Raise (Machine)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'prednje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1, raspon: [12, 20] },
  { id: 'band_lateral_raise', naziv: 'Lateral Raise (Band)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'prednje_rame'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], oprez: ['rame'], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'upright_row_barbell', naziv: 'Upright Row (Barbell)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'prednje_rame', 'biceps'], tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], oprez: ['zapesce'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'upright_row_dumbbell', naziv: 'Upright Row (Dumbbell)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'prednje_rame', 'biceps'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'upright_row_cable', naziv: 'Upright Row (Cable)', kategorija: 'iznad', misic: 'bocno_rame', sporedni: ['trapez', 'prednje_rame', 'biceps'], tip: 'kg', oprema: 'kabel', opterecuje: ['rame'], oprez: ['zapesce'], raspon: [10, 15], standard: null, faktor: 1 },

  // Shoulders: rear delts and rotator cuff
  { id: 'face_pull', naziv: 'Face Pull (Cable)', kategorija: 'vuca', misic: 'straznje_rame', sporedni: ['gornja_ledja', 'trapez'], tip: 'kg', oprema: 'kabel', opterecuje: [], raspon: [15, 20], standard: null, faktor: 1 },
  { id: 'band_face_pull', naziv: 'Face Pull (Band)', kategorija: 'vuca', misic: 'straznje_rame', sporedni: ['gornja_ledja', 'trapez'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], raspon: [15, 20], standard: null, faktor: 1 },
  { id: 'obrnuto_razvlacenje', naziv: 'Reverse Fly (Cable)', kategorija: 'vuca', misic: 'straznje_rame', sporedni: ['gornja_ledja'], tip: 'kg', oprema: 'kabel', opterecuje: [], standard: null, faktor: 1, raspon: [12, 15] },
  { id: 'single_arm_reverse_fly_cable', naziv: 'Single-Arm Reverse Fly (Cable)', kategorija: 'vuca', misic: 'straznje_rame', sporedni: ['gornja_ledja'], tip: 'kg', oprema: 'kabel', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },
  { id: 'reverse_pec_deck', naziv: 'Reverse Pec Deck (Machine)', kategorija: 'vuca', misic: 'straznje_rame', sporedni: ['gornja_ledja'], tip: 'kg', oprema: 'sprava', opterecuje: [], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'reverse_fly_dumbbell', naziv: 'Reverse Fly (Dumbbell)', kategorija: 'vuca', misic: 'straznje_rame', sporedni: ['gornja_ledja'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja'], raspon: [12, 20], standard: null, faktor: 1, poRuci: true },
  { id: 'chest_supported_reverse_fly', naziv: 'Chest-Supported Reverse Fly (Dumbbell)', kategorija: 'vuca', misic: 'straznje_rame', sporedni: ['gornja_ledja'], tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [12, 20], standard: null, faktor: 1, poRuci: true },
  { id: 'band_pull_apart', naziv: 'Band Pull-Apart', kategorija: 'vuca', misic: 'straznje_rame', sporedni: ['gornja_ledja'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'external_rotation_cable', naziv: 'External Rotation (Cable)', kategorija: 'ostalo', misic: 'straznje_rame', sporedni: [], tip: 'kg', oprema: 'kabel', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },
  { id: 'external_rotation_dumbbell', naziv: 'Side-Lying External Rotation (Dumbbell)', kategorija: 'ostalo', misic: 'straznje_rame', sporedni: [], tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'external_rotation_band', naziv: 'External Rotation (Band)', kategorija: 'ostalo', misic: 'straznje_rame', sporedni: [], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },

  // Arms: biceps
  { id: 'biceps', naziv: 'Biceps Curl (Dumbbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], oprez: ['zapesce'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'barbell_curl', naziv: 'Biceps Curl (Barbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: ['lakat'], oprez: ['zapesce'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'ez_bar_curl', naziv: 'Biceps Curl (EZ Bar)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'cable_curl', naziv: 'Biceps Curl (Cable)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'band_curl', naziv: 'Biceps Curl (Band)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'biceps_kosa', naziv: 'Incline Curl (Dumbbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], standard: null, faktor: 1, poRuci: true, raspon: [8, 12] },
  { id: 'pregib_sprava', naziv: 'Preacher Curl (Machine)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['lakat'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'preacher_curl_ez', naziv: 'Preacher Curl (EZ Bar)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'preacher_curl_dumbbell', naziv: 'Preacher Curl (Dumbbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'spider_curl', naziv: 'Spider Curl (Dumbbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'concentration_curl', naziv: 'Concentration Curl (Dumbbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [10, 15], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'bayesian_curl', naziv: 'Bayesian Curl (Cable)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], raspon: [10, 15], jednostrano: true, standard: null, faktor: 1 },
  { id: 'overhead_cable_curl', naziv: 'Overhead Curl (Cable)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'drag_curl', naziv: 'Drag Curl (Barbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['zapesce'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'cekic', naziv: 'Hammer Curl (Dumbbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'cross_body_hammer_curl', naziv: 'Cross-Body Hammer Curl (Dumbbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'rope_hammer_curl', naziv: 'Rope Hammer Curl (Cable)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'kabel', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'zottman_curl', naziv: 'Zottman Curl (Dumbbell)', kategorija: 'ostalo', misic: 'biceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['zapesce'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },

  // Arms: triceps
  { id: 'triceps_kabel', naziv: 'Triceps Pushdown (Cable)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'kabel', opterecuje: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'rope_pushdown', naziv: 'Triceps Rope Pushdown (Cable)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'reverse_grip_pushdown', naziv: 'Reverse-Grip Triceps Pushdown (Cable)', kategorija: 'ostalo', misic: 'triceps', sporedni: ['podlaktice'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['lakat', 'zapesce'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'single_arm_pushdown', naziv: 'Single-Arm Triceps Pushdown (Cable)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], jednostrano: true, standard: null, faktor: 1 },
  { id: 'band_pushdown', naziv: 'Triceps Pushdown (Band)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'triceps_iznad_kabel', naziv: 'Overhead Triceps Extension (Cable)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'kabel', opterecuje: ['lakat'], oprez: ['rame'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'triceps_iznad', naziv: 'Overhead Triceps Extension (Dumbbell)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'overhead_triceps_extension_ez', naziv: 'Overhead Triceps Extension (EZ Bar)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'sipka', opterecuje: ['lakat'], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'skull_crusher_ez', naziv: 'Skull Crusher (EZ Bar)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'sipka', opterecuje: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'skull_crusher_dumbbell', naziv: 'Skull Crusher (Dumbbell)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'triceps_extension_machine', naziv: 'Triceps Extension (Machine)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'kickback_dumbbell', naziv: 'Triceps Kickback (Dumbbell)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'kickback_cable', naziv: 'Triceps Kickback (Cable)', kategorija: 'ostalo', misic: 'triceps', sporedni: [], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['lakat'], raspon: [10, 15], jednostrano: true, standard: null, faktor: 1 },
  { id: 'jm_press', naziv: 'JM Press (Barbell)', kategorija: 'ostalo', misic: 'triceps', sporedni: ['prsa', 'prednje_rame'], tip: 'kg', oprema: 'sipka', opterecuje: ['lakat'], oprez: ['zapesce'], standard: null, faktor: 1 },
  { id: 'close_grip_bench', naziv: 'Close-Grip Bench Press (Barbell)', kategorija: 'potisak', misic: 'triceps', sporedni: ['prsa', 'prednje_rame'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['rame', 'lakat', 'zapesce'], standard: 'bench', faktor: 1.1 },
  { id: 'close_grip_bench_smith', naziv: 'Close-Grip Bench Press (Smith Machine)', kategorija: 'potisak', misic: 'triceps', sporedni: ['prsa', 'prednje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['lakat', 'zapesce'], standard: null, faktor: 1 },
  { id: 'triceps_dip', naziv: 'Triceps Dip', kategorija: 'potisak', misic: 'triceps', sporedni: ['prsa', 'prednje_rame'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: ['rame', 'lakat'], oprez: ['zapesce'], pomoc: true, standard: null, faktor: 1 },
  { id: 'seated_dip_machine', naziv: 'Seated Dip (Machine)', kategorija: 'ostalo', misic: 'triceps', sporedni: ['prsa', 'prednje_rame'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame', 'lakat'], standard: null, faktor: 1 },
  { id: 'bench_dip', naziv: 'Bench Dip', kategorija: 'ostalo', misic: 'triceps', sporedni: ['prednje_rame', 'prsa'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['rame'], oprez: ['lakat', 'zapesce'], standard: null, faktor: 1 },
  { id: 'dijamant_sklek', naziv: 'Diamond Push-Up', kategorija: 'ostalo', misic: 'triceps', sporedni: ['prsa', 'prednje_rame', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['lakat', 'zapesce'], standard: null, faktor: 1 },

  // Arms: forearms, grip and carries
  { id: 'wrist_curl_dumbbell', naziv: 'Wrist Curl (Dumbbell)', kategorija: 'ostalo', misic: 'podlaktice', sporedni: [], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['zapesce'], raspon: [12, 20], standard: null, faktor: 1, poRuci: true },
  { id: 'wrist_curl_barbell', naziv: 'Wrist Curl (Barbell)', kategorija: 'ostalo', misic: 'podlaktice', sporedni: [], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['zapesce'], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'reverse_wrist_curl_dumbbell', naziv: 'Reverse Wrist Curl (Dumbbell)', kategorija: 'ostalo', misic: 'podlaktice', sporedni: [], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['zapesce'], raspon: [12, 20], standard: null, faktor: 1, poRuci: true },
  { id: 'reverse_wrist_curl_barbell', naziv: 'Reverse Wrist Curl (Barbell)', kategorija: 'ostalo', misic: 'podlaktice', sporedni: [], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['zapesce'], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'reverse_curl_ez', naziv: 'Reverse Curl (EZ Bar)', kategorija: 'ostalo', misic: 'podlaktice', sporedni: ['biceps'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['lakat', 'zapesce'], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'reverse_curl_dumbbell', naziv: 'Reverse Curl (Dumbbell)', kategorija: 'ostalo', misic: 'podlaktice', sporedni: ['biceps'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['zapesce'], raspon: [12, 20], standard: null, faktor: 1, poRuci: true },
  { id: 'reverse_curl_cable', naziv: 'Reverse Curl (Cable)', kategorija: 'ostalo', misic: 'podlaktice', sporedni: ['biceps'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['zapesce'], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'hand_gripper', naziv: 'Hand Gripper', kategorija: 'ostalo', misic: 'podlaktice', sporedni: [], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], jednostrano: true, raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'plate_pinch', naziv: 'Plate Pinch', kategorija: 'ostalo', misic: 'podlaktice', sporedni: [], tip: 'vrijeme', oprema: 'bucice', opterecuje: [], jednostrano: true, standard: null, faktor: 1 },
  { id: 'dead_hang', naziv: 'Dead Hang', kategorija: 'ostalo', misic: 'podlaktice', sporedni: ['lats'], tip: 'vrijeme', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'towel_hang', naziv: 'Towel Hang', kategorija: 'ostalo', misic: 'podlaktice', sporedni: ['lats'], tip: 'vrijeme', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'farmers_carry', naziv: "Farmer's Carry (Dumbbell)", kategorija: 'ostalo', misic: 'podlaktice', sporedni: ['trapez', 'trbuh', 'kosi'], tip: 'vrijeme', oprema: 'bucice', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'farmers_carry_kettlebell', naziv: "Farmer's Carry (Kettlebell)", kategorija: 'ostalo', misic: 'podlaktice', sporedni: ['trapez', 'trbuh', 'kosi'], tip: 'vrijeme', oprema: 'kettlebell', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'farmers_carry_trap_bar', naziv: "Farmer's Carry (Trap Bar)", kategorija: 'ostalo', misic: 'podlaktice', sporedni: ['trapez', 'trbuh', 'kosi'], tip: 'vrijeme', oprema: 'sipka', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },

  // Legs: squats
  { id: 'cucanj', naziv: 'Squat (Barbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'donja_ledja'], tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno', 'ledja'], oprez: ['kuk', 'gleznjac'], standard: 'squat', faktor: 1, donjiDio: true },
  { id: 'cucanj_klupa', naziv: 'Box Squat (Barbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'donja_ledja', 'loza'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['koljeno', 'ledja'], standard: 'squat', faktor: 1.05, donjiDio: true },
  { id: 'prednji_cucanj', naziv: 'Front Squat (Barbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'gornja_ledja', 'trbuh'], tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno', 'zapesce'], oprez: ['ledja', 'gleznjac'], standard: 'squat', faktor: 1.2, donjiDio: true },
  { id: 'safety_bar_squat', naziv: 'Safety Bar Squat', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'gornja_ledja', 'donja_ledja'], tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno', 'ledja'], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true },
  { id: 'zercher_squat', naziv: 'Zercher Squat', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'gornja_ledja', 'trbuh'], tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno', 'ledja'], oprez: ['lakat'], standard: null, faktor: 1, donjiDio: true },
  { id: 'squat_smith', naziv: 'Squat (Smith Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], oprez: ['ledja'], standard: null, faktor: 1, donjiDio: true },
  { id: 'goblet_cucanj', naziv: 'Goblet Squat (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'trbuh'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno', 'kuk', 'gleznjac'], standard: 'squat', faktor: 3.03, donjiDio: true },
  { id: 'squat_dumbbell', naziv: 'Squat (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno', 'kuk', 'gleznjac'], standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'sumo_squat_dumbbell', naziv: 'Sumo Squat (Dumbbell)', kategorija: 'noge', misic: 'aduktori', sporedni: ['gluteus', 'kvadriceps'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno', 'kuk'], standard: null, faktor: 1, donjiDio: true },
  { id: 'cucanj_tt', naziv: 'Squat (Bodyweight)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], standard: null, faktor: 1 },
  { id: 'jump_squat', naziv: 'Jump Squat', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'listovi', 'aduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['koljeno'], oprez: ['gleznjac'], standard: null, faktor: 1 },
  { id: 'zidni_cucanj', naziv: 'Wall Sit', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], standard: null, faktor: 1 },
  { id: 'sissy_squat', naziv: 'Sissy Squat', kategorija: 'noge', misic: 'kvadriceps', sporedni: [], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['koljeno'], standard: null, faktor: 1 },
  { id: 'reverse_nordic', naziv: 'Reverse Nordic', kategorija: 'noge', misic: 'kvadriceps', sporedni: [], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['koljeno'], standard: null, faktor: 1 },
  { id: 'pistol_squat', naziv: 'Pistol Squat', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['koljeno'], oprez: ['kuk', 'gleznjac'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'single_leg_box_squat', naziv: 'Single-Leg Box Squat', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'abduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno', 'gleznjac'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'cossack_squat', naziv: 'Cossack Squat', kategorija: 'noge', misic: 'aduktori', sporedni: ['kvadriceps', 'gluteus'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno', 'kuk'], jednostrano: true, standard: null, faktor: 1 },

  // Legs: squat machines, leg press and leg extension
  { id: 'hack_cucanj', naziv: 'Hack Squat (Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], standard: 'squat', faktor: 0.8, donjiDio: true },
  { id: 'pendulum_squat', naziv: 'Pendulum Squat (Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], standard: null, faktor: 1, donjiDio: true },
  { id: 'belt_squat', naziv: 'Belt Squat (Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true },
  { id: 'leg_press', naziv: 'Leg Press (Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], oprez: ['ledja', 'kuk'], standard: 'squat', faktor: 0.5, donjiDio: true },
  { id: 'horizontal_leg_press', naziv: 'Horizontal Leg Press (Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], oprez: ['ledja', 'kuk'], standard: null, faktor: 1, donjiDio: true },
  { id: 'single_leg_leg_press', naziv: 'Single-Leg Leg Press (Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], oprez: ['ledja', 'kuk'], jednostrano: true, standard: null, faktor: 1, donjiDio: true },
  { id: 'ekstenzija_nogu', naziv: 'Leg Extension (Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], raspon: [12, 15], standard: null, faktor: 1, donjiDio: true },
  { id: 'single_leg_extension', naziv: 'Single-Leg Leg Extension (Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], raspon: [10, 15], jednostrano: true, standard: null, faktor: 1, donjiDio: true },

  // Legs: lunges, split squats and single-leg work
  { id: 'iskorak_bucice', naziv: 'Lunge (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'loza'], tip: 'kg', oprema: 'bucice', opterecuje: ['koljeno'], oprez: ['kuk', 'gleznjac'], jednostrano: true, standard: 'squat', faktor: 4.05, poRuci: true, donjiDio: true },
  { id: 'walking_lunge_dumbbell', naziv: 'Walking Lunge (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'loza'], tip: 'kg', oprema: 'bucice', opterecuje: ['koljeno'], oprez: ['kuk', 'gleznjac'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'reverse_lunge_dumbbell', naziv: 'Reverse Lunge (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'loza'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno', 'kuk'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'lunge_barbell', naziv: 'Lunge (Barbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'loza'], tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno'], oprez: ['ledja', 'kuk'], jednostrano: true, standard: null, faktor: 1, donjiDio: true },
  { id: 'lunge_smith', naziv: 'Lunge (Smith Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'loza'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], oprez: ['kuk'], jednostrano: true, standard: null, faktor: 1, donjiDio: true },
  { id: 'lunge_bodyweight', naziv: 'Lunge (Bodyweight)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'loza'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'reverse_lunge_bodyweight', naziv: 'Reverse Lunge (Bodyweight)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'loza'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'split_squat_dumbbell', naziv: 'Split Squat (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'bucice', opterecuje: ['koljeno'], oprez: ['kuk', 'gleznjac'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'split_squat_bodyweight', naziv: 'Split Squat (Bodyweight)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'bulgarian_split_squat_dumbbell', naziv: 'Bulgarian Split Squat (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'bucice', opterecuje: ['koljeno'], oprez: ['kuk', 'gleznjac'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'bulgarian_split_squat_barbell', naziv: 'Bulgarian Split Squat (Barbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno'], oprez: ['ledja', 'kuk', 'gleznjac'], jednostrano: true, standard: null, faktor: 1, donjiDio: true },
  { id: 'bulgarian_split_squat_smith', naziv: 'Bulgarian Split Squat (Smith Machine)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], oprez: ['kuk', 'gleznjac'], jednostrano: true, standard: null, faktor: 1, donjiDio: true },
  { id: 'bulgarian_split_squat_bodyweight', naziv: 'Bulgarian Split Squat (Bodyweight)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['koljeno'], oprez: ['kuk', 'gleznjac'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'lateral_lunge', naziv: 'Lateral Lunge', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['aduktori', 'gluteus'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno', 'kuk'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'curtsy_lunge', naziv: 'Curtsy Lunge', kategorija: 'noge', misic: 'gluteus', sporedni: ['kvadriceps', 'abduktori', 'aduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['koljeno'], oprez: ['kuk'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'step_up', naziv: 'Step-Up (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno', 'gleznjac'], jednostrano: true, standard: 'squat', faktor: 4, poRuci: true, donjiDio: true },
  { id: 'step_up_bodyweight', naziv: 'Step-Up (Bodyweight)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'step_down', naziv: 'Step-Down', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'abduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'terminal_knee_extension', naziv: 'Terminal Knee Extension (Band)', kategorija: 'noge', misic: 'kvadriceps', sporedni: [], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },
  { id: 'box_jump', naziv: 'Box Jump', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'listovi', 'loza'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno', 'gleznjac'], standard: null, faktor: 1 },

  // Legs: hamstring curls
  { id: 'pregib_nogu', naziv: 'Seated Leg Curl (Machine)', kategorija: 'noge', misic: 'loza', sporedni: ['listovi'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['koljeno'], raspon: [10, 15], standard: null, faktor: 1, donjiDio: true },
  { id: 'lying_leg_curl', naziv: 'Lying Leg Curl (Machine)', kategorija: 'noge', misic: 'loza', sporedni: ['listovi'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['koljeno'], raspon: [10, 15], standard: null, faktor: 1, donjiDio: true },
  { id: 'standing_leg_curl', naziv: 'Standing Leg Curl (Machine)', kategorija: 'noge', misic: 'loza', sporedni: ['listovi'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['koljeno'], raspon: [10, 15], jednostrano: true, standard: null, faktor: 1, donjiDio: true },
  { id: 'leg_curl_dumbbell', naziv: 'Lying Leg Curl (Dumbbell)', kategorija: 'noge', misic: 'loza', sporedni: ['listovi'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno'], raspon: [10, 15], standard: null, faktor: 1, donjiDio: true },
  { id: 'stability_ball_leg_curl', naziv: 'Stability Ball Leg Curl', kategorija: 'noge', misic: 'loza', sporedni: ['gluteus', 'trbuh'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], oprez: ['koljeno'], standard: null, faktor: 1 },
  { id: 'sliding_leg_curl', naziv: 'Sliding Leg Curl', kategorija: 'noge', misic: 'loza', sporedni: ['gluteus', 'trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], standard: null, faktor: 1 },
  { id: 'nordic_curl', naziv: 'Nordic Hamstring Curl', kategorija: 'noge', misic: 'loza', sporedni: ['gluteus', 'listovi'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['koljeno'], standard: null, faktor: 1 },

  // Legs: adductors and abductors
  { id: 'adukcija', naziv: 'Hip Adduction (Machine)', kategorija: 'noge', misic: 'aduktori', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true, raspon: [12, 15] },
  { id: 'cable_hip_adduction', naziv: 'Hip Adduction (Cable)', kategorija: 'noge', misic: 'aduktori', sporedni: [], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['kuk'], raspon: [12, 15], jednostrano: true, standard: null, faktor: 1 },
  { id: 'copenhagen_plank', naziv: 'Copenhagen Plank', kategorija: 'noge', misic: 'aduktori', sporedni: ['kosi'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'abdukcija', naziv: 'Hip Abduction (Machine)', kategorija: 'noge', misic: 'abduktori', sporedni: ['gluteus'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true, raspon: [12, 20] },
  { id: 'cable_hip_abduction', naziv: 'Hip Abduction (Cable)', kategorija: 'noge', misic: 'abduktori', sporedni: ['gluteus'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['kuk'], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },
  { id: 'lateral_band_walk', naziv: 'Lateral Band Walk', kategorija: 'noge', misic: 'abduktori', sporedni: ['gluteus'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], raspon: [12, 20], standard: null, faktor: 1 },
  { id: 'clamshell', naziv: 'Clamshell (Band)', kategorija: 'noge', misic: 'abduktori', sporedni: ['gluteus'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },
  { id: 'fire_hydrant', naziv: 'Fire Hydrant', kategorija: 'noge', misic: 'abduktori', sporedni: ['gluteus'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },
  { id: 'side_lying_leg_raise', naziv: 'Side-Lying Leg Raise', kategorija: 'noge', misic: 'abduktori', sporedni: ['gluteus'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },

  // Legs: calves and shins
  { id: 'list', naziv: 'Standing Calf Raise (Machine)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: ['gleznjac'], raspon: [12, 20], standard: null, faktor: 1, donjiDio: true },
  { id: 'standing_calf_raise_smith', naziv: 'Standing Calf Raise (Smith Machine)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: ['gleznjac'], raspon: [12, 20], standard: null, faktor: 1, donjiDio: true },
  { id: 'standing_calf_raise_dumbbell', naziv: 'Standing Calf Raise (Dumbbell)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'kg', oprema: 'bucice', opterecuje: ['gleznjac'], raspon: [12, 20], standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'single_leg_calf_raise_dumbbell', naziv: 'Single-Leg Calf Raise (Dumbbell)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'kg', oprema: 'bucice', opterecuje: ['gleznjac'], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'list_sjedeci', naziv: 'Seated Calf Raise (Machine)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: ['gleznjac'], standard: null, faktor: 1, donjiDio: true, raspon: [12, 20] },
  { id: 'leg_press_calf_raise', naziv: 'Leg Press Calf Raise (Machine)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: ['gleznjac'], raspon: [12, 20], standard: null, faktor: 1, donjiDio: true },
  { id: 'donkey_calf_raise', naziv: 'Donkey Calf Raise (Machine)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'kg', oprema: 'sprava', opterecuje: ['gleznjac'], raspon: [12, 20], standard: null, faktor: 1, donjiDio: true },
  { id: 'list_tt', naziv: 'Calf Raise (Bodyweight)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['gleznjac'], raspon: [15, 25], standard: null, faktor: 1 },
  { id: 'single_leg_calf_raise', naziv: 'Single-Leg Calf Raise (Bodyweight)', kategorija: 'noge', misic: 'listovi', sporedni: [], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['gleznjac'], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },
  { id: 'tibialis_raise', naziv: 'Tibialis Raise', kategorija: 'noge', misic: 'tibijalis', sporedni: [], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['gleznjac'], raspon: [15, 25], standard: null, faktor: 1 },

  // Glutes and hips: deadlifts and hinges
  { id: 'mrtvo', naziv: 'Deadlift (Barbell)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'kvadriceps', 'donja_ledja', 'trapez', 'podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], oprez: ['kuk'], standard: 'deadlift', faktor: 1, donjiDio: true },
  { id: 'sumo_deadlift', naziv: 'Sumo Deadlift (Barbell)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['aduktori', 'kvadriceps', 'loza', 'donja_ledja', 'trapez', 'podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], oprez: ['kuk', 'koljeno'], standard: 'deadlift', faktor: 1, donjiDio: true },
  { id: 'trap_bar', naziv: 'Trap Bar Deadlift', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'kvadriceps', 'donja_ledja', 'trapez', 'podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['ledja', 'koljeno'], standard: 'deadlift', faktor: 1, donjiDio: true },
  { id: 'deadlift_dumbbell', naziv: 'Deadlift (Dumbbell)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'kvadriceps', 'donja_ledja', 'trapez', 'podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'rack_pull', naziv: 'Rack Pull', kategorija: 'kuk', misic: 'donja_ledja', sporedni: ['trapez', 'gluteus', 'podlaktice', 'loza'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: null, faktor: 1, donjiDio: true },
  { id: 'rumunjsko', naziv: 'Romanian Deadlift (Barbell)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'donja_ledja', 'podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'deadlift', faktor: 1.3, donjiDio: true },
  { id: 'stiff_leg_deadlift', naziv: 'Stiff-Leg Deadlift (Barbell)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'donja_ledja', 'podlaktice'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'deadlift', faktor: 1.3, donjiDio: true },
  { id: 'rdl_bucice', naziv: 'Romanian Deadlift (Dumbbell)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'donja_ledja', 'podlaktice'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja'], standard: 'deadlift', faktor: 3.37, poRuci: true, donjiDio: true },
  { id: 'rdl_smith', naziv: 'Romanian Deadlift (Smith Machine)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'donja_ledja'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, donjiDio: true },
  { id: 'single_leg_rdl_dumbbell', naziv: 'Single-Leg Romanian Deadlift (Dumbbell)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'donja_ledja', 'abduktori'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja', 'gleznjac'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'single_leg_rdl_bodyweight', naziv: 'Single-Leg Romanian Deadlift (Bodyweight)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'donja_ledja', 'abduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['gleznjac'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'good_morning', naziv: 'Good Morning (Barbell)', kategorija: 'kuk', misic: 'loza', sporedni: ['donja_ledja', 'gluteus'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true },
  { id: 'cable_pull_through', naziv: 'Cable Pull-Through', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'donja_ledja'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, donjiDio: true },
  { id: 'glute_ham_raise', naziv: 'Glute-Ham Raise', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'listovi'], tip: 'ponavljanja', oprema: 'sprava', opterecuje: [], oprez: ['koljeno', 'ledja'], standard: null, faktor: 1 },

  // Glutes and hips: hip thrusts, bridges and kickbacks
  { id: 'hip_thrust', naziv: 'Hip Thrust (Barbell)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'aduktori'], tip: 'kg', oprema: 'sipka', opterecuje: [], standard: 'deadlift', faktor: 0.98, donjiDio: true },
  { id: 'hip_thrust_dumbbell', naziv: 'Hip Thrust (Dumbbell)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'aduktori'], tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'hip_thrust_smith', naziv: 'Hip Thrust (Smith Machine)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'hip_thrust_machine', naziv: 'Hip Thrust (Machine)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'aduktori'], tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'single_leg_hip_thrust', naziv: 'Single-Leg Hip Thrust', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'abduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], jednostrano: true, standard: null, faktor: 1 },
  { id: 'glute_bridge_barbell', naziv: 'Glute Bridge (Barbell)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza'], tip: 'kg', oprema: 'sipka', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'most_bucica', naziv: 'Glute Bridge (Dumbbell)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza'], tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'most_tt', naziv: 'Glute Bridge', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'single_leg_glute_bridge', naziv: 'Single-Leg Glute Bridge', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'abduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], jednostrano: true, standard: null, faktor: 1 },
  { id: 'cable_kickback', naziv: 'Glute Kickback (Cable)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza'], tip: 'kg', oprema: 'kabel', opterecuje: [], raspon: [12, 15], jednostrano: true, standard: null, faktor: 1 },
  { id: 'glute_kickback_machine', naziv: 'Glute Kickback (Machine)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza'], tip: 'kg', oprema: 'sprava', opterecuje: [], raspon: [12, 15], jednostrano: true, standard: null, faktor: 1, donjiDio: true },
  { id: 'donkey_kick', naziv: 'Donkey Kick', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], raspon: [12, 20], jednostrano: true, standard: null, faktor: 1 },

  // Glutes and hips: lower back
  { id: 'hiperekstenzija', naziv: 'Back Extension', kategorija: 'kuk', misic: 'donja_ledja', sporedni: ['gluteus', 'loza'], tip: 'ponavljanja', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'back_extension_weighted', naziv: 'Back Extension (Weighted)', kategorija: 'kuk', misic: 'donja_ledja', sporedni: ['gluteus', 'loza'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, donjiDio: true },
  { id: 'back_extension_machine', naziv: 'Back Extension (Machine)', kategorija: 'kuk', misic: 'donja_ledja', sporedni: ['gluteus'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], raspon: [10, 15], standard: null, faktor: 1, donjiDio: true },
  { id: 'reverse_hyper', naziv: 'Reverse Hyperextension', kategorija: 'kuk', misic: 'donja_ledja', sporedni: ['gluteus', 'loza'], tip: 'ponavljanja', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'superman', naziv: 'Superman', kategorija: 'kuk', misic: 'donja_ledja', sporedni: ['gluteus'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },

  // Core: planks and holds
  { id: 'plank', naziv: 'Plank', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], standard: 'plank', faktor: 1 },
  { id: 'rkc_plank', naziv: 'RKC Plank', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi', 'gluteus'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'plank_shoulder_tap', naziv: 'Plank Shoulder Tap', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi', 'prednje_rame'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['zapesce'], standard: null, faktor: 1 },
  { id: 'bocni_plank', naziv: 'Side Plank', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh', 'abduktori'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], jednostrano: true, standard: 'plank', faktor: 1.6 },
  { id: 'side_plank_hip_dip', naziv: 'Side Plank Hip Dip', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh', 'abduktori'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['rame'], jednostrano: true, standard: null, faktor: 1 },
  { id: 'hollow_hold', naziv: 'Hollow Body Hold', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'l_sit', naziv: 'L-Sit', kategorija: 'trup', misic: 'trbuh', sporedni: ['triceps', 'kvadriceps'], tip: 'vrijeme', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['zapesce', 'rame'], standard: null, faktor: 1 },
  { id: 'bear_crawl', naziv: 'Bear Crawl', kategorija: 'trup', misic: 'trbuh', sporedni: ['prednje_rame', 'kvadriceps', 'kosi'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], oprez: ['zapesce'], standard: null, faktor: 1 },
  { id: 'dead_bug', naziv: 'Dead Bug', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'bird_dog', naziv: 'Bird Dog', kategorija: 'trup', misic: 'trbuh', sporedni: ['donja_ledja', 'gluteus'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'mcgill', naziv: 'McGill Curl-Up', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },

  // Core: crunches, sit-ups and leg raises
  { id: 'crunch', naziv: 'Crunch', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'weighted_crunch', naziv: 'Crunch (Weighted)', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'trbusnjaci_sprava', naziv: 'Crunch (Machine)', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'cable_crunch', naziv: 'Cable Crunch', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['ledja'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'decline_crunch', naziv: 'Decline Crunch', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'stability_ball_crunch', naziv: 'Stability Ball Crunch', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1 },
  { id: 'bicycle_crunch', naziv: 'Bicycle Crunch', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'sit_up', naziv: 'Sit-Up', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'v_up', naziv: 'V-Up', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'obrnuti_trbusnjaci', naziv: 'Reverse Crunch', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'lying_leg_raise', naziv: 'Lying Leg Raise', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'flutter_kicks', naziv: 'Flutter Kicks', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'dragon_flag', naziv: 'Dragon Flag', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi', 'lats'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['ledja'], oprez: ['rame'], standard: null, faktor: 1 },

  // Core: hanging work
  { id: 'podizanje_koljena', naziv: 'Hanging Knee Raise', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'podizanje_nogu', naziv: 'Hanging Leg Raise', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'hanging_oblique_knee_raise', naziv: 'Hanging Oblique Knee Raise', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'toes_to_bar', naziv: 'Toes to Bar', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi', 'lats', 'podlaktice'], tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['ledja', 'rame'], standard: null, faktor: 1 },
  { id: 'captains_chair_leg_raise', naziv: "Captain's Chair Leg Raise", kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },

  // Core: rollouts
  { id: 'ab_wheel', naziv: 'Ab Wheel Rollout', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi', 'lats'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: ['ledja'], oprez: ['rame', 'zapesce'], standard: null, faktor: 1 },
  { id: 'barbell_rollout', naziv: 'Barbell Rollout', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi', 'lats'], tip: 'ponavljanja', oprema: 'sipka', opterecuje: ['ledja'], oprez: ['rame', 'zapesce'], standard: null, faktor: 1 },
  { id: 'stability_ball_rollout', naziv: 'Stability Ball Rollout', kategorija: 'trup', misic: 'trbuh', sporedni: ['kosi'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], oprez: ['ledja', 'rame'], standard: null, faktor: 1 },

  // Core: rotation, anti-rotation and side bends
  { id: 'pallof', naziv: 'Pallof Press (Cable)', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'kg', oprema: 'kabel', opterecuje: [], jednostrano: true, raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'band_pallof_press', naziv: 'Pallof Press (Band)', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'ponavljanja', oprema: 'bucice', opterecuje: [], jednostrano: true, raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'rotacija_kabel', naziv: 'Woodchop (Cable)', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, raspon: [12, 15], jednostrano: true },
  { id: 'high_to_low_woodchop', naziv: 'High-to-Low Woodchop (Cable)', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['ledja'], raspon: [12, 15], jednostrano: true, standard: null, faktor: 1 },
  { id: 'low_to_high_woodchop', naziv: 'Low-to-High Woodchop (Cable)', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['ledja'], raspon: [12, 15], jednostrano: true, standard: null, faktor: 1 },
  { id: 'torso_rotation_machine', naziv: 'Torso Rotation (Machine)', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'kg', oprema: 'sprava', opterecuje: ['ledja'], jednostrano: true, raspon: [12, 15], standard: null, faktor: 1 },
  { id: 'landmine_rotation', naziv: 'Landmine Rotation', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh', 'prednje_rame'], tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['ledja', 'rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'russian_twist', naziv: 'Russian Twist', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['ledja'], standard: null, faktor: 1 },
  { id: 'russian_twist_weighted', naziv: 'Russian Twist (Weighted)', kategorija: 'trup', misic: 'kosi', sporedni: ['trbuh'], tip: 'kg', oprema: 'bucice', opterecuje: ['ledja'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'side_bend_dumbbell', naziv: 'Side Bend (Dumbbell)', kategorija: 'trup', misic: 'kosi', sporedni: ['donja_ledja'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja'], raspon: [10, 15], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'suitcase_carry', naziv: 'Suitcase Carry', kategorija: 'trup', misic: 'kosi', sporedni: ['podlaktice', 'trapez', 'trbuh'], tip: 'vrijeme', oprema: 'bucice', opterecuje: [], jednostrano: true, standard: null, faktor: 1 },
  { id: 'mountain_climber', naziv: 'Mountain Climber', kategorija: 'trup', misic: 'trbuh', sporedni: ['prednje_rame', 'kosi', 'kardio'], tip: 'vrijeme', oprema: 'bez', opterecuje: [], oprez: ['zapesce'], standard: null, faktor: 1 },

  // Full body: kettlebell
  { id: 'kb_swing', naziv: 'Kettlebell Swing', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'donja_ledja', 'podlaktice', 'trbuh'], tip: 'kg', oprema: 'kettlebell', opterecuje: ['ledja'], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true },
  { id: 'kb_single_arm_swing', naziv: 'Single-Arm Kettlebell Swing', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'donja_ledja', 'kosi', 'podlaktice'], tip: 'kg', oprema: 'kettlebell', opterecuje: ['ledja'], oprez: ['kuk', 'rame'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'kb_goblet_squat', naziv: 'Goblet Squat (Kettlebell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'trbuh'], tip: 'kg', oprema: 'kettlebell', opterecuje: [], oprez: ['koljeno', 'kuk', 'gleznjac'], standard: 'squat', faktor: 3.03, donjiDio: true },
  { id: 'kb_front_squat', naziv: 'Front Squat (Kettlebell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'aduktori', 'trbuh'], tip: 'kg', oprema: 'kettlebell', opterecuje: [], oprez: ['koljeno', 'kuk', 'zapesce'], standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'kb_deadlift', naziv: 'Deadlift (Kettlebell)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'kvadriceps', 'donja_ledja', 'podlaktice'], tip: 'kg', oprema: 'kettlebell', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, donjiDio: true },
  { id: 'kb_single_leg_rdl', naziv: 'Single-Leg Romanian Deadlift (Kettlebell)', kategorija: 'kuk', misic: 'loza', sporedni: ['gluteus', 'donja_ledja', 'abduktori'], tip: 'kg', oprema: 'kettlebell', opterecuje: [], oprez: ['ledja', 'gleznjac'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'kb_clean', naziv: 'Kettlebell Clean', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'donja_ledja', 'trapez', 'podlaktice'], tip: 'kg', oprema: 'kettlebell', opterecuje: [], oprez: ['ledja', 'zapesce'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'kb_press', naziv: 'Kettlebell Press', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'bocno_rame', 'kosi'], tip: 'kg', oprema: 'kettlebell', opterecuje: ['rame'], oprez: ['zapesce'], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'kb_clean_and_press', naziv: 'Kettlebell Clean and Press', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'gluteus', 'trapez', 'loza'], tip: 'kg', oprema: 'kettlebell', opterecuje: ['rame'], oprez: ['ledja', 'zapesce'], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'kb_snatch', naziv: 'Kettlebell Snatch', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'trapez', 'prednje_rame', 'podlaktice'], tip: 'kg', oprema: 'kettlebell', opterecuje: ['ledja', 'rame'], oprez: ['zapesce'], jednostrano: true, standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'kb_turkish_get_up', naziv: 'Turkish Get-Up', kategorija: 'trup', misic: 'trbuh', sporedni: ['prednje_rame', 'kosi', 'gluteus', 'triceps'], tip: 'kg', oprema: 'kettlebell', opterecuje: ['rame'], oprez: ['zapesce', 'kuk', 'koljeno'], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'kb_windmill', naziv: 'Kettlebell Windmill', kategorija: 'trup', misic: 'kosi', sporedni: ['prednje_rame', 'gluteus', 'loza'], tip: 'kg', oprema: 'kettlebell', opterecuje: ['ledja'], oprez: ['rame', 'kuk'], jednostrano: true, standard: null, faktor: 1, poRuci: true },
  { id: 'kb_halo', naziv: 'Kettlebell Halo', kategorija: 'iznad', misic: 'prednje_rame', sporedni: ['triceps', 'trapez', 'trbuh'], tip: 'kg', oprema: 'kettlebell', opterecuje: [], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },

  // Full body: power and conditioning
  { id: 'power_clean', naziv: 'Power Clean (Barbell)', kategorija: 'kuk', misic: 'gluteus', sporedni: ['loza', 'trapez', 'kvadriceps', 'donja_ledja'], tip: 'kg', oprema: 'sipka', opterecuje: ['ledja', 'zapesce'], oprez: ['koljeno', 'rame', 'lakat'], standard: null, faktor: 1, donjiDio: true },
  { id: 'thruster_barbell', naziv: 'Thruster (Barbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'prednje_rame', 'triceps', 'trbuh'], tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno', 'rame'], oprez: ['ledja', 'zapesce'], standard: null, faktor: 1, donjiDio: true },
  { id: 'thruster_dumbbell', naziv: 'Thruster (Dumbbell)', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'prednje_rame', 'triceps', 'trbuh'], tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], oprez: ['koljeno', 'zapesce'], standard: null, faktor: 1, poRuci: true, donjiDio: true },
  { id: 'wall_ball', naziv: 'Wall Ball', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'prednje_rame', 'triceps', 'kardio'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno', 'rame'], standard: null, faktor: 1 },
  { id: 'sled_push', naziv: 'Sled Push', kategorija: 'noge', misic: 'kvadriceps', sporedni: ['gluteus', 'listovi', 'kardio'], tip: 'vrijeme', oprema: 'sprava', opterecuje: [], oprez: ['koljeno', 'gleznjac'], standard: null, faktor: 1 },
  { id: 'medicine_ball_slam', naziv: 'Medicine Ball Slam', kategorija: 'trup', misic: 'trbuh', sporedni: ['lats', 'prednje_rame', 'kardio'], tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja', 'rame'], standard: null, faktor: 1 },
  { id: 'burpee', naziv: 'Burpee', kategorija: 'ostalo', misic: 'kardio', sporedni: ['kvadriceps', 'prsa', 'gluteus', 'triceps'], tip: 'ponavljanja', oprema: 'bez', opterecuje: ['koljeno'], oprez: ['zapesce', 'rame', 'gleznjac'], standard: null, faktor: 1 },
  ...DODATNE
];

// Variants rank like their base lift (rangVarijanti.ts), unless they have a standard of their own.
for (const v of VJEZBE) {
  const kao = RANG_KAO[v.id];
  const osnova = kao && !v.standard ? VJEZBE.find((x) => x.id === kao[0]) : undefined;
  if (osnova?.standard) {
    v.standard = osnova.standard;
    v.faktor = Math.round(osnova.faktor * kao[1] * 1000) / 1000;
  }
}

const OPREMA_PO_PROFILU: Record<Oprema, OpremaVjezbe[]> = {
  teretana: ['sipka', 'bucice', 'sprava', 'kabel', 'bez', 'sipka_zgibovi', 'kettlebell'],
  doma: ['bucice', 'bez', 'kettlebell'],
  bez: ['bez']
};

export function dostupna(v: Vjezba, oprema: Oprema): boolean {
  return v.vlastita === true || OPREMA_PO_PROFILU[oprema].includes(v.oprema);
}

export const KATEGORIJE_NAZIVI: Record<string, string> = {
  noge: prevedi('Legs#group'),
  kuk: prevedi('Hips#group'),
  potisak: prevedi('Push#group'),
  iznad: prevedi('Overhead#group'),
  vuca: prevedi('Pull#group'),
  trup: prevedi('Core'),
  ostalo: prevedi('Other')
};

export const OPREMA_NAZIVI: Record<OpremaVjezbe, string> = {
  sipka: prevedi('Barbell'),
  bucice: prevedi('Dumbbells and small gear'),
  sprava: prevedi('Machine'),
  kabel: prevedi('Cable'),
  bez: prevedi('No equipment'),
  sipka_zgibovi: prevedi('Pull-up or dip bar'),
  kettlebell: prevedi('Kettlebell')
};

/** Joints, as the "something hurts" sheet asks about them. */
export const ZGLOBOVI: [Zglob, string][] = [
  ['koljeno', prevedi('Knees')], ['ledja', prevedi('Lower back')], ['kuk', prevedi('Hips')], ['gleznjac', prevedi('Ankles')], ['rame', prevedi('Shoulders')], ['lakat', prevedi('Elbows')], ['zapesce', prevedi('Wrists')]
];

/** What the profile can mark as sore: the same joints, with each knee on its own. */
export const PROBLEMI: [Problem, string][] = [
  ['koljeno_l', prevedi('Left knee')], ['koljeno_d', prevedi('Right knee')], ...ZGLOBOVI.filter(([z]) => z !== 'koljeno')
];

/** The joint behind a marked problem. */
export const zglobProblema = (p: Problem): Zglob => (p === 'koljeno_l' || p === 'koljeno_d' ? 'koljeno' : p);

/** Older profiles stored one 'koljeno' for both knees; the screens show it as two. */
export const razvijeniProblemi = (problemi: Problem[]): Problem[] =>
  [...new Set(problemi.flatMap((p): Problem[] => (p === 'koljeno' ? ['koljeno_l', 'koljeno_d'] : [p])))];

/** Where the user trains, from most to least equipment. */
export const MJESTA: [Oprema, string][] = [['teretana', prevedi('Gym')], ['doma', prevedi('Home with dumbbells')], ['bez', prevedi('No equipment')]];

/** Exercises that left the library: no neck work since December 2026. They count for no muscle and can't be picked. */
export const UKINUTE: Vjezba[] = Object.entries({
  neck_flexion_plate: prevedi('Neck Flexion (Plate)'), neck_extension_plate: prevedi('Neck Extension (Plate)'), lateral_neck_flexion_plate: prevedi('Lateral Neck Flexion (Plate)'),
  neck_extension_harness: prevedi('Neck Extension (Harness)'), neck_flexion_machine: prevedi('Neck Flexion (Machine)'), neck_extension_machine: prevedi('Neck Extension (Machine)')
}).map(([id, naziv]) => ({
  id, naziv, kategorija: 'ostalo', misic: 'trapez', tip: 'kg', oprema: id.endsWith('machine') ? 'sprava' : 'bucice', opterecuje: [], raspon: [15, 20], standard: null, faktor: 1,
  ...(id.startsWith('lateral') ? { jednostrano: true } : {}), vlastita: true, ukinuta: true
}));

/** The best-equipped place picked is the main one; the next one is where a day can be moved. */
export function glavnoIDrugo(mjesta: Oprema[]): { oprema: Oprema; drugoMjesto?: Oprema } {
  const redom = MJESTA.map(([m]) => m).filter((m) => mjesta.includes(m));
  return { oprema: redom[0], drugoMjesto: redom[1] };
}

/** Muscles in the groups people look for them in, each group with its parts. */
export const SKUPINE_MISICA: { naziv: string; misici: [Misic, string][] }[] = [
  { naziv: prevedi('Chest'), misici: [['prsa', prevedi('Chest')]] },
  { naziv: prevedi('Back#muscle'), misici: [['lats', prevedi('Lats')], ['gornja_ledja', prevedi('Upper back')], ['trapez', prevedi('Traps')], ['donja_ledja', prevedi('Lower back')]] },
  { naziv: prevedi('Shoulders'), misici: [['prednje_rame', prevedi('Front delts')], ['bocno_rame', prevedi('Side delts')], ['straznje_rame', prevedi('Rear delts')]] },
  { naziv: prevedi('Arms'), misici: [['biceps', prevedi('Biceps')], ['triceps', prevedi('Triceps')], ['podlaktice', prevedi('Forearms and grip')]] },
  { naziv: prevedi('Legs'), misici: [['kvadriceps', prevedi('Quads')], ['loza', prevedi('Hamstrings')], ['gluteus', prevedi('Glutes')], ['listovi', prevedi('Calves')], ['tibijalis', prevedi('Shins')], ['aduktori', prevedi('Adductors')], ['abduktori', prevedi('Abductors')]] },
  { naziv: prevedi('Core'), misici: [['trbuh', prevedi('Abs')], ['kosi', prevedi('Obliques')]] }
];

export const NAZIV_MISICA = { ...Object.fromEntries(SKUPINE_MISICA.flatMap((g) => g.misici)), kardio: prevedi('Cardio') } as Record<Misic, string>;

/** Custom exercises from before muscles existed: the closest muscle for their old category. */
const MISIC_KATEGORIJE: Record<Kategorija, Misic> = {
  noge: 'kvadriceps', kuk: 'gluteus', potisak: 'prsa', iznad: 'prednje_rame', vuca: 'lats', trup: 'trbuh', ostalo: 'biceps'
};

export const misicVjezbe = (v: Vjezba): Misic => v.misic ?? MISIC_KATEGORIJE[v.kategorija];

/** A custom exercise's movement category, for swaps and rank grouping, from the muscle picked. */
export const KATEGORIJA_MISICA: Record<Misic, Kategorija> = {
  prsa: 'potisak', lats: 'vuca', gornja_ledja: 'vuca', donja_ledja: 'kuk', prednje_rame: 'iznad', bocno_rame: 'iznad', straznje_rame: 'vuca',
  biceps: 'ostalo', triceps: 'ostalo', podlaktice: 'ostalo', kvadriceps: 'noge', loza: 'kuk', gluteus: 'kuk', listovi: 'noge', aduktori: 'noge', abduktori: 'noge',
  trbuh: 'trup', kosi: 'trup', trapez: 'vuca', tibijalis: 'noge', kardio: 'ostalo'
};
