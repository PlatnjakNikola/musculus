import type { Oprema, Pokret, Poza, Tocka } from '../../lib/pokret/tipovi';
import { okreni, slozi, smjer } from '../../lib/pokret/zglobovi';
import { lezeciPotisak, potisakIznad, slijeganje } from './gore';
import { most } from './noge';
import { naTijelu, NA_LEDJIMA, prsti, ravno, ravnoteza, RUKA, tijelo, type Pokreti } from './pomoc';

const S: Oprema = { v: 'sipka' };
const NA_LEDJIMA_TOCKA: Tocka = [-0.1, 0.535];
const DOSEG = RUKA - 0.012;
/** How far up (or down) a straight arm gets when the hand has to stay above x. */
const visina = (rame: Tocka, x: number, z: number) => Math.sqrt(DOSEG ** 2 - (x - rame[0]) ** 2 - (z - 0.19) ** 2);
const naRavnalu = (poze: Poza[], x: number, ostalo: Oprema[] = [S], s?: number): Pokret => ({ poze, oprema: [{ v: 'smith', x }, ...ostalo], s });

/** On a bench, the bar straight up from where it touches the chest. */
function potisak(t: number, dolje: Tocka, z = 0.33, van = 1): Pokret {
  const p = lezeciPotisak({ t, dolje, z, van }), [g, d] = p.poze, [x] = d.a.c!, r = tijelo(g).ruka.rame;
  return naRavnalu([{ ...g, a: { ...g.a, c: [x, r[1] + visina(r, x, z)] } }, d], x, [...p.oprema!]);
}
/** Bent over at 45 degrees, the bar straight up to the ribs. */
function veslanje(cilj: Tocka, z: number, van: number): Pokret {
  const p: Omit<Poza, 'a'> = { t: 50, n: { k: [34, -14] } }, [x, y] = naTijelu(p, cilj), r = tijelo(p).ruka.rame, l = [-0.6, 0.9, van] as const;
  return naRavnalu([{ ...p, a: { c: [x, r[1] - visina(r, x, z)], z, l } }, { ...p, a: { c: [x, y], z, l } }], x);
}
/** The bar on the back stays above one line; the legs do what they do and the trunk leans to match. */
const podSipkom = (n: readonly (readonly [number, number])[], x: number, s?: number): Pokret =>
  naRavnalu(n.map((k) => ({ t: ravnoteza(k, NA_LEDJIMA_TOCKA, x), n: { k }, a: NA_LEDJIMA.a })), x, [...NA_LEDJIMA.o], s);
/** One foot in front, one behind; the hips go straight down between them. */
function raskorak(naKlupi: boolean): Pokret {
  const t = 4, x = okreni(NA_LEDJIMA_TOCKA, t)[0], d = naKlupi ? { c: [-0.66, 0.467] as Tocka, s: -172 } : prsti(-0.36, -52);
  return naRavnalu([0.79, 0.5].map((y) => ({ kuk: [0, y], t, n: { ...ravno(0.32), s: 0 }, d, a: NA_LEDJIMA.a })), x,
    [...(naKlupi ? [{ v: 'klupa', od: [-1.0, 0.39], do: [-0.62, 0.39] } as Oprema] : []), ...NA_LEDJIMA.o]);
}
const slijezi = (iza: boolean): Pokret => { const p = slijeganje([S], { iza }); return naRavnalu([...p.poze], slozi(p.poze[0]).ruka.hvat[0], [S], p.s); };

