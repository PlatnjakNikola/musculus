import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POKRETI, SPRIJEDA } from '../../data/pokreti';
import { misicVjezbe, VJEZBE } from '../../data/vjezbe';
import { tockeBok } from './bok';
import { mozdaPokret } from './ima';
import { mjestoSipke } from './oprema';
import { sloziPrednji } from './pozaPrednja';
import { prikaz } from './prikaz';
import type { Poza } from './tipovi';
import { jednako, pozaU, slozi, trajanje, type Tijelo } from './zglobovi';

const FAZA = 60;
/** No joint goes faster than this (m/s): a swing or a snatch does up to 4, a joint that flips over does 10 and more. */
const NAJBRZE = 5.5;
const faze = Array.from({ length: FAZA }, (_, i) => i / FAZA);
const svi = Object.entries(POKRETI);
/**
 * Exercises left on the still map on purpose. A movement drawn almost right teaches the wrong thing, so what makes these
 * what they are has to be seen first: a wrist that turns, a body that twists, an arm that crosses, hands that let go.
 */
const BEZ_POKRETA = [
  'hand_gripper', 'kneeling_finger_press', 'wrist_roller', 'pronation_supination_dumbbell', 'archery_arm_circles', 'bent_over_twist_stretch', 'bound_headstand',
  'cross_legged_hip_stretch', 'eagle_arms', 'eagle_pose', 'eight_angle_pose', 'firefly_pose', 'flying_lizard_pose', 'half_lord_of_the_fishes', 'happy_baby_pose',
  'king_pigeon_pose', 'kneeling_fist_to_palm', 'kneeling_thread_the_needle', 'open_book_stretch', 'rocking_frog_stretch', 'scorpion_stretch', 'seated_trunk_rotation',
  'side_crow_pose', 'single_arm_chest_stretch', 'wrist_circles', 'hip_90_90_stretch', 'quadruped_thoracic_rotation', 'sleeper_stretch', 'zercher_deadlift', 'kb_turkish_get_up',
  'four_limbed_staff_pose', 'chin_tuck_hold', 'kneeling_neck_stretch', 'seated_figure_four_stretch', 'lying_figure_four_stretch', 'lateral_raise_bodyweight',
  'standing_hip_circles', 'thoracic_bridge', 'concentration_curl_bodyweight', 'russian_push_up', 'plank_up_down', 'landmine_squat', 'clap_pull_up', 'overhead_clap_back_clap',
  'archer_push_up', 'archer_pull_up', 'alternating_kettlebell_swing', 'kb_glute_bridge_floor_press', 'twisting_lunge_bodyweight', 'kb_rotation_lunge',
  'hanging_oblique_knee_raise', 'plank_jacks', 'heel_touch', 'ski_abs', 'frog_pump', 'frog_sit_up', 'walking_calf_raise_dumbbell', 'kb_halo', 'negative_pull_up',
  'negative_chin_up', 'ankle_circles', 'incline_side_lying_lateral_raise', 'jefferson_deadlift', 'gorilla_row_kettlebell', 'meadows_row', 'band_push_up', 'band_pallof_press',
  'towel_hang', 'hanging_knee_raise_ab_straps', 'plate_pinch', 'lying_calf_stretch', 'waiter_curl_dumbbell', 'standing_hand_to_big_toe_pose', 'shoulder_pass_through_band',
  'overhead_triceps_stretch', 'single_arm_lat_stretch', 'behind_the_back_shoulder_stretch', 'pilates_plie_squat', 'head_to_knee_pose', 'hurdler_hamstring_stretch',
  'viking_press', 'scissor_kicks', 'diagonal_bend_hold', 'arm_circles'
];
/** Twins that differ only in what can't be seen from here: the grip, the bar, how hard you squeeze. */
const ISTI_IZGLED = [
  ['x_push_up', 'wide_push_up'], ['biceps', 'zottman_curl'], ['barbell_curl', 'wide_grip_barbell_curl'], ['ez_bar_curl', 'close_grip_ez_bar_curl'],
  ['reverse_curl_barbell', 'reverse_curl_ez'], ['preacher_curl_ez', 'preacher_curl_barbell'], ['skull_crusher_ez', 'skull_crusher_barbell'], ['plank', 'rkc_plank'],
  ['downward_dog_leg_raise', 'three_legged_downward_dog'], ['triceps_kabel', 'reverse_grip_pushdown'], ['single_arm_pushdown', 'single_arm_reverse_grip_pushdown'],
  ['rope_hammer_curl', 'towel_hammer_curl_cable']
];
const lose = (f: (ime: string, dodaj: (sto: string) => void) => void) => {
  const o: string[] = [];
  for (const [ime] of svi) f(ime, (sto) => o.push(`${ime}: ${sto}`));
  return o;
};
const tijela = (ime: string): Tijelo[] => faze.map((x) => slozi(pozaU(POKRETI[ime], x)));

