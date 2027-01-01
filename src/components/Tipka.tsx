import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { smijeVibrirati } from '../lib/vibracija';

/** iPhone and iPad, which has said it is a Mac since 2019. */
const APPLE = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Two taps closer than this are one: a set done by a double tap would be undone by its second half. */
const JEDAN_DODIR = 380;

/**
 * A key that is felt. Android vibrates when told to (lib/vibracija). An iPhone never lets a web app do that, but it ticks by
 * itself under a finger that flips a switch, so there the key is the label of a switch nobody sees.
 */
export function Tipka({ className, naziv, pritisnuto, odmah = false, onPritisak, children }: {
  className?: string;
  /** What it does, for whoever can't see it; without it the text says it. */
  naziv?: string;
  pritisnuto?: boolean;
  /** Answers when the finger lands, not when it lifts: digits. */
  odmah?: boolean;
  onPritisak: () => void;
  children: ReactNode;
}) {
  // When the finger landed or lifted last. A click that follows is the same touch, however long it was held.
  const dodir = useRef({ dolje: false, kad: -Infinity }), zadnji = useRef(-Infinity);
  const radi = () => {
    const sad = performance.now();
    if (!odmah && sad - zadnji.current < JEDAN_DODIR) return;
    zadnji.current = sad;
    onPritisak();
  };
  const klik = () => { if (!(odmah && (dodir.current.dolje || performance.now() - dodir.current.kad < 700))) radi(); };
  const podigni = () => { dodir.current = { dolje: false, kad: performance.now() }; };
  const zajednicko = {
    className: `tipka${className ? ` ${className}` : ''}`, 'aria-label': naziv, 'aria-pressed': pritisnuto,
    ...(odmah ? { onPointerDown: () => { dodir.current = { dolje: true, kad: performance.now() }; radi(); }, onPointerUp: podigni, onPointerCancel: podigni, onPointerLeave: podigni } : {})
  };
  if (!APPLE || !smijeVibrirati()) return <button type="button" {...zajednicko} onClick={klik}>{children}</button>;
  return (
    <label role="button" tabIndex={0} {...zajednicko} onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); radi(); } }}>
      {/* The switch flips once a touch, however many clicks Safari makes of it. A moment later, so the key is still there to be felt. */}
      <input type="checkbox" {...{ switch: '' }} tabIndex={-1} aria-hidden="true" onChange={() => { setTimeout(klik, 0); }} />
      {children}
    </label>
  );
}
