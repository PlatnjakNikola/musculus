import { useEffect, useRef, type RefObject } from 'react';

const TRAJE = 260, IZLAZ = 'cubic-bezier(.22, 1, .36, 1)';
/** A tap is never quite still: from here on it's a pull. */
const PRAG = 8;
/** What a finger already does something else with. */
const SVOJE = 'input, textarea, select, .drzi-gumb, .ikona-gumb';

/**
 * A sheet pulled down and let go closes: far enough, or with a short quick flick. It's pulled by its head, or anywhere
 * when all of it is in sight; otherwise the finger scrolls what is under the head. The mouse has the X and the page behind.
 */
export function useZamah(ref: RefObject<HTMLElement | null>, moze: boolean, zatvori: () => void): void {
  const zadnji = useRef(zatvori);
  zadnji.current = zatvori;
  useEffect(() => {
    const e = ref.current;
    if (!e || !moze) return;
    const mjeri = () => { e.classList.toggle('stane', e.scrollHeight <= e.clientHeight + 1); };
    const velicina = new ResizeObserver(mjeri);
    velicina.observe(e);

    let prst: { id: number; x: number; y: number } | null = null, vuce = false, pomak = 0;
    let trag: { t: number; y: number }[] = [];
    const idi = async (na: number) => {
      const od = pomak;
      pomak = na;
      e.style.transform = na ? `translateY(${na}px)` : '';
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      await e.animate([{ transform: `translateY(${od}px)` }, { transform: `translateY(${na}px)` }], { duration: TRAJE, easing: IZLAZ }).finished.catch(() => undefined);
    };
    const dolje = (d: PointerEvent) => {
      const na = d.target as Element;
      // A second finger is a pinch, not a pull.
      if (prst || d.pointerType === 'mouse' || na.closest(SVOJE) || !(e.classList.contains('stane') || e.firstElementChild?.contains(na))) { if (!vuce) prst = null; return; }
      prst = { id: d.pointerId, x: d.clientX, y: d.clientY };
      // Where it started counts too: on a busy phone a quick flick may arrive as a single move.
      trag = [{ t: d.timeStamp, y: d.clientY }];
    };
    const mice = (d: PointerEvent) => {
      if (prst?.id !== d.pointerId) return;
      const dx = d.clientX - prst.x, dy = d.clientY - prst.y;
      if (!vuce) {
        if (Math.hypot(dx, dy) < PRAG) return;
        if (dy < Math.abs(dx)) { prst = null; return; }
        vuce = true;
        e.setPointerCapture(d.pointerId);
        for (const a of e.getAnimations()) a.cancel();
      }
      trag = [...trag.slice(-7), { t: d.timeStamp, y: d.clientY }];
      pomak = Math.max(0, dy - PRAG);
      e.style.transform = `translateY(${pomak}px)`;
    };
    const gore = async (d: PointerEvent) => {
      if (prst?.id !== d.pointerId) return;
      prst = null;
      if (!vuce) return;
      vuce = false;
      // How fast it was going in the last tenth of a second; one that stopped first wasn't flicked.
      const zadnje = trag.filter((x) => d.timeStamp - x.t < 100), a = zadnje[0], b = zadnje.at(-1);
      const brzina = a && b && b.t > a.t ? (b.y - a.y) / (b.t - a.t) : 0;
      if (d.type === 'pointercancel' || !(brzina > 0.5 || (pomak > e.offsetHeight * 0.4 && brzina > -0.2))) return void idi(0);
      e.style.pointerEvents = 'none';
      await idi(e.offsetHeight);
      zadnji.current();
      // Whoever opened it wants it to stay: back up it goes.
      window.setTimeout(() => { if (e.isConnected) { e.style.pointerEvents = ''; void idi(0); } }, 80);
    };
    // Chrome goes on gliding after a flick also when nothing was scrolled, and swallows the next tap to stop it. Not when the pull was ours.
    const nase = (d: TouchEvent) => { if (vuce && d.cancelable) d.preventDefault(); };
    e.addEventListener('touchmove', nase, { passive: false });
    e.addEventListener('pointerdown', dolje);
    e.addEventListener('pointermove', mice);
    e.addEventListener('pointerup', gore);
    e.addEventListener('pointercancel', gore);
    return () => {
      velicina.disconnect();
      e.removeEventListener('touchmove', nase);
      e.removeEventListener('pointerdown', dolje);
      e.removeEventListener('pointermove', mice);
      e.removeEventListener('pointerup', gore);
      e.removeEventListener('pointercancel', gore);
    };
  }, [ref, moze]);
}
