import type { Oprema, Pokret, Poza, RukaPoza, Tocka } from '../../lib/pokret/tipovi';
import { naTijelu, plus, prekoRamena, prsti, ravno, RUKA, tijelo, type Pokreti } from './pomoc';

type BezRuku = Omit<Poza, 'a'>;
const S: Oprema[] = [{ v: 'sipka' }];
// Always partly out to the side, so the elbow comes round the hand and never flips over it.
const VUCA = [-0.35, 0.25, 0.9] as const, POLICA = [0.35, -1, 0.5] as const, LAKTOVI_GORE = [1, 0.1, -0.45] as const, GORE = [0.1, -0.35, 1] as const;
const R = 0.085;
/** All lifts place the body by the hip, so one flows into the next. */
const odStopala = (p: BezRuku): BezRuku => { const t = tijelo(p); return { kuk: t.kuk, t: p.t, b: 0, n: { c: p.glezanj ?? [0, 0.128], s: p.n.s ?? 0 } }; };

const pod = odStopala(prekoRamena(-9, [0.16, 0.805]));
const koljena = odStopala(prekoRamena(-4, [0.135, 1.14]));
const bedra = odStopala({ t: 26, n: { k: [30, -16] } });
const naPrstima: BezRuku = { kuk: [0.03, 0.975], t: -6, b: 0, n: prsti(0.15, -34) };
const stoji = odStopala({ t: 1, n: { k: [3, -2] } });
const nagnut = odStopala({ t: -6, n: { k: [-1, 1] } });
const cucanj = (nagib: number): BezRuku => odStopala({ t: nagib, n: { k: [92, -40] } });
const polu = (nagib: number): BezRuku => odStopala({ t: nagib, n: { k: [48, -24] } });
const plitko = odStopala({ t: 2, n: { k: [32, -22] } });
const raskorak: BezRuku = { kuk: [0.02, 0.76], t: 0, b: 0, n: { ...ravno(0.34), s: 0 } };

const vuci = (p: BezRuku, c: Tocka, z: number): Poza => ({ ...p, a: { c, z, l: VUCA } });
/** On the front of the shoulders: a bar with the elbows up in front of it, dumbbells with the elbows in front of the ribs. */
const polica = (p: BezRuku, bucice = false): Poza => ({ ...p, a: bucice ? { c: naTijelu(p, [0.1, 0.56]), z: 0.21, l: [0.9, -1, 0.25] } : { c: naTijelu(p, [0.07, 0.56]), z: 0.3, l: LAKTOVI_GORE } });
/** On the way up the bar passes close in front of the face. */
const ispredLica = (p: BezRuku, z = 0.28): Poza => ({ ...p, a: { c: naTijelu(p, [0.185, 0.76]), z, l: [0.6, -0.6, 0.5] } });
const iznad = (p: BezRuku, z: number): Poza => { const r = tijelo(p).ruka.rame; return { ...p, a: { c: [r[0] - 0.015, r[1] + RUKA - (z > 0.3 ? 0.06 : 0.02)], z, l: GORE } }; };

const odPoda = (z: number) => [vuci(pod, [0.085, 0.225], z), vuci(koljena, [0.085, 0.56], z)];
const trzaj = (z: number) => vuci(naPrstima, [0.11, z > 0.3 ? 1.06 : 0.98], z);
/** The body drops under the bar while it is still in front of the face. */
const podSipku: Poza = { ...polu(12), a: { c: naTijelu(polu(12), [0.2, 0.86]), z: 0.42, l: [0.5, 0.1, 1] } };
const niz = (poze: Poza[], s?: number, oprema = S): Pokret => ({ poze, s: s ?? 2.8 + poze.length * 0.95, oprema });

/** With a split: the far leg goes back while the bar goes up. */
const uRaskorak = (poze: Poza[]): Poza[] => poze.map((p) => ({ ...p, d: p.d ?? p.n }));
const splitIznad: Poza = { ...iznad(raskorak, 0.3), d: prsti(-0.42, -48) };

