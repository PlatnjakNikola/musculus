import type { Oprema, Pokret, Poza, RukaPoza, Tocka } from '../../lib/pokret/tipovi';
import { okreni } from '../../lib/pokret/zglobovi';
import { naSipci } from './gore';
import { mostTrup, NA_KUKOVIMA, plus, prsti, ravno, RUKA, RUKA_DLAN, tijelo, type Pokreti } from './pomoc';
import { podlaktice } from './trup';

/** Where the straps hang from. */
const VRH = 2.3;
const DOSEG = RUKA - 0.01;
/** From the ankle to the shoulder. */
const TIJELO = 1.303;
const RAD = Math.PI / 180;
const trx = (x: number, na: 'ruka' | 'stopalo' | 'dalje' = 'ruka'): Oprema => ({ v: 'trx', od: [x, VRH], na });
/** The value between a and b where f crosses zero. */
function nadji(f: (x: number) => number, a: number, b: number): number {
  const znak = Math.sign(f(a));
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (Math.sign(f(m)) === znak) a = m; else b = m; }
  return (a + b) / 2;
}

/** Leaning back on the heels, the handles in one place: the body comes up to them as one straight piece. */
function natrag(o: { gore: number; hvat: Tocka; z: readonly [number, number]; l: readonly [number, number, number] }): Pokret {
  const g: Tocka = [0.9, 0.11];
  const tijeloPod = (k: number): Omit<Poza, 'a'> & { rame: Tocka } => { const t = k - 90; return { rame: [g[0] - TIJELO * Math.cos(k * RAD), g[1] + TIJELO * Math.sin(k * RAD)], t, n: { k: [-t, -t], s: -t * 0.75 }, g: 4 }; };
  const vrh = tijeloPod(o.gore), H = plus(vrh.rame, okreni([o.hvat[0], o.hvat[1] - 0.522], vrh.t)), D = Math.sqrt(DOSEG ** 2 - (o.z[0] - 0.19) ** 2);
  const dno = nadji((k) => { const r = tijeloPod(k).rame; return Math.hypot(H[0] - r[0], H[1] - r[1]) - D; }, 12, o.gore - 2);
  return { poze: [{ ...tijeloPod(dno), a: { c: H, z: o.z[0], l: o.l } }, { ...vrh, a: { c: H, z: o.z[1], l: o.l } }], oprema: [trx(H[0] + 0.32)] };
}
/** The same with straight arms that open to the sides as the body comes up: they are as far apart as straight arms get. */
function letenje(hvat: Tocka, l0: number): Pokret {
  const p = natrag({ gore: 72, hvat, z: [0.2, 0.2], l: [l0, -1, 0.3] }), [dno, vrh] = p.poze, H = dno.a.c!, n = 5;
  const poze = Array.from({ length: n }, (_, i): Poza => {
    const q = i / (n - 1), t = dno.t + (vrh.t - dno.t) * q, k = (90 + t) * RAD, rame: Tocka = [0.9 - TIJELO * Math.cos(k), 0.11 + TIJELO * Math.sin(k)];
    const z = 0.19 + Math.sqrt(Math.max(0, (DOSEG - 0.004) ** 2 - (H[0] - rame[0]) ** 2 - (H[1] - rame[1]) ** 2));
    return { rame, t, n: { k: [-t, -t], s: -t * 0.75 }, g: 4, a: { c: H, z, l: [l0, -1, 0.3] } };
  });
  return { ...p, poze, s: 3.4 };
}
/** Leaning forward on the toes. */
function naprijed(k: number): Omit<Poza, 'a'> & { rame: Tocka } {
  const g = prsti(0, -62).c;
  return { rame: [g[0] + TIJELO * Math.cos(k * RAD), g[1] + TIJELO * Math.sin(k * RAD)], t: 90 - k, n: { k: [k - 90, k - 90], s: -62 } };
}

