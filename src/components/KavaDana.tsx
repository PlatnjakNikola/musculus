import { useEffect, useRef, useState } from 'react';
import { prevedi } from '../lib/jezik';

/** A different coffee joke each rest day, picked by the date so it stays the same all day. */
const SALE: [string, string][] = [
  [prevedi('Today is coffee day'), prevedi('The only thing you lift today is the cup. Slow on the way down, that\'s where the gains are.')],
  [prevedi('Coffee day'), prevedi('Your muscles are rebuilding. The coffee is just supervising.')],
  [prevedi('Heavy day: double espresso'), prevedi('Form check: back straight, pinky up, zero spills.')],
  [prevedi('Cardio today'), prevedi('Walking to the coffee machine. Twice counts as intervals.')],
  [prevedi('Today\'s PR attempt'), prevedi('Longest coffee break of the week. You\'ve trained for this.')],
  [prevedi('3 sets of sip'), prevedi('Rest between sets: also sip. You sit, the muscles grow.')],
  [prevedi('Only coffee today'), prevedi('One coffee, one sofa, zero burpees. Coach\'s orders.')]
];

export function salaDana(datum = new Date()): [string, string] {
  const dan = Math.floor(new Date(datum.getFullYear(), datum.getMonth(), datum.getDate()).getTime() / 864e5);
  return SALE[((dan % SALE.length) + SALE.length) % SALE.length];
}

/** The day as stored for coffee days: "2026-12-20", local time. */
export const kljucDana = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** How long one coffee's animation takes: a sip, then the caffeine kicks in. */
export const TRAJANJE_KAVE = 1900;

/** What the card says after the n-th coffee of the day. Never is one enough. */
export function natpisKave(n: number): [string, string] {
  if (n <= 1) return [prevedi('Coffee logged'), prevedi('Your muscles have been notified. Rest well.')];
  if (n === 2) return [prevedi('Coffee number two'), prevedi('You can now hear colours. Still counts as rest.')];
  if (n === 3) return [prevedi('Third coffee'), prevedi('You could deadlift the sofa right now. Please don\'t.')];
  if (n === 4) return [prevedi('Four coffees'), prevedi('Your heart is doing the cardio so you don\'t have to.')];
  if (n >= 10) return [prevedi('Ten coffees'), prevedi('Counter reset before you start vibrating. Next one is number one again.')];
  return [prevedi('Coffee number {0}', n), prevedi('At this point it\'s a pre-workout. On a rest day.')];
}

/** Coffees are counted 1 to 10, then the count starts over (the day stays a coffee day). */
export const brojKave = (ukupno: number) => (ukupno <= 0 ? 0 : ((ukupno - 1) % 10) + 1);

/**
 * The rest day's cup of coffee, with the joke of the day. Every tap is another coffee: the cup is lifted for a sip
 * ("slurp"), then the caffeine hits: it shakes and sparks fly. The more coffees today, the harder it shakes, and from
 * the third on it never quite stops trembling; after the tenth the count starts over.
 */
export function KavaDana({ broj, onPopij }: { broj: number; onPopij: () => void }) {
  const [naslov, sala] = salaDana();
  const [pije, setPije] = useState(0);
  const tajmer = useRef<number | null>(null);
  useEffect(() => () => { if (tajmer.current !== null) window.clearTimeout(tajmer.current); }, []);

  const pritisni = () => {
    onPopij();
    // A new key restarts the animation even mid-way, for the fast tappers.
    setPije((k) => k + 1);
    if (tajmer.current !== null) window.clearTimeout(tajmer.current);
    tajmer.current = window.setTimeout(() => { tajmer.current = null; setPije(0); }, TRAJANJE_KAVE);
  };

  const [gore, dolje] = broj > 0 ? natpisKave(broj) : [naslov, sala];
  const jak = Math.min(3, 1 + (Math.max(1, broj) - 1) * 0.6);
  return (
    <button type="button" className={`kava-dana${pije ? ' kd-pije' : ''}${broj >= 3 ? ' kd-hiper' : ''}`} onClick={pritisni}
      style={{ ['--jak' as string]: jak }} aria-label={broj > 0 ? prevedi('Coffee day: {0} so far today, have another', broj) : prevedi('Coffee day: have today\'s coffee')}>
      <svg key={pije} className="kava-salica" viewBox="0 0 80 64" width="64" height="51" aria-hidden="true">
        <g className="kava-para" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M34 18c-3-3 3-6 0-10" />
          <path d="M43 18c-3-3 3-6 0-10" />
          <path d="M52 18c-3-3 3-6 0-10" />
        </g>
        <g className="kava-iskre" stroke="#F2C14E" strokeWidth="2.4" strokeLinecap="round">
          <path d="M16 22 l-7-4" /><path d="M14 36 l-8 0" /><path d="M20 12 l-5-6" />
          <path d="M70 18 l7-5" /><path d="M74 32 l8 0" /><path d="M66 8 l4-7" />
        </g>
        <text className="kava-slurp" x="62" y="18" fontSize="10" fontStyle="italic" fontWeight="700" fill="#C08A5B">{prevedi('slurp')}</text>
        <ellipse cx="44" cy="58" rx="22" ry="4" fill="#C9A27E" opacity=".55" />
        <g className="kava-cup">
          <path d="M60 28h3.5a7 7 0 0 1 0 14H58" fill="none" stroke="#A47551" strokeWidth="6.5" />
          <path d="M60 28h3.5a7 7 0 0 1 0 14H58" fill="none" stroke="#F3E6D3" strokeWidth="3.5" />
          <path d="M26 24h34v14c0 9.4-7.6 17-17 17s-17-7.6-17-17V24z" fill="#F3E6D3" stroke="#A47551" strokeWidth="1.5" />
          <ellipse cx="43" cy="24" rx="17" ry="3.6" fill="#6F4E37" />
          <path d="M32 33c2 7 6 12 11 13" fill="none" stroke="#E3D2BA" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
      <span className="stup" style={{ gap: 4, minWidth: 0 }} aria-live="polite">
        <strong className="kava-naslov">{gore}</strong>
        <span className="kava-sala">{dolje}</span>
        <span className="kava-dodir">{broj > 0 ? prevedi('Tap for another') : prevedi('Tap for your coffee')}</span>
      </span>
    </button>
  );
}

/** A small coffee cup for the week's circle on a coffee day. */
export function IkonaKave({ velicina = 16 }: { velicina?: number }) {
  return (
    <svg width={velicina} height={velicina} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z" />
      <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
      <path d="M8 3c-1 1 1 2 0 3M12 3c-1 1 1 2 0 3" />
    </svg>
  );
}