/** One or two kettlebells from between the legs. */
const ZAMAH: BezRuku = odStopala({ t: 62, n: { k: [48, -14] } });
const zamahNatrag: Poza = { ...ZAMAH, a: { c: plus(tijelo(ZAMAH).ruka.rame, [-0.3, -0.5]), z: 0.08, l: VUCA } };
const girja = (jedna: boolean): Oprema[] => [{ v: 'girja', jedna, r: R, kut: 'polica' }];
const policaGirja = (p: BezRuku): Poza => ({ ...p, a: { c: naTijelu(p, [0.115, 0.5]), z: 0.2, l: POLICA } });
const mirna: RukaPoza = { k: [2, 12] };
const jednom = (poze: Poza[]): Poza[] => poze.map((p) => ({ ...p, e: mirna }));

export const DIZANJA: Pokreti = {
  clean_barbell: niz([...odPoda(0.24), trzaj(0.24), polica(cucanj(18)), polica(stoji)]),
  power_clean: niz([...odPoda(0.24), trzaj(0.24), polica(polu(10)), polica(stoji)]),
  hang_clean: niz([vuci(koljena, [0.085, 0.56], 0.24), trzaj(0.24), polica(cucanj(18)), polica(stoji)]),
  hang_power_clean: niz([vuci(bedra, [0.12, 0.72], 0.24), trzaj(0.24), polica(polu(10)), polica(stoji)]),
  hang_clean_dumbbell: niz([vuci(koljena, [0.1, 0.56], 0.22), trzaj(0.22), polica(polu(10), true), polica(stoji, true)], undefined, [{ v: 'bucica' }]),
  clean_pull: niz([...odPoda(0.24), trzaj(0.24)]),
  snatch_pull: niz([...odPoda(0.42), trzaj(0.42)]),
  clean_high_pull: niz([...odPoda(0.24), trzaj(0.24), { ...naPrstima, a: { c: [0.13, 1.3], z: 0.24, l: [0.2, 1, 1] } }]),
  high_pull_dumbbell: niz([vuci(koljena, [0.1, 0.56], 0.22), trzaj(0.22), { ...naPrstima, a: { c: [0.15, 1.3], z: 0.22, l: [0.2, 1, 1] } }], undefined, [{ v: 'bucica' }]),
  clean_and_jerk: niz(uRaskorak([...odPoda(0.24), trzaj(0.24), polica(cucanj(18)), polica(stoji), polica(plitko), ispredLica(naPrstima), splitIznad])),
  clean_and_press_barbell: niz([...odPoda(0.24), trzaj(0.24), polica(polu(10)), polica(stoji), ispredLica(nagnut), iznad(stoji, 0.26)]),
  clean_and_press_dumbbell: niz([vuci(pod, [0.1, 0.27], 0.22), vuci(koljena, [0.1, 0.56], 0.22), trzaj(0.22), polica(polu(10), true), polica(stoji, true), iznad(stoji, 0.24)], undefined, [{ v: 'bucica' }]),
  snatch_barbell: niz([...odPoda(0.42), trzaj(0.42), podSipku, iznad(cucanj(22), 0.42), iznad(stoji, 0.42)], 8.8),
  power_snatch: niz([...odPoda(0.42), trzaj(0.42), podSipku, iznad(polu(10), 0.42), iznad(stoji, 0.42)]),
  hang_snatch: niz([vuci(koljena, [0.085, 0.56], 0.42), trzaj(0.42), podSipku, iznad(cucanj(22), 0.42), iznad(stoji, 0.42)]),
  snatch_dumbbell: niz(jednom([vuci(pod, [0.1, 0.27], 0.1), vuci(koljena, [0.1, 0.56], 0.14), { ...naPrstima, a: { c: [0.14, 1.2], z: 0.2, l: [0, 1, 0.8] } }, iznad(polu(10), 0.2), iznad(stoji, 0.2)]), undefined, [{ v: 'bucica', jedna: true }]),
  push_jerk: niz([polica(stoji), polica(plitko), ispredLica(naPrstima), iznad(plitko, 0.26), iznad(stoji, 0.26)]),
  split_jerk: niz(uRaskorak([polica(stoji), polica(plitko), ispredLica(naPrstima), splitIznad])),
  double_kettlebell_split_jerk: niz(uRaskorak([policaGirja(stoji), policaGirja(plitko), splitIznad]), undefined, girja(false)),
  thruster_barbell: niz([iznad(stoji, 0.26), ispredLica(nagnut), polica(stoji), polica(cucanj(18))], 4.6),
  thruster_dumbbell: niz([iznad(stoji, 0.24), polica(stoji, true), polica(cucanj(18), true)], 4, [{ v: 'bucica' }]),
  wall_ball: { ...niz([{ ...stoji, a: { c: [0.2, 1.93], z: 0.1, l: [0.3, -1, 0.4] } }, { ...stoji, a: { c: naTijelu(stoji, [0.2, 0.48]), z: 0.1, l: [0.1, -1, 0.4] } }, { ...cucanj(22), a: { c: naTijelu(cucanj(22), [0.2, 0.48]), z: 0.1, l: [0.1, -1, 0.4] } }], 4, [{ v: 'medicinka' }, { v: 'zid', x: 0.62 }]) },
  kb_clean: niz(jednom([zamahNatrag, vuci(naPrstima, [0.16, 0.98], 0.18), policaGirja(stoji)]), 3.4, girja(true)),
  double_kettlebell_dead_clean: niz([vuci(pod, [0.1, 0.235], 0.16), vuci(naPrstima, [0.16, 0.98], 0.18), policaGirja(stoji)], 3.6, girja(false)),
  kb_snatch: niz(jednom([zamahNatrag, vuci(naPrstima, [0.26, 1.1], 0.18), iznad(stoji, 0.2)]), 3.6, girja(true)),
  double_kettlebell_swing_snatch: niz([zamahNatrag, vuci(naPrstima, [0.26, 1.1], 0.18), iznad(stoji, 0.2)], 3.6, girja(false)),
  double_kettlebell_dead_split_snatch: niz(uRaskorak([vuci(pod, [0.1, 0.235], 0.16), vuci(naPrstima, [0.26, 1.1], 0.18), { ...iznad(raskorak, 0.2), d: prsti(-0.42, -48) }]), 3.8, girja(false)),
  kb_clean_and_press: niz(jednom([zamahNatrag, vuci(naPrstima, [0.16, 0.98], 0.18), policaGirja(stoji), iznad(stoji, 0.2)]), 4.4, girja(true)),
  kb_clean_and_jerk: niz(jednom([zamahNatrag, vuci(naPrstima, [0.16, 0.98], 0.18), policaGirja(stoji), policaGirja(plitko), iznad(plitko, 0.2), iznad(stoji, 0.2)]), 5.6, girja(true)),
  kb_lunge_press: {
    poze: [
      { ...policaGirja(stoji), d: stoji.n },
      { ...policaGirja({ kuk: [0.02, 0.56], t: 5, b: 0, n: { ...ravno(0.34), s: 0 } }), d: prsti(-0.36, -56) },
      { ...iznad({ kuk: [0.02, 0.56], t: 5, b: 0, n: { ...ravno(0.34), s: 0 } }, 0.2), d: prsti(-0.36, -56) }
    ].map((p) => ({ ...p, e: mirna })), oprema: girja(true), s: 4.6
  },
  kb_offset_reverse_lunge_press: (() => {
    // The leg on the kettlebell's side steps back; the press comes when both feet are together again.
    const s = { ...stoji, b: 0 }, polozi = (p: Poza, d: Poza['n']): Poza => ({ ...p, d, a: mirna, e: p.a });
    return {
      poze: [polozi(policaGirja(s), s.n), polozi(policaGirja({ kuk: [-0.32, 0.56], t: 5, b: 0, n: { ...ravno(0), s: 0 } }), prsti(-0.7, -56)), polozi(policaGirja(s), s.n), polozi(iznad(s, 0.2), s.n)],
      oprema: [{ v: 'girja', jedna: 'dalja', r: R, kut: 'polica' }], s: 5.4
    };
  })(),
};