/** The feet hang in the straps; they swing round the point the straps hang from. */
const STOPALO_Y = 0.36, NAD_STOPALIMA = 0.1;
const uTrakama = (x: number): Tocka => [x, VRH - Math.sqrt((VRH - STOPALO_Y) ** 2 + NAD_STOPALIMA ** 2 - (x - NAD_STOPALIMA) ** 2)];
const noga = (x = 0) => ({ c: uTrakama(x), s: -118 });
/** The body straight from the ankles to shoulders at height y. */
function ravnoTijelo(y: number, x = 0): Omit<Poza, 'a'> {
  const a = uTrakama(x), k = Math.asin((y - a[1]) / TIJELO), L = 0.7805;
  return { kuk: [a[0] + L * Math.cos(k), a[1] + L * Math.sin(k)], t: 90 - k / RAD, g: -8, n: noga(x) };
}
const VISOKA = RUKA_DLAN + 0.025;
const visoka = ravnoTijelo(VISOKA);
const RAME_X = tijelo(visoka).ruka.rame[0];
const RUKE: RukaPoza = { c: [RAME_X + 0.02, 0.035], dlan: true, s: 90, z: 0.22, l: [-1, 0, 0.5] };
/** The hips at `kuk`, the shoulders still over the hands. */
const nadRukama = (kuk: Tocka, x: number, rame: Tocka = [RAME_X, VISOKA]): Poza => ({ kuk, t: (Math.atan2(rame[0] - kuk[0], rame[1] - kuk[1]) / RAD), g: -8, n: noga(x), a: RUKE });
const skupljen = nadRukama([0.75, 0.66], 0.6);
const NOGE_U_TRAKAMA = [trx(NAD_STOPALIMA, 'stopalo')];