// All movements, point by point: minutes of drawing on a slow machine, and it's the shapes that are tested, not the time.
describe('movements', { timeout: 60_000 }, () => {
  it('belong to exercises of the library, each to one kind only, except those that need both sides', () => {
    const ids = new Set(VJEZBE.map((v) => v.id));
    expect([...Object.keys(POKRETI), ...Object.keys(SPRIJEDA)].filter((k) => !ids.has(k))).toEqual([]);
    // The press goes straight ahead, the cable pulls to the side.
    expect(Object.keys(POKRETI).filter((k) => k in SPRIJEDA)).toEqual(['pallof', 'half_kneeling_pallof_press_cable']);
  });

  it('exist for every exercise without a machine or a cable, except cardio and the ones listed here', () => {
    const bez = VJEZBE.filter((v) => v.oprema !== 'sprava' && v.oprema !== 'kabel' && misicVjezbe(v) !== 'kardio' && !(v.id in POKRETI) && !(v.id in SPRIJEDA)).map((v) => v.id);
    expect(bez.sort()).toEqual([...BEZ_POKRETA].sort());
    expect(VJEZBE.filter((v) => misicVjezbe(v) === 'kardio' && (v.id in POKRETI || v.id in SPRIJEDA)).map((v) => v.id)).toEqual([]);
  });

  it('are looked for wherever there is one', () => {
    expect(VJEZBE.filter((v) => (v.id in POKRETI || v.id in SPRIJEDA) && !mozdaPokret(v)).map((v) => v.id)).toEqual([]);
  });

  it('show what sets a variation apart: no two are drawn the same, except the twins listed here', () => {
    const po = new Map<string, string[]>();
    for (const [id, { s: _, ...p }] of [...Object.entries(POKRETI), ...Object.entries(SPRIJEDA)]) po.set(JSON.stringify(p), [...(po.get(JSON.stringify(p)) ?? []), id]);
    expect([...po.values()].filter((l) => l.length > 1).map((l) => l.sort().join()).sort()).toEqual(ISTI_IZGLED.map((l) => [...l].sort().join()).sort());
  });

  it('match the list of machines still to be drawn (tasks/sprave.md)', () => {
    const redovi = readFileSync('tasks/sprave.md', 'utf8').split('\n').filter((r) => /^- \[[ x]\]/.test(r));
    const popis = redovi.flatMap((r) => [...r.matchAll(/`(\w+)`/g)].map((m) => ({ id: m[1], gotovo: r.startsWith('- [x]') })));
    const sprave = VJEZBE.filter((v) => (v.oprema === 'sprava' || v.oprema === 'kabel') && misicVjezbe(v) !== 'kardio').map((v) => v.id);
    expect(popis.map((x) => x.id).sort()).toEqual(sprave.sort());
    expect(popis.filter((x) => x.gotovo !== (x.id in POKRETI || x.id in SPRIJEDA)).map((x) => x.id)).toEqual([]);
  });

  it('place each limb the same way in all poses, by angles or by a point', () => {
    expect(lose((ime, dodaj) => {
      const p = POKRETI[ime].poze;
      for (const u of ['n', 'd', 'a', 'e'] as const) {
        const vrste = new Set(p.map((q) => (q[u] ? (q[u]!.c ? ('trup' in q[u]! && q[u]!.trup ? 'c on the body' : 'c') : 'k') : '-')));
        if (vrste.size > 1) dodaj(`${u} is ${[...vrste]}`);
      }
      const sidro = new Set(p.map((q: Poza) => (q.kuk ? 'kuk' : q.rame ? 'rame' : 'glezanj')));
      if (sidro.size > 1) dodaj(`placed by ${[...sidro]}`);
    })).toEqual([]);
    expect(Object.entries(SPRIJEDA).flatMap(([ime, p]) => (['n', 'm', 'a', 'e'] as const).filter((u) => new Set(p.poze.map((q) => (q[u]!.c ? 'c' : 'k'))).size > 1).map((u) => `${ime}: ${u}`))).toEqual([]);
  });

  it('keep the bar out of the head on the way up and down', () => {
    // The middle of the head, a little under its top; the bar itself is thin, but the skull isn't.
    expect(lose((ime, dodaj) => {
      if (!POKRETI[ime].oprema?.some((o) => o.v === 'sipka' && !o.trup && !o.na)) return;
      const d = Math.min(...tijela(ime).map((t) => { const k = ((t.t + t.b + t.g) * Math.PI) / 180, g = [t.vrat[0] + Math.sin(k) * 0.155 + Math.cos(k) * 0.012, t.vrat[1] + Math.cos(k) * 0.155 - Math.sin(k) * 0.012]; return Math.hypot(t.ruka.hvat[0] - g[0], t.ruka.hvat[1] - g[1]); }));
      if (d < 0.118) dodaj(`${d.toFixed(3)} m from the middle of the head`);
    })).toEqual([]);
  });

  it('keep hands and feet that stay in one place in that place', () => {
    const stalna = (c: (readonly [number, number] | undefined)[]) => c.every((q) => q && q[0] === c[0]![0] && q[1] === c[0]![1]);
    expect(lose((ime, dodaj) => {
      const poze = POKRETI[ime].poze;
      const t = tijela(ime);
      const daleko = (c: readonly [number, number], gdje: (z: Tijelo) => readonly [number, number]) => Math.max(...t.map((z) => Math.hypot(gdje(z)[0] - c[0], gdje(z)[1] - c[1])));
      for (const [u, r] of [['a', 'ruka'], ['e', 'daljaRuka']] as const) {
        const c = poze.map((p) => (p[u]?.trup ? undefined : p[u]?.c));
        if (!stalna(c)) continue;
        const d = daleko(c[0]!, (z) => (poze[0][u]!.dlan || poze[0][u]!.s !== undefined ? z[r].zapesce : z[r].hvat));
        if (d > 0.035) dodaj(`${r} ${d.toFixed(3)} m away`);
      }
      for (const [u, n] of [['n', 'noga'], ['d', 'dalja']] as const) {
        const c = poze.map((p) => p[u]?.c);
        if (!stalna(c)) continue;
        const d = daleko(c[0]!, (z) => z[n].glezanj);
        if (d > 0.03) dodaj(`${n} ${d.toFixed(3)} m away`);
      }
    })).toEqual([]);
  });

  it('run on the rails of a Smith machine, and hang from straps that keep their length', () => {
    expect(lose((ime, dodaj) => {
      const p = POKRETI[ime], smith = p.oprema?.find((o) => o.v === 'smith'), trx = p.oprema?.find((o) => o.v === 'trx'), kabel = p.oprema?.find((o) => o.v === 'kabel');
      const t = tijela(ime);
      if (smith) {
        const s = p.oprema!.find((o) => o.v === 'sipka')!;
        const od = Math.max(...t.map((z) => Math.abs(mjestoSipke(z, s)[0] - smith.x)));
        if (od > 0.03) dodaj(`the bar is ${od.toFixed(3)} m off the rails`);
      }
      if (trx) {
        const L = t.map((z) => { const m = trx.na === 'ruka' ? z.ruka.hvat : (trx.na === 'dalje' ? z.dalja : z.noga).glezanj; return Math.hypot(m[0] - trx.od[0], m[1] - trx.od[1]); });
        if (Math.max(...L) - Math.min(...L) > 0.04) dodaj(`the straps stretch by ${(Math.max(...L) - Math.min(...L)).toFixed(3)} m`);
      }
      // A cable pulls all the time, so the hand never comes to the pulley.
      if (kabel && !kabel.iza) { const L = Math.min(...t.map((z) => { const m = kabel.na ? z.noga.glezanj : z.ruka.hvat; return Math.hypot(m[0] - kabel.od[0], m[1] - kabel.od[1]); })); if (L < 0.2) dodaj(`the cable is only ${L.toFixed(2)} m long`); }
    })).toEqual([]);
  });

  it('stay above the floor', () => {
    expect(lose((ime, dodaj) => {
      let y = 9;
      for (let i = 0; i < FAZA; i += 3) for (const t of tockeBok(slozi(pozaU(POKRETI[ime], faze[i])))) y = Math.min(y, t[1]);
      if (y < -0.09) dodaj(y.toFixed(3));
    })).toEqual([]);
  });

  it('bend knees and elbows only the way they bend', () => {
    expect(lose((ime, dodaj) => {
      let najmanjeK = 99, najviseK = -99, lakat = 99;
      for (const t of tijela(ime)) {
        for (const n of [t.noga, t.dalja]) { const k = n.k1 - n.k2; najmanjeK = Math.min(najmanjeK, k); najviseK = Math.max(najviseK, k); }
        // Where the arm points out to the side, the angle seen from here isn't the elbow's.
        if (t.ruka.s1 > 0.93 && t.ruka.s2 > 0.93) lakat = Math.min(lakat, t.ruka.k2 - t.ruka.k1);
      }
      if (najmanjeK < -9) dodaj(`knee bends back ${najmanjeK.toFixed(0)}`);
      if (najviseK > 178) dodaj(`knee folds ${najviseK.toFixed(0)}`);
      if (lakat < -20) dodaj(`elbow bends back ${lakat.toFixed(0)}`);
    })).toEqual([]);
  });

  it('move without a jump, and end where they began', () => {
    const N = 240, zadnji = (t: Tijelo) => [t.kuk, t.vrat, t.noga.koljeno, t.noga.glezanj, t.dalja.koljeno, t.dalja.glezanj, t.ruka.lakat, t.ruka.hvat, t.daljaRuka.lakat, t.daljaRuka.hvat];
    expect(lose((ime, dodaj) => {
      const t = Array.from({ length: N + 1 }, (_, i) => zadnji(slozi(pozaU(POKRETI[ime], i / N))));
      let skok = 0;
      for (let i = 1; i <= N; i++) for (let j = 0; j < t[0].length; j++) skok = Math.max(skok, Math.hypot(t[i][j][0] - t[i - 1][j][0], t[i][j][1] - t[i - 1][j][1]));
      const kraj = Math.max(...t[0].map((q, j) => Math.hypot(q[0] - t[N][j][0], q[1] - t[N][j][1])));
      const brzina = (skok * N) / trajanje(POKRETI[ime]);
      if (brzina > NAJBRZE) dodaj(`${brzina.toFixed(1)} m/s`);
      if (kraj > 1e-6) dodaj('does not close');
    })).toEqual([]);
  });

  it('seen from the front keep their joints together too', () => {
    const o: string[] = [];
    for (const [ime, p] of Object.entries(SPRIJEDA)) {
      const N = 240, t = Array.from({ length: N + 1 }, (_, i) => { const z = sloziPrednji(pozaU(p, i / N)); return [z.zdjelica, z.vrat, z.glava, z.l.koljeno, z.l.glezanj, z.d.koljeno, z.d.glezanj, z.l.lakat, z.l.saka, z.d.lakat, z.d.saka]; });
      if (t.flat(2).some((x) => !Number.isFinite(x))) o.push(`${ime}: not a number`);
      let skok = 0;
      for (let i = 1; i <= N; i++) for (let j = 0; j < t[0].length; j++) skok = Math.max(skok, Math.hypot(t[i][j][0] - t[i - 1][j][0], t[i][j][1] - t[i - 1][j][1]));
      const brzina = (skok * N) / trajanje(p);
      if (brzina > NAJBRZE) o.push(`${ime}: ${brzina.toFixed(1)} m/s`);
    }
    expect(o).toEqual([]);
  });

  it('go down and up at the same, even speed', () => {
    expect(jednako(0)).toBe(0);
    expect(jednako(1)).toBeCloseTo(1, 10);
    expect(jednako(0.5)).toBeCloseTo(0.5, 10);
    expect(jednako(0.6) - jednako(0.5)).toBeCloseTo(jednako(0.5) - jednako(0.4), 10);
  });

  it('are shown from the side they are clearest from, and squats from all sides', () => {
    expect(prikaz('cucanj')?.pocetni).toBe('bok');
    expect(Object.keys(prikaz('cucanj')!.pogledi).sort()).toEqual(['bok', 'prednji', 'straznji']);
    expect(Object.keys(prikaz('bench')!.pogledi)).toEqual(['bok']);
    expect(prikaz('lateralno')?.pogledi.bok).toBeUndefined();
    expect(prikaz('running')).toBeNull();
    for (const v of VJEZBE) {
      const p = prikaz(v.id);
      if (!p) continue;
      expect(p.pogledi[p.pocetni], v.id).toBeDefined();
      for (const c of Object.values(p.pogledi)) expect(Object.values(c.okvir).slice(0, 4).every((x) => Number.isFinite(x as number)), v.id).toBe(true);
    }
  });
});
