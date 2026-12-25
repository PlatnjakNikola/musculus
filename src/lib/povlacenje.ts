import { useEffect, useRef, type RefObject } from 'react';

/** A finger that starts this close to the edge belongs to the phone: that is its own way back. */
const RUB = 28;
/** How far the finger goes for the next one, and how far a quick flick does. */
const DOSTA = 72, TRZAJ = 32, BRZO = 0.5;

/**
 * Sideways swipe: the content follows the finger, and past the threshold the page turns. A side with nowhere to go gives
 * way only a little. Up and down stays the browser's (touch-action: pan-y in the styles).
 */
export function usePovlacenje(ref: RefObject<HTMLElement | null>, kljuc: unknown, naprijed: (() => void) | null, natrag: (() => void) | null): void {
  const strane = useRef({ naprijed, natrag });
  strane.current = { naprijed, natrag };
  useEffect(() => {
    const el = ref.current;
    // Anywhere on the screen, also under a short exercise; what moves is the exercise.
    const ekran = el?.closest('main');
    if (!el || !ekran) return;
    let prst: { id: number; x: number; y: number; t: number; ide: boolean } | null = null;
    const pusti = (natragNaMjesto: boolean) => {
      prst = null;
      el.style.transition = natragNaMjesto ? 'transform .2s ease-out, opacity .2s ease-out' : '';
      el.style.transform = '';
      el.style.opacity = '';
    };
    const dolje = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || !e.isPrimary || e.clientX < RUB || e.clientX > window.innerWidth - RUB) return;
      // A window over the workout has its own touches, and in the box being typed in a finger moves the cursor.
      if (document.querySelector('[role="dialog"]')) return;
      if (e.target instanceof HTMLInputElement && e.target === document.activeElement) return;
      prst = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, ide: false };
    };
    const miche = (e: PointerEvent) => {
      if (!prst || e.pointerId !== prst.id) return;
      const dx = e.clientX - prst.x;
      if (!prst.ide) {
        if (Math.abs(dx) < 12) return;
        if (Math.abs(dx) < 1.5 * Math.abs(e.clientY - prst.y)) { prst = null; return; }
        prst.ide = true;
        el.style.transition = 'none';
      }
      const ima = dx < 0 ? strane.current.naprijed : strane.current.natrag;
      el.style.transform = `translateX(${(ima ? dx : dx * 0.2).toFixed(1)}px)`;
      el.style.opacity = String(ima ? Math.max(0.35, 1 - Math.abs(dx) / 420) : 1);
    };
    const gore = (e: PointerEvent) => {
      if (!prst || e.pointerId !== prst.id) return;
      const dx = e.clientX - prst.x, brzina = Math.abs(dx) / Math.max(1, e.timeStamp - prst.t);
      const radnja = dx < 0 ? strane.current.naprijed : strane.current.natrag;
      const okrece = prst.ide && !!radnja && (Math.abs(dx) > DOSTA || (Math.abs(dx) > TRZAJ && brzina > BRZO));
      pusti(!okrece);
      if (okrece) radnja!();
    };
    const prekid = () => { if (prst) pusti(true); };
    ekran.addEventListener('pointerdown', dolje);
    window.addEventListener('pointermove', miche);
    window.addEventListener('pointerup', gore);
    window.addEventListener('pointercancel', prekid);
    return () => {
      ekran.removeEventListener('pointerdown', dolje);
      window.removeEventListener('pointermove', miche);
      window.removeEventListener('pointerup', gore);
      window.removeEventListener('pointercancel', prekid);
    };
  }, [ref, kljuc]);
}