export const TRAKE: Pokreti = {
  trx_row: natrag({ gore: 58, hvat: [0.2, 0.38], z: [0.2, 0.26], l: [-0.6, -1, 0.35] }),
  biceps_curl_trx: natrag({ gore: 66, hvat: [0.13, 0.77], z: [0.19, 0.19], l: [1, -0.2, 0] }),
  y_fly_trx: letenje([0.12, 0.9], 0.3),
  t_fly_trx: letenje([0.1, 0.5], 0.2),
  trx_pull_up: (() => {
    const a: RukaPoza = { c: [0.02, 1.46], z: 0.24, l: [0.5, -1, 0.4] }, n = { c: [0.34, 0.11] as Tocka, s: 22 };
    return { poze: [{ rame: [0, 0.89], t: 2, n, a }, { rame: [-0.07, 1.32], t: -8, n, a }], oprema: [trx(0.02)] };
  })(),
  trx_chest_press: (() => {
    const g = naprijed(62), H = plus(g.rame, okreni([DOSEG, -0.05], g.t));
    const k = nadji((q) => { const p = naprijed(q); return okreni([H[0] - p.rame[0], H[1] - p.rame[1]], -p.t)[0] - 0.12; }, 20, 60);
    return { poze: [g, naprijed(k)].map((p, i) => ({ ...p, a: { c: H, z: i ? 0.3 : 0.22, l: [-1, -0.2, 0.8] } })), oprema: [trx(g.rame[0] - 0.3)] };
  })(),
  trx_triceps_extension: naSipci(100, 86, 175, { oprema: () => trx(-0.55) }),
  trx_ab_rollout: (() => {
    const g = naprijed(64), d = naprijed(42), A: Tocka = [g.rame[0] - 0.12, VRH], ruka = (k: number): RukaPoza => ({ k: [k, k] });
    const H = (p: { rame: Tocka }, k: number): Tocka => [p.rame[0] + Math.sin(k * RAD) * RUKA, p.rame[1] - Math.cos(k * RAD) * RUKA], L = (h: Tocka) => Math.hypot(h[0] - A[0], h[1] - A[1]);
    // The straps don't stretch: the arms go up as far as the lean lets them.
    const k = nadji((q) => L(H(d, q)) - L(H(g, 76)), 90, 178);
    return { poze: [{ ...g, a: ruka(76) }, { ...d, a: ruka(k) }], oprema: [trx(A[0])] };
  })(),
  trx_squat: {
    poze: [{ t: 2, n: { k: [4, -3] }, a: { c: [0.47, 1.13], z: 0.17, l: [-0.2, -1, 0.2] } }, { t: 15, n: { k: [87, -26] }, a: { c: [0.47, 1.13], z: 0.17, l: [-0.2, -1, 0.2] } }],
    oprema: [trx(1.1)]
  },
  trx_reverse_lunge: (() => {
    const a: RukaPoza = { c: [0.27, 1.08], z: 0.17, l: [-0.4, -1, 0.3] }, n = { ...ravno(0), s: 0 };
    return { poze: [{ kuk: [0, 0.905], t: 2, n, d: n, a }, { kuk: [-0.12, 0.76], t: 5, n, d: { c: [-0.4, 0.3], s: -40 }, a }, { kuk: [-0.27, 0.53], t: 6, n, d: prsti(-0.56, -56), a }], oprema: [trx(0.95)] };
  })(),
  trx_suspended_lunge: (() => {
    const A = -0.55, L = VRH - 0.46, d = (x: number) => ({ c: [x, VRH - Math.sqrt(L * L - (x - A) ** 2)] as Tocka, s: -108 }), n = { ...ravno(0), s: 0 };
    return { poze: [{ kuk: [-0.04, 0.86], t: 6, n, d: d(-0.5), a: NA_KUKOVIMA.a }, { kuk: [-0.3, 0.53], t: 14, n, d: d(-0.98), a: NA_KUKOVIMA.a }], oprema: [trx(A, 'dalje')] };
  })(),
  trx_glute_bridge: { poze: [0.12, 0.44].map((y) => ({ ...mostTrup(y), n: { c: [0.92, 0.42], s: 66 }, a: { c: [0.46, 0.04], dlan: true, s: 90, z: 0.3, l: [0, 0, 1] } })), oprema: [trx(0.95, 'stopalo')] },
  trx_plank: (() => { const p: Poza = { ...ravnoTijelo(0.33), a: podlaktice }; return { poze: [p, { ...p, b: 1.6 }], s: 4, oprema: NOGE_U_TRAKAMA }; })(),
  trx_knee_tuck: { poze: [{ ...visoka, a: RUKE }, skupljen], oprema: NOGE_U_TRAKAMA },
  trx_atomic_push_up: { poze: [{ ...ravnoTijelo(0.18), a: RUKE }, { ...visoka, a: RUKE }, skupljen], s: 5.2, oprema: NOGE_U_TRAKAMA },
  trx_mountain_climber: (() => {
    const p = { ...nadRukama([0.77, 0.53], 0), n: noga(0.02) }, skupi = noga(0.64);
    return { poze: [{ ...p, n: skupi, d: noga(0.02) }, { ...p, d: skupi }], s: 1.8, oprema: NOGE_U_TRAKAMA };
  })(),
  trx_saw_pike: (() => {
    // The legs stay straight: the hips are where a straight leg from the straps meets the trunk over the hands.
    const vrh = (x: number, r: Tocka): Poza => {
      const s = uTrakama(x), L = 0.777, T = 0.522, dx = r[0] - s[0], dy = r[1] - s[1], D = Math.hypot(dx, dy), q = (L * L - T * T + D * D) / (2 * D), h = Math.sqrt(L * L - q * q);
      return nadRukama([s[0] + (dx * q - dy * h) / D, s[1] + (dy * q + dx * h) / D], x, r);
    };
    return { poze: [nadRukama([0.64, 0.455], -0.14, [RAME_X - 0.15, VISOKA - 0.02]), { ...visoka, a: RUKE }, vrh(0.14, [RAME_X - 0.01, VISOKA + 0.01]), vrh(0.34, [RAME_X - 0.03, VISOKA + 0.015]), { ...vrh(0.54, [RAME_X - 0.05, VISOKA + 0.02]), g: 0 }], s: 5.4, oprema: NOGE_U_TRAKAMA };
  })()
};
