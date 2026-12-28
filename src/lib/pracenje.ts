import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { pomakniEkran, visinaEkrana } from './naVrh';

export const mirnoKretanje = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How long the list is followed after something in it opens, folds or is done, in ms: as long as those take, and a little more. */
const PRATI_MS = 900;
/** How long a card takes to fold (.vk-tijelo in styles.css), and a little over. */
const SKLAPANJE_MS = 460;

/**
 * Moves the workout under the eye. The outline glides from the box typed in to the next, the list goes just far enough to
 * keep that box over the number pad, and once a set or an exercise is done the next one comes into sight. Everything is one
 * loop, so nothing fights over the scroll; a finger on the list always wins.
 *
 * It looks at the page, not at React: `.kuc.da` is the box typed in, `.vk.sad` its card, `.vk.ak` the card that is next and
 * `.serija.sada` the row.
 */
export function usePracenje({ popis, glava, okvir, visinaDna }: {
  popis: RefObject<HTMLElement | null>;
  glava: RefObject<HTMLElement | null>;
  /** The outline itself. */
  okvir: RefObject<HTMLElement | null>;
  /** How much of the bottom of the screen the number pad or the rest covers now. */
  visinaDna: () => number;
}) {
  const s = useRef({ raf: 0, zadnje: 0, prije: 0, kutija: false, sljedece: 0, sklapa: null as { el: Element; doKada: number } | null, sidro: null as { el: Element; vrh: number; doKada: number } | null, hl: null as number[] | null });
  const dno = useRef(visinaDna);
  dno.current = visinaDna;

  const kreni = useCallback(() => {
    const u = s.current;
    u.zadnje = performance.now();
    const tik = (t: number) => {
      u.raf = 0;
      const dt = u.prije ? Math.min(40, t - u.prije) : 16;
      u.prije = t;
      const mirno = mirnoKretanje(), udio = (ms: number) => (mirno ? 1 : 1 - Math.exp(-dt / ms));
      let gotovo = true;
      const p = popis.current, g = glava.current, o = okvir.current;
      if (!p || !g || !o) return;
      const gore = g.getBoundingClientRect().bottom, dolje = window.innerHeight - dno.current(), vidi = dolje - gore;
      const pomakni = (d: number, ms: number) => {
        if (Math.abs(d) <= 1) return;
        // At the end of the page there is nowhere further to go.
        const prije = visinaEkrana();
        pomakniEkran(mirno ? d : Math.sign(d) * Math.max(1, Math.abs(d * udio(ms))));
        if (visinaEkrana() !== prije) gotovo = false;
      };
      if (u.sidro) {
        // Something over this card folds: the card stays where it is.
        if (t > u.sidro.doKada || !u.sidro.el.isConnected) u.sidro = null;
        else { const d = u.sidro.el.getBoundingClientRect().top - u.sidro.vrh; if (Math.abs(d) > 0.5) pomakniEkran(d); gotovo = false; }
      }
      const kutija = p.querySelector('.kuc.da');
      if (kutija && u.kutija) {
        const kartica = (kutija.closest('.vk') ?? kutija).getBoundingClientRect(), red = (kutija.closest('.serija') ?? kutija).getBoundingClientRect();
        let d = 0;
        if (red.bottom + 14 > dolje) d = red.bottom + 14 - dolje;
        else if (red.top - gore < 64) d = red.top - gore - 64;
        // Going down anyway, the top of the card goes to the top of the screen when the box still fits under it.
        if (d > 0) { const doVrha = kartica.top - gore - 8; if (doVrha > d && red.bottom - doVrha + 8 < dolje) d = Math.min(doVrha, d + 60); }
        pomakni(d, 85);
      } else if (u.sklapa && !u.sidro) {
        // A card that folds stays in sight; what comes after it moves up by itself.
        if (t > u.sklapa.doKada || !u.sklapa.el.isConnected) u.sklapa = null;
        else pomakni(Math.min(0, u.sklapa.el.getBoundingClientRect().top - gore - 8), 95);
        gotovo = false;
      } else if (u.sljedece && !u.sidro) {
        if (t > u.sljedece) u.sljedece = 0;
        else {
          gotovo = false;
          const kartica = p.querySelector('.vk.ak')?.getBoundingClientRect(), red = p.querySelector('.vk.ak .serija.sada')?.getBoundingClientRect();
          if (kartica) {
            let d = 0;
            const vrh = kartica.top - gore;
            if (red ? red.top - gore < 60 : vrh < 6) d = Math.min(vrh - 8, red ? red.top - gore - 60 : 0);
            else if (red ? red.bottom + 12 > dolje : vrh > vidi * 0.45) d = red ? Math.max(red.bottom + 12 - dolje, Math.min(vrh - 8, vidi * 0.5)) : vrh - 76;
            pomakni(d, 100);
          }
        }
      }
      if (kutija) {
        const a = p.getBoundingClientRect(), q = kutija.getBoundingClientRect(), cilj = [q.left - a.left, q.top - a.top, q.width, q.height];
        u.hl = u.hl ? u.hl.map((v, i) => { if (Math.abs(cilj[i] - v) < 0.3) return cilj[i]; gotovo = false; return v + (cilj[i] - v) * udio(50); }) : cilj;
        const [x, y, w, h] = u.hl;
        o.style.cssText = `opacity:1;transform:translate(${x}px,${y}px);width:${w}px;height:${h}px`;
      } else { u.hl = null; o.style.opacity = '0'; }
      if (!gotovo || t - u.zadnje < 420) u.raf = requestAnimationFrame(tik);
    };
    if (!u.raf) { u.prije = 0; u.raf = requestAnimationFrame(tik); }
  }, [popis, glava, okvir]);

  useEffect(() => {
    const u = s.current;
    const naVelicinu = () => kreni();
    window.addEventListener('resize', naVelicinu);
    return () => { window.removeEventListener('resize', naVelicinu); cancelAnimationFrame(u.raf); u.raf = 0; };
  }, [kreni]);

  return useRef({
    kreni,
    /** The box just opened has to be seen. */
    naKutiju: () => { Object.assign(s.current, { kutija: true, sljedece: 0, sklapa: null }); kreni(); },
    /** What comes next has to be seen, after this card has folded. */
    naSljedece: (sklopljena?: Element | null) => {
      const sad = performance.now();
      Object.assign(s.current, { kutija: false, sljedece: sad + PRATI_MS + (sklopljena ? SKLAPANJE_MS : 0), sklapa: sklopljena ? { el: sklopljena, doKada: sad + SKLAPANJE_MS } : null });
      kreni();
    },
    /** This card stays in its place while what's over it changes height. */
    zadrzi: (el: Element | null | undefined) => { if (el) s.current.sidro = { el, vrh: el.getBoundingClientRect().top, doKada: performance.now() + 520 }; kreni(); },
    /** A finger on the list: from here on it goes where the finger takes it. */
    pusti: () => { Object.assign(s.current, { kutija: false, sljedece: 0, sklapa: null }); }
  }).current;
}
