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

/** The rest day's cup of coffee: steam rising, and the joke of the day. */
export function KavaDana() {
  const [naslov, sala] = salaDana();
  return (
    <div className="kava-dana">
      <svg className="kava-salica" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
        <g className="kava-para" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M22 18c-3-3 3-6 0-10" />
          <path d="M31 18c-3-3 3-6 0-10" />
          <path d="M40 18c-3-3 3-6 0-10" />
        </g>
        <ellipse cx="31" cy="56" rx="22" ry="4" fill="#C9A27E" opacity=".55" />
        <path d="M48 28h3.5a7 7 0 0 1 0 14H46" fill="none" stroke="#A47551" strokeWidth="6.5" />
        <path d="M48 28h3.5a7 7 0 0 1 0 14H46" fill="none" stroke="#F3E6D3" strokeWidth="3.5" />
        <path d="M14 24h34v14c0 9.4-7.6 17-17 17s-17-7.6-17-17V24z" fill="#F3E6D3" stroke="#A47551" strokeWidth="1.5" />
        <ellipse cx="31" cy="24" rx="17" ry="3.6" fill="#6F4E37" />
        <path d="M20 33c2 7 6 12 11 13" fill="none" stroke="#E3D2BA" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="stup" style={{ gap: 2, minWidth: 0 }}>
        <strong className="kava-naslov">{naslov}</strong>
        <span className="kava-sala">{sala}</span>
      </span>
    </div>
  );
}
