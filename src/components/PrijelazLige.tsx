import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useNatrag } from '../lib/android';
import { naPozornicu } from '../lib/pozornica';
import type { StanjeRanga } from '../lib/rangLiga';
import { vibriraj } from '../lib/vibracija';
import { zvukRanga } from '../lib/zvuk';
import { Ikona } from './Ikona';
import { CrticeTreninga, Pecati, stoTreba, TrakaLige } from './LigaBoss';
import { LIGE } from './LigaDijelovi';
import { bojaLige, GrbLige } from './LigaPrikaz';
import { prevedi } from '../lib/jezik';

const mirnije = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const niz = (n: number) => Array.from({ length: n }, (_, i) => i);
const ZLATO = 'var(--gold-fill)';

/** A moment of the film: seconds, what changes, and how it moves on to the next one. */
type Kadar = [number, Record<string, string | number>, string?];
const ULAZ = 'cubic-bezier(.55,0,.9,.4)', IZLAZ = 'cubic-bezier(.12,.8,.25,1)', MEKO = 'cubic-bezier(.65,0,.3,1)', OPRUGA = 'cubic-bezier(.2,1.7,.4,1)';
const na = (x: number, y: number, mjerilo = 1, okret = 0) => `translate(${x}px, ${y}px) scale(${mjerilo}) rotate(${okret}deg)`;

/** Seconds from the first new PR's stamp to the end, and the moments sound and the dark stage hang on. */
const KRAJ = 7.8, BLJESAK = 4, MRAK = [2.5, 6.95], NASTAVAK = 4.9;
/** Between two stamps, when the workout brought more than one of the PRs. */
const RAZMAK = 0.35;
/** How many of the boss's PRs the last workout brought. */
const noviPr = ({ boss }: StanjeRanga) => Math.max(1, boss ? boss.potrebno - boss.pr.length : 1);

/**
 * Up a league, as one unbroken move. The last PRs come down as stamps, fly into the boss and shake it; the page goes dark,
 * the boss rises to the middle and draws your old crest into itself; light gathers, a flash, and it stands there as yours,
 * with its name. Then crest and name come down into the new league's card, and the page is light again around it.
 * Without motion it simply shows that card.
 */
export function PrijelazLige({ prije, poslije, onZatvori }: { prije: StanjeRanga; poslije: StanjeRanga; onZatvori: () => void }) {
  useNatrag(true, onZatvori);
  const [mirno] = useState(mirnije);
  // Places are measured, so the film waits for the letters.
  const [spremno, setSpremno] = useState(false);
  useEffect(() => {
    let zivo = true;
    const kreni = () => { if (zivo) setSpremno(true); };
    Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 600))]).then(kreni, kreni);
    return () => { zivo = false; };
  }, []);
  const ime = LIGE[poslije.liga][0];
  return (
    <main className="prijelaz-lige" style={{ '--boss': bojaLige(poslije.liga), '--pl-dno': `${NASTAVAK + (noviPr(prije) - 1) * RAZMAK}s` } as CSSProperties}>
      <h1 className="sr">{prevedi('New league: {0}', ime)}</h1>
      <p className="sr" role="status">{prevedi('Boss beaten. You\'re in {0} League now.', ime)}</p>
      {mirno ? <NovaKartica r={poslije} grb /> : spremno && <Film prije={prije} poslije={poslije} />}
      <button type="button" className="ikona-gumb pl-zatvori" aria-label={prevedi('Close')} onClick={onZatvori}><Ikona ime="zatvori" velicina={18} /></button>
      <div className="dno ploca"><button type="button" className="gumb glavni" onClick={onZatvori}>{prevedi('Continue')}</button></div>
    </main>
  );
}

/** Where it all ends: the new league's card with its empty bar. The film lands its own crest, tag and name on the empty places. */
function NovaKartica({ r, grb = false }: { r: StanjeRanga; grb?: boolean }) {
  const skriveno = grb ? undefined : ({ visibility: 'hidden' } as const);
  return (
    <div className="pl-blok pl-nova">
      <section className="liga-hero" style={{ '--liga': bojaLige(r.liga) } as CSSProperties}>
        <span className="pl-mj-grb" style={{ width: 150, height: 150 }}>{grb && <GrbLige liga={r.liga} divizija={r.divizija} velicina={150} sjaj />}</span>
        <span className="oznaka-promaknut pl-mj-oznaka" style={skriveno}>{prevedi('Promoted')}</span>
        <span className="liga-hero-mjesto pl-mj-ime" style={skriveno}>{LIGE[r.liga][0]}</span>
      </section>
      <div className="liga-dolje"><TrakaLige r={r} /></div>
    </div>
  );
}