export const SMITH: Pokreti = {
  smith_kosi: potisak(-54, [0.175, 0.43]),
  bench_press_smith: potisak(-90, [0.175, 0.37]),
  close_grip_bench_smith: potisak(-90, [0.175, 0.32], 0.2, 0.35),
  decline_bench_press_smith: potisak(-108, [0.175, 0.32]),
  shoulder_press_smith: (() => {
    const p = potisakIznad({ sjedi: true, t: -8, od: [0.16, 0.58], z: 0.32 }), [d, g] = p.poze, [x] = d.a.c!, r = tijelo(g).ruka.rame;
    return naRavnalu([d, { ...g, a: { ...g.a, c: [x, r[1] + visina(r, x, 0.32)] } }], x, [...p.oprema!]);
  })(),
  bent_over_row_smith: veslanje([0.15, 0.2], 0.27, 0.4),
  reverse_grip_bent_over_row_smith: veslanje([0.13, 0.11], 0.2, 0.1),
  shrug_smith: slijezi(false),
  behind_the_back_shrug_smith: slijezi(true),
  upright_row_smith: (() => {
    const p: Omit<Poza, 'a'> = { t: 1, n: { k: [2, -2] } }, r = tijelo(p).ruka.rame, x = 0.125, l = [0.25, 1, 1] as const;
    return naRavnalu([{ ...p, a: { c: [x, r[1] - visina(r, x, 0.24)], z: 0.24, l } }, { ...p, a: { c: [x, naTijelu(p, [0, 0.335])[1]], z: 0.24, l } }], x);
  })(),
  // The feet a little in front of the bar.
  squat_smith: podSipkom([[3, -1], [32, -11], [61, -21], [88, -30]], -0.07, 3.4),
  good_morning_smith: podSipkom([[2, 0], [45, 17]], -0.07),
  lunge_smith: raskorak(false),
  bulgarian_split_squat_smith: raskorak(true),
  standing_calf_raise_smith: (() => {
    const h = 0.12, stopala = [prsti(0.12, 18, h), prsti(0.12, -38, h)], x = stopala[0].c[0] - 0.06;
    return naRavnalu(stopala.map((q) => ({ glezanj: q.c, t: ravnoteza([1, -1], NA_LEDJIMA_TOCKA, x - q.c[0]), n: { k: [1, -1], s: q.s }, a: NA_LEDJIMA.a })), x, [{ v: 'kutija', x: 0.2, w: 0.3, h }, ...NA_LEDJIMA.o], 2.6);
  })(),
  rdl_smith: (() => {
    const x = 0.1, l = [-0.4, 0, 0.2] as const;
    return naRavnalu(([[2, 4, -3], [72, 28, -5]] as const).map(([t, a, b]) => { const p: Omit<Poza, 'a'> = { t, n: { k: [a, b] } }, r = tijelo(p).ruka.rame; return { ...p, a: { c: [x, r[1] - visina(r, x, 0.22)], z: 0.22, l } }; }), x);
  })(),
  hip_thrust_smith: (() => {
    const p = most({ klupa: true, naBokove: true, oprema: [S] }), x = p.poze[1].a.c![0];
    // The back slides a little on the bench, so the hips go straight up.
    return naRavnalu(p.poze.map((q) => { const dx = x - q.a.c![0]; return { ...q, kuk: [q.kuk![0] + dx, q.kuk![1]], a: { ...q.a, c: [x, q.a.c![1]] } }; }), x, [...p.oprema!]);
  })(),
  sissy_squat_smith: (() => {
    const dno = prsti(0.12, -36), [x] = okreni(NA_LEDJIMA_TOCKA, 0), kut = 20;
    // Knees, hips and trunk lean back in one line; the shins make up for it, so the bar stays over the feet.
    const goljenica = (Math.asin((x - dno.c[0] + smjer(kut)[0] * 0.396 - okreni(NA_LEDJIMA_TOCKA, -kut)[0]) / 0.385) * 180) / Math.PI;
    return naRavnalu([{ glezanj: ravno(0).c, t: 0, n: { k: [0, 0], s: 0 }, a: NA_LEDJIMA.a }, { glezanj: dno.c, t: -kut, n: { k: [kut, -goljenica], s: dno.s }, a: NA_LEDJIMA.a }], x, [...NA_LEDJIMA.o]);
  })(),
  glute_kickback_smith: (() => {
    const x = -0.4, p = (y: number): Poza => ({ kuk: [0, 0.456], t: 104, g: -20, n: { c: [x, y], s: 180 }, d: { k: [0, -90], s: -166 }, a: { k: [0, 90], dlan: true, s: 90 } });
    return naRavnalu([p(0.56), p(0.84)], x - 0.05, [{ v: 'sipka', na: 'stopalo' }]);
  })()
};
