import { prevedi } from '../lib/jezik';

/**
 * The mascot: a little mouse, which is what "musculus" means, holding up the zero of 404. The zero is a weight plate; it
 * gets too heavy, drops, and up it goes again. Drawn by hand as shapes, so each part can move on its own (styles.css).
 */
const Cetiri = ({ x }: { x: number }) => <text x={x} y="214" fontSize="160" fontWeight="800" fill="var(--text)" textAnchor="middle">4</text>;

export function MisUteg() {
  return (
    <svg className="mis" viewBox="0 0 360 236" aria-hidden="true">
      <Cetiri x={62} /><Cetiri x={298} />
      <ellipse cx="180" cy="222" rx="46" ry="5" fill="var(--sjena)" />
      <g transform="translate(176 216)">
        <g className="mis-tijelo">
          <path d="M-22,-12 C-52,-4 -66,-22 -58,-40 C-53,-51 -40,-46 -44,-37" fill="none" stroke="var(--uho)" strokeWidth="5" strokeLinecap="round" />
          <path d="M-20,-10 h17 v8 h10 a4,4 0 0 1 0,8 h-26 a5,5 0 0 1 -4,-5Z" transform="translate(-2 -6)" fill="var(--krzno2)" />
          <path d="M4,-10 h16 v8 h10 a4,4 0 0 1 0,8 h-25 a5,5 0 0 1 -4,-5Z" transform="translate(0 -6)" fill="var(--krzno)" />
          <path d="M-26,-16 C-32,-44 -20,-66 2,-68 C22,-68 32,-46 27,-16 C24,-2 -22,-2 -26,-16Z" fill="var(--krzno)" />
          <path d="M6,-60 C20,-56 25,-38 21,-16 C18,-6 2,-6 0,-16 C-4,-34 -4,-54 6,-60Z" fill="var(--trbuh)" />
          <g transform="translate(6 -72)">
            <ellipse cx="-13" cy="-26" rx="15" ry="16" fill="var(--krzno2)" /><ellipse cx="-12" cy="-25" rx="9" ry="10" fill="var(--uho)" />
            <path d="M-22,-4 C-24,-22 -6,-30 10,-24 C24,-19 36,-8 43,1 C44,5 41,8 37,8 C24,13 -2,16 -14,10 C-20,7 -22,2 -22,-4Z" fill="var(--krzno)" />
            <path d="M14,7 C26,10 36,8 41,4 C40,9 36,9 33,10 C26,12 18,12 12,11Z" fill="var(--trbuh)" />
            <ellipse cx="-3" cy="-28" rx="16" ry="17" fill="var(--krzno)" /><ellipse cx="-2" cy="-27" rx="10" ry="11" fill="var(--uho)" />
            <path d="M-22,-9 C-10,-15 10,-20 25,-15 L28,-9 C12,-14 -8,-9 -21,-2Z" fill="var(--primary)" />
            <circle cx="43" cy="1" r="4.6" fill="var(--nos)" />
            <g className="mis-oko"><circle cx="18" cy="-5" r="3.6" fill="#1B1511" /><circle cx="19.3" cy="-6.3" r="1.1" fill="#fff" /></g>
            <g stroke="var(--brk)" strokeWidth="1.3" strokeLinecap="round" fill="none"><path d="M30,4 L49,-5" /><path d="M30,6 L51,6" /><path d="M29,8 L48,15" /><path d="M24,9 q5,4 9,0" strokeWidth="1.6" /></g>
          </g>
        </g>
      </g>
      <g className="mis-uteg">
        <g transform="translate(182 62)">
          <circle r="46" fill="var(--ploca)" /><circle r="42.8" fill="none" stroke="var(--ploca2)" strokeWidth="2" /><circle r="30.4" fill="none" stroke="var(--ploca2)" strokeWidth="4.6" />
          <circle r="16.6" fill="var(--ploca2)" /><circle r="9.2" fill="var(--bg)" />
          <path id="mis-luk" d="M-34.4,0 A34.4,34.4 0 0 1 34.4,0" fill="none" />
          <text fontSize="8.7" fontWeight="800" fill="var(--ploca3)" textAnchor="middle" letterSpacing="2"><textPath href="#mis-luk" startOffset="50%">{prevedi('MUSCULUS')}</textPath></text>
        </g>
      </g>
      <g className="mis-ruke" fill="none" strokeWidth="11" strokeLinecap="round"><path d="M160,160 C146,146 142,128 150,106" stroke="var(--krzno2)" /><path d="M196,160 C216,150 220,128 212,106" stroke="var(--krzno)" /></g>
      <g className="mis-znoj" fill="var(--znoj)"><path d="M226,118 q5,8 0,11 q-5,-3 0,-11" /><path d="M134,126 q5,8 0,11 q-5,-3 0,-11" /></g>
    </svg>
  );
}