function Film({ prije, poslije }: { prije: StanjeRanga; poslije: StanjeRanga }) {
  const okvir = useRef<HTMLDivElement>(null);
  const boja = bojaLige(poslije.liga), ime = LIGE[poslije.liga][0];
  const b = prije.boss ?? { liga: poslije.liga, potrebno: 1, pr: [], treninga: 0, rok: 1, od: '' };
  const novih = noviPr(prije);
  const pomak = (novih - 1) * RAZMAK;

  useEffect(() => {
    let makni: (() => void) | undefined;
    const za = (s: number, f: () => void) => window.setTimeout(f, s * 1000);
    const satovi = [
      ...niz(novih).map((i) => za(1.1 + i * RAZMAK, () => vibriraj(30))),
      // The hit lands with the flash.
      za(BLJESAK + pomak, () => { zvukRanga(); vibriraj([30, 40, 30, 40, 220]); }),
      za(MRAK[0] + pomak, () => { makni = naPozornicu(); }),
      za(MRAK[1] + pomak, () => { makni?.(); makni = undefined; })
    ];
    return () => { satovi.forEach(clearTimeout); makni?.(); };
  }, [novih, pomak]);

  useLayoutEffect(() => {
    const F = okvir.current!;
    const $ = (s: string) => F.querySelector<HTMLElement>(s)!, $$ = (s: string) => [...F.querySelectorAll<HTMLElement>(s)];
    const o = F.getBoundingClientRect(), W = o.width, H = o.height;
    // On a short screen the cards shrink to fit, with their crests.
    const stara = $('.pl-stara'), nova = $('.pl-nova');
    const stane = (el: HTMLElement, dolje: number) => Math.min(1, (H - el.offsetTop - dolje) / el.offsetHeight);
    const ks = stane(stara, 20), kn = stane(nova, 100);
    stara.style.transform = `scale(${ks})`; nova.style.transform = `scale(${kn})`;
    const sredina = (s: string) => { const r = $(s).getBoundingClientRect(); return [r.left - o.left + r.width / 2, r.top - o.top + r.height / 2] as const; };
    const [sx, sy] = sredina('.pl-mj-stari'), [bx, by] = sredina('.pl-mj-boss'), [nx, ny] = sredina('.pl-mj-grb'), [, oy] = sredina('.pl-mj-oznaka'), [, iy] = sredina('.pl-mj-ime');
    const P = $$('.pl-stara .boss-pecati b').map((el) => { const r = el.getBoundingClientRect(); return [r.left - o.left + r.width / 2, r.top - o.top + r.height / 2] as const; });

    /** The crest at the height of it: 250 px on a phone, less where there is less room. Everything flying is sized by it. */
    const V = Math.min(250, W * 0.64, H * 0.294), f = V / 250, X = W / 2, Y = H * 0.373;
    const trajanje = KRAJ + 0.8 + pomak, animacije: Animation[] = [];
    // What a moment doesn't say, it keeps from the one before.
    const a = (el: HTMLElement, kadrovi: Kadar[]) => {
      let sve: Record<string, string | number> = {};
      const k = kadrovi.map(([t, sto, kako]) => ({ ...(sve = { ...sve, ...sto }), offset: Math.min(1, Math.max(0, t / trajanje)), easing: kako ?? 'linear' }));
      if (k[0].offset > 0) k.unshift({ ...k[0], offset: 0, easing: 'linear' });
      if (k[k.length - 1].offset < 1) k.push({ ...k[k.length - 1], offset: 1 });
      animacije.push(el.animate(k, { duration: trajanje * 1000, fill: 'both' }));
    };
    const S = pomak;
    const trese = (t: number, dugo: number, jako: number): Kadar[] => niz(9).map((i) => [t + (dugo * i) / 8, {
      transform: i === 8 ? 'translate(0px, 0px)' : `translate(${(i % 2 ? 1 : -1) * jako * (1 - i / 8)}px, ${((i % 3) - 1) * jako * 0.8 * (1 - i / 8)}px)`
    }]);
    a($('.pl-sve'), [[1.05, { transform: 'translate(0px, 0px)' }], ...trese(1.1, 0.25, 5), ...niz(novih - 1).flatMap((i) => trese(1.1 + (i + 1) * RAZMAK, 0.25, 5)), ...trese(4 + S, 0.5, 13)]);

    // The new PRs: each stamp comes down on its empty place, then all of them fly into the boss.
    const polet = b.potrebno === 1 ? [2.35] : b.potrebno === 2 ? [2.2, 2.35] : [2.05, 2.2, 2.35];
    $$('.pl-pecat').forEach((el, i) => {
      const [x, y] = P[i], w = el.offsetWidth / 2, h = el.offsetHeight / 2, red = i - b.pr.length, t = polet[i] + S, k: Kadar[] = [];
      if (red >= 0) {
        const p = 1.1 + red * RAZMAK;
        k.push([p - 0.25, { transform: na(x - w, y - h, 3.4 * ks, 18), opacity: 0 }, ULAZ], [p - 0.15, { opacity: 1 }, ULAZ], [p, { transform: na(x - w, y - h, 0.86 * ks, -4) }, IZLAZ], [p + 0.2, { transform: na(x - w, y - h, ks, -4) }]);
      } else k.push([0, { transform: na(x - w, y - h, ks, -4), opacity: 1 }]);
      k.push([t - 0.16, { transform: na(x - w, y - h, ks, -4) }, IZLAZ], [t, { transform: na(x - w, y - h + 16, 1.16 * ks, -12) }, ULAZ], [t + 0.3, { transform: na(bx - w, by - h, 0.45 * ks, 210) }], [t + 0.31, { opacity: 0 }]);
      a(el, k);
    });
    niz(novih).forEach((r) => {
      const [x, y] = P[b.potrebno - novih + r], p = 1.1 + r * RAZMAK;
      a($(`.pl-krug-${r}`), [[p - 0.02, { opacity: 0, transform: na(x, y, 0.15) }], [p, { opacity: 1 }, IZLAZ], [p + 0.5, { opacity: 0, transform: na(x, y, 0.95) }]]);
      $$(`.pl-mrvica-${r}`).forEach((el, i, svi) => {
        const kut = (i / svi.length) * Math.PI * 2, d = 46 + (i % 3) * 18;
        a(el, [[p - 0.02, { opacity: 0, transform: na(x, y, 0.4) }], [p, { opacity: 1 }, IZLAZ], [p + 0.55, { opacity: 0, transform: na(x + Math.cos(kut) * d, y + Math.sin(kut) * d, 1, 120) }]]);
      });
    });
    // The words change on the last hit, then make room.
    a($('.pl-prije'), [[1.12 + S, { opacity: 1, transform: 'scale(1)' }, ULAZ], [1.28 + S, { opacity: 0, transform: 'scale(.92)' }]]);
    a($('.pl-poslije'), [[1.2 + S, { opacity: 0, transform: 'scale(1.3)' }, IZLAZ], [1.5 + S, { opacity: 1, transform: 'scale(1)' }], [2.02 + S, { opacity: 1 }, ULAZ], [2.3 + S, { opacity: 0 }]]);
    a($('.pl-stara .boss-treninzi'), [[1.12 + S, { opacity: 1 }], [1.4 + S, { opacity: 0 }]]);
    a($('.pl-stara .boss-pecati'), [[1.95 + S, { opacity: 1 }], [2.3 + S, { opacity: 0 }]]);

    // Dark comes over the page and leaves with the new card already in its place.
    a($('.pl-mrak'), [[2.2 + S, { opacity: 0 }, MEKO], [2.95 + S, { opacity: 0.95 }], [6.5 + S, { opacity: 0.95 }, MEKO], [7.35 + S, { opacity: 0 }]]);
    a(stara, [[3.2 + S, { opacity: 1 }], [3.4 + S, { opacity: 0 }]]);
    a(nova, [[4.4 + S, { opacity: 0 }], [4.6 + S, { opacity: 1 }]]);
    a($('.pl-nova .liga-dolje'), [[7 + S, { opacity: 0, transform: 'translateY(26px)' }, IZLAZ], [7.6 + S, { opacity: 1, transform: 'translateY(0px)' }]]);

    // The boss shakes under every stamp, then rises to the middle; the old crest is drawn into it.
    const s0 = (150 / 250) * ks, s1 = (116 / 250) * ks;
    a($('.pl-stari'), [[2.55 + S, { transform: na(sx, sy, s0), filter: 'brightness(1)', opacity: 1 }, MEKO], [2.8 + S, { transform: na(sx, sy - 14, s0 * 1.06), filter: 'brightness(1.25)' }, ULAZ], [3.3 + S, { transform: na(X, Y, 0.08, 40), filter: 'brightness(2)', opacity: 1 }], [3.32 + S, { opacity: 0 }]]);
    const udarci: Kadar[] = polet.flatMap((t, i): Kadar[] => [[t + S + 0.29, { transform: na(bx, by, s1) }, IZLAZ], [t + S + 0.33, { transform: na(bx + (i % 2 ? 5 : -5), by + 7, s1 * 1.13, i % 2 ? 4 : -4) }, IZLAZ]]);
    const drhti: Kadar[] = niz(16).map((i) => { const j = 0.6 + i * 0.32; return [3.42 + S + i * 0.036, { transform: na(X + (i % 2 ? j : -j), Y + ((i % 3) - 1) * j, f * (1 - i * 0.008), (i % 2 ? 1 : -1) * j * 0.3) }]; });
    a($('.pl-novi'), [[0, { transform: na(bx, by, s1) }], ...udarci, [2.78 + S, { transform: na(bx, by, s1) }, MEKO], [3.4 + S, { transform: na(X, Y, f) }], ...drhti,
      [4 + S, { transform: na(X, Y, f * 0.84) }, IZLAZ], [4.14 + S, { transform: na(X, Y, f * 1.24) }, MEKO], [4.5 + S, { transform: na(X, Y, f) }], [6 + S, { transform: na(X, Y, f * 1.03) }, MEKO], [6.95 + S, { transform: na(nx, ny, 0.6 * kn) }]]);
    a($('.pl-novi > .bez'), [[3.35 + S, { filter: 'brightness(1)', opacity: 1 }, ULAZ], [3.98 + S, { filter: 'brightness(1.7) saturate(1.2)' }], [4.05 + S, { opacity: 0 }]]);
    a($('.pl-novi > .sa'), [[4.03 + S, { opacity: 0, filter: 'brightness(2.4)' }], [4.05 + S, { opacity: 1 }, IZLAZ], [4.6 + S, { filter: 'brightness(1)' }]]);
    polet.forEach((t, j) => $$(`.pl-udar-${j}`).forEach((el, i, svi) => {
      const kut = (i / svi.length) * Math.PI * 2 + j, d = 70 + (i % 3) * 22, p = t + S + 0.3;
      a(el, [[p - 0.02, { opacity: 0, transform: na(bx, by, 0.4) }], [p, { opacity: 1 }, IZLAZ], [p + 0.5, { opacity: 0, transform: na(bx + Math.cos(kut) * d, by + Math.sin(kut) * d, 1, 90) }]]);
    }));

    // The height of it: light gathers, the flash, rings, sparks and rays in the new league's colour.
    a($('.pl-aura'), [[2.9 + S, { opacity: 0, transform: na(X, Y, 0.4 * f) }, ULAZ], [3.95 + S, { opacity: 0.55, transform: na(X, Y, 0.7 * f) }], [4.05 + S, { opacity: 1, transform: na(X, Y, 1.25 * f) }, IZLAZ], [4.8 + S, { opacity: 0.8, transform: na(X, Y, f) }], [6 + S, { opacity: 0.8 }, MEKO], [6.75 + S, { opacity: 0, transform: na(nx, ny, 0.6 * f) }]]);
    a($('.pl-zrake'), [[4 + S, { opacity: 0, transform: na(X, Y, 0.2, 0) }, IZLAZ], [4.6 + S, { opacity: 1, transform: na(X, Y, 1, 18) }], [6 + S, { opacity: 1, transform: na(X, Y, 1, 32) }, MEKO], [6.8 + S, { opacity: 0, transform: na(nx, ny, 0.6, 44) }]]);
    a($('.pl-bljesak'), [[3.98 + S, { opacity: 0, transform: na(X, Y, 0.15) }], [4.04 + S, { opacity: 1, transform: na(X, Y, 0.7) }, IZLAZ], [4.6 + S, { opacity: 0, transform: na(X, Y, 1.7) }]]);
    $$('.pl-val').forEach((el, i) => a(el, [[4.02 + S + i * 0.13, { opacity: 0, transform: na(X, Y, 0.5 * f) }], [4.04 + S + i * 0.13, { opacity: 1 }, IZLAZ], [4.95 + S + i * 0.13, { opacity: 0, transform: na(X, Y, (3.6 - i * 0.5) * f) }]]));
    $$('.pl-energija').forEach((el, i) => {
      const kut = i * 2.39996, d = (210 + (i % 4) * 34) * f, t = 3 + S + (i % 9) * 0.075;
      a(el, [[t, { opacity: 0, transform: na(X + Math.cos(kut) * d, Y + Math.sin(kut) * d, 0.5) }, ULAZ], [t + 0.12, { opacity: 1 }, ULAZ], [t + 0.42, { opacity: 0.9, transform: na(X + Math.cos(kut + 0.6) * 24, Y + Math.sin(kut + 0.6) * 24, 1.1) }], [t + 0.43, { opacity: 0 }]]);
    });
    $$('.pl-iskra').forEach((el, i, svi) => {
      const kut = (i / svi.length) * Math.PI * 2 + (i % 2 ? 0.1 : 0), d = (170 + (i % 5) * 44) * f, c = Math.cos(kut), s = Math.sin(kut);
      a(el, [[4.04 + S, { opacity: 0, transform: na(X + c * 70, Y + s * 70, 0.4) }], [4.09 + S, { opacity: 1 }, IZLAZ], [4.75 + S, { opacity: 1, transform: na(X + c * d * 0.9, Y + s * d * 0.9 + 6, 1, 160) }, ULAZ], [5.5 + S + (i % 4) * 0.12, { opacity: 0, transform: na(X + c * d, Y + s * d + 70, 0.3, 260) }]]);
    });
    $$('.pl-zar').forEach((el, i) => {
      const x = W * (0.08 + ((i * 0.247) % 0.85)), t = 4.3 + S + (i % 7) * 0.24;
      a(el, [[t, { opacity: 0, transform: na(x, H * (0.82 - (i % 3) * 0.05), 0.6) }], [t + 0.3, { opacity: 0.9 }], [t + 1.5, { opacity: 0, transform: na(x + (i % 2 ? 18 : -18), H * (0.45 - (i % 4) * 0.06), 0.9) }]]);
    });

    // Its name, then all of it comes down into the card in one move.
    // White on the dark stage, the card's own ink once it lands there.
    const tinta = getComputedStyle(F).getPropertyValue('--text').trim() || '#F3EDE3';
    const oznaka = $('.pl-oznaka'), natpis = $('.pl-ime'), oh = oznaka.offsetHeight / 2, ih = natpis.offsetHeight / 2;
    const v = Math.min(1.8, (W - 48) / natpis.firstElementChild!.getBoundingClientRect().width) * Math.max(0.8, f), oY = Y + V * 0.8, iY = oY + 24 + ih * v;
    a(oznaka, [[4.28 + S, { opacity: 0, transform: `translateY(${oY - oh}px) scale(.3)` }, OPRUGA], [4.55 + S, { opacity: 1, transform: `translateY(${oY - oh}px) scale(1.12)` }], [6 + S, { transform: `translateY(${oY - oh}px) scale(1.12)` }, MEKO], [6.95 + S, { transform: `translateY(${oy - oh}px) scale(${kn})` }]]);
    a(natpis, [[4.12 + S, { opacity: 0, transform: `translateY(${iY - ih}px) scale(${v * 1.7})` }, ULAZ], [4.4 + S, { opacity: 1, transform: `translateY(${iY - ih}px) scale(${v * 0.94})` }, IZLAZ], [4.6 + S, { transform: `translateY(${iY - ih}px) scale(${v})` }], [6 + S, { transform: `translateY(${iY - ih}px) scale(${v * 1.03})` }, MEKO], [6.95 + S, { transform: `translateY(${iy - ih}px) scale(${kn})` }]]);
    a(natpis, [[6.45 + S, { color: '#F3EDE3' }, MEKO], [6.95 + S, { color: tinta }]]);
    return () => animacije.forEach((x) => x.cancel());
    // One film per opening: the two states never change while it plays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mrvice = (n: number, klasa: string, velicina: (i: number) => number, boje: string[], zvijezda: (i: number) => boolean) => niz(n).map((i) => (
    <i key={`${klasa}${i}`} className={`${zvijezda(i) ? 'pl-zvijezda' : 'pl-tocka'} ${klasa}`} style={{ width: velicina(i), height: velicina(i), '--c': boje[i % boje.length] } as CSSProperties} />
  ));
  return (
    <div className="pl-film" ref={okvir} aria-hidden="true">
      <div className="pl-sve">
        <div className="pl-blok pl-stara">
          <div className="liga-sve budan">
            <i className="boss-boja" />
            <section className="liga-hero na-rubu" style={{ '--liga': bojaLige(prije.liga) } as CSSProperties}>
              <span className="pl-mj-stari" style={{ width: 150, height: 150 }} />
              <span className="liga-hero-naziv">{prevedi('League {0} of {1}', prije.liga + 1, LIGE.length)}</span>
              <span className="liga-hero-mjesto">{LIGE[prije.liga][0]}</span>
            </section>
            <section className="liga-dolje boss-dio">
              <span className="boss-grb pl-mj-boss" style={{ width: 116, height: 116 }} />
              <div className="pl-dvoje">
                <div className="pl-prije"><strong className="pl-naslov">{prevedi('Beat the {0}', ime)}</strong><span>{stoTreba(b)}</span></div>
                <div className="pl-poslije"><strong className="pl-naslov">{prevedi('{0} beaten', ime)}</strong><span>{b.potrebno === 1 ? prevedi('One PR was enough') : b.potrebno === 2 ? prevedi('Both PRs done') : prevedi('All {0} PRs done', b.potrebno === 3 ? prevedi('three') : b.potrebno)}</span></div>
              </div>
              <Pecati od={b.potrebno} imam={0} />
              <CrticeTreninga od={b.rok} ostalo={b.rok - b.treninga} />
            </section>
          </div>
        </div>
        <NovaKartica r={poslije} />
        <div className="pl-mrak" />
        <i className="pl-aura" /><i className="pl-zrake" />
        <div className="pl-grb pl-stari"><GrbLige liga={prije.liga} divizija={2} velicina={250} sjaj /></div>
        {mrvice(27, 'pl-energija', () => 7, ['#fff', boja, boja], () => false)}
        {[boja, '#fff', boja].map((c, i) => <i key={i} className="pl-prsten pl-val" style={{ '--c': c } as CSSProperties} />)}
        {mrvice(20, 'pl-zar', (i) => 4 + (i % 3), [ZLATO, boja, boja, boja], () => false)}
        <div className="pl-grb pl-novi">
          <div className="bez"><GrbLige liga={poslije.liga} velicina={250} sjaj /></div>
          <div className="sa"><GrbLige liga={poslije.liga} divizija={poslije.divizija} velicina={250} sjaj /></div>
        </div>
        {niz(b.potrebno).map((i) => <b key={i} className="pl-pecat">PR</b>)}
        {niz(novih).map((r) => <i key={r} className={`pl-prsten pl-krug-${r}`} style={{ '--c': ZLATO } as CSSProperties} />)}
        {niz(novih).map((r) => mrvice(12, `pl-mrvica-${r}`, (i) => 12 + (i % 3) * 3, ['var(--text)', ZLATO, ZLATO], () => true))}
        {niz(b.potrebno).map((r) => mrvice(10, `pl-udar-${r}`, () => 13, [boja, ZLATO], () => true))}
        <i className="pl-bljesak" />
        {mrvice(44, 'pl-iskra', (i) => (i % 3 ? 7 : 20), [boja, '#fff', ZLATO, boja], (i) => i % 3 === 0)}
        <div className="pl-red pl-oznaka"><span className="oznaka-promaknut">{prevedi('Promoted')}</span></div>
        <div className="pl-red pl-ime"><span className="liga-hero-mjesto">{ime}</span></div>
      </div>
    </div>
  );
}
