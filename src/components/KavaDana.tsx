import { useEffect, useRef, useState } from 'react';

/** A different coffee joke each rest day, picked by the date so it stays the same all day. */
const SALE: [string, string][] = [
  ['Today is coffee day', 'The only thing you lift today is the cup. Slow on the way down, that\'s where the gains are.'],
  ['Coffee day', 'Your muscles are rebuilding. The coffee is just supervising.'],
  ['Heavy day: double espresso', 'Form check: back straight, pinky up, zero spills.'],
  ['Cardio today', 'Walking to the coffee machine. Twice counts as intervals.'],
  ['Today\'s PR attempt', 'Longest coffee break of the week. You\'ve trained for this.'],
  ['3 sets of sip', 'Rest between sets: also sip. You sit, the muscles grow.'],
  ['Only coffee today', 'One coffee, one sofa, zero burpees. Coach\'s orders.']
];

export function salaDana(datum = new Date()): [string, string] {
  const dan = Math.floor(new Date(datum.getFullYear(), datum.getMonth(), datum.getDate()).getTime() / 864e5);
  return SALE[((dan % SALE.length) + SALE.length) % SALE.length];
}

/** The day as stored for coffee days: "2026-12-20", local time. */
export const kljucDana = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** How long the pour takes; the week's coffee circle fills in the same time. */
export const TRAJANJE_KAVE = 1900;

/**
 * The rest day's cup of coffee, with the joke of the day. Tap it and the cup tips over and pours out (while today's
 * circle in the week fills with coffee); tap it again once it's had and the cup shakes its head.
 */
export function KavaDana({ popijena, onPopij }: { popijena: boolean; onPopij: () => void }) {
  const [naslov, sala] = salaDana();
  const [faza, setFaza] = useState<'miruje' | 'lije' | 'ne'>('miruje');
  const tajmer = useRef<number | null>(null);
  useEffect(() => () => { if (tajmer.current !== null) window.clearTimeout(tajmer.current); }, []);

  const pritisni = () => {
    if (faza !== 'miruje') return;
    if (popijena) {
      setFaza('ne');
      tajmer.current = window.setTimeout(() => setFaza('miruje'), 1400);
      return;
    }
    setFaza('lije');
    onPopij();
    tajmer.current = window.setTimeout(() => setFaza('miruje'), TRAJANJE_KAVE);
  };

  const [gore, dolje] = faza === 'ne' ? ['One\'s enough', 'Probably. Your heart rate says thanks.']
    : popijena && faza !== 'lije' ? ['Coffee logged', 'Your muscles have been notified. Rest well.']
      : [naslov, sala];
  return (
    <button type="button" className={`kava-dana kd-${faza}${popijena && faza !== 'lije' ? ' kd-popijena' : ''}`} onClick={pritisni}
      aria-label={popijena ? 'Coffee day: already had today\'s coffee' : 'Coffee day: have today\'s coffee'}>
      <svg className="kava-salica" viewBox="0 0 80 64" width="64" height="51" aria-hidden="true">
        <g className="kava-para" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M34 18c-3-3 3-6 0-10" />
          <path d="M43 18c-3-3 3-6 0-10" />
          <path d="M52 18c-3-3 3-6 0-10" />
        </g>
        <ellipse cx="44" cy="58" rx="22" ry="4" fill="#C9A27E" opacity=".55" />
        <path className="kava-mlaz" d="M10 40 C 7 50, 8 62, 8 100" pathLength={100} fill="none" stroke="#6F4E37" strokeWidth="4.5" strokeLinecap="round" />
        <circle className="kava-kap" cx="9" cy="62" r="2.4" fill="#6F4E37" />
        <circle className="kava-kap" cx="11" cy="64" r="1.8" fill="#6F4E37" />
        <circle className="kava-kap" cx="7" cy="63" r="2" fill="#6F4E37" />
        <circle className="kava-kap" cx="10" cy="66" r="1.6" fill="#6F4E37" />
        <g className="kava-cup">
          <path d="M60 28h3.5a7 7 0 0 1 0 14H58" fill="none" stroke="#A47551" strokeWidth="6.5" />
          <path d="M60 28h3.5a7 7 0 0 1 0 14H58" fill="none" stroke="#F3E6D3" strokeWidth="3.5" />
          <path d="M26 24h34v14c0 9.4-7.6 17-17 17s-17-7.6-17-17V24z" fill="#F3E6D3" stroke="#A47551" strokeWidth="1.5" />
          <ellipse cx="43" cy="24" rx="17" ry="3.6" fill="#E9DCC8" />
          <ellipse className="kava-povrsina" cx="43" cy="24" rx="17" ry="3.6" fill="#6F4E37" />
          <path d="M32 33c2 7 6 12 11 13" fill="none" stroke="#E3D2BA" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
      <span className="stup" style={{ gap: 2, minWidth: 0 }} aria-live="polite">
        <strong className="kava-naslov">{gore}</strong>
        <span className="kava-sala">{dolje}</span>
        {!popijena && faza === 'miruje' && <span className="kava-dodir">Tap for your coffee</span>}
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
