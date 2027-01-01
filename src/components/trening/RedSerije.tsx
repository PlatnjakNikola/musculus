import { memo, useEffect, useRef, useState, type PointerEvent as Dodir } from 'react';
import { jedinicaDaljine, tempo } from '../../lib/daljina';
import { formatVrijeme } from '../../lib/format';
import { mirnoKretanje } from '../../lib/pracenje';
import { naporReda, procitajRed, tekstKutije, type Kutija, type Nacrt, type Red, type VjezbaTreninga } from '../../lib/redovi';
import type { Napor, NacinOcjene } from '../../lib/rpe';
import { DODIR, vibriraj } from '../../lib/vibracija';
import { Ikona } from '../Ikona';
import { Tipka } from '../Tipka';

/** What is typed in: a box of a set, its rating, or the bar over the sets. */
export type Mjesto = Kutija | 'ocjena' | 'sipka';

/** What can be done with a set, or with a whole exercise when there is none. */
export interface Radnje {
  otvori: (j: number, r: Red, sto: Mjesto) => void;
  gotovo: (j: number, r: Red) => void;
  /** A tap on the number: a warm-up set over a working one, or away with it. */
  broj: (j: number, r: Red) => void;
  dodaj: (j: number, r?: Red) => void;
  /** False when it has to stay. */
  makni: (j: number, r?: Red) => boolean;
  smijeOtici: (j: number, r: Red) => boolean;
  stoperica: (j: number, r: Red) => void;
  sipka: (j: number) => void;
  zamijeni: (j: number) => void;
  vise: (j: number) => void;
  maks: (j: number) => void;
  otvoriZagrijane: (j: number) => void;
}

/** "set 2", "warm-up 1", "drop 1": the row, for whoever can't see it. */
export const imeReda = (r: Red) => (r.vrsta === 'zag' ? `warm-up ${r.i + 1}` : r.vrsta === 'drop' ? `drop ${r.i + 1}` : `set ${r.i + 1}`);
const OSJECAJ = { lako: 'Easy', taman: 'Just right', tesko: 'Hard' };
const TRAZI: Record<NacinOcjene, string> = { rir: 'reps left', osjecaj: 'feel', rpe: 'RPE' };
export const NAZIV_KUTIJE = (x: VjezbaTreninga, k: Kutija) => k === 'kg' ? (x.vrsta === 'smith' ? 'Plates' : 'Weight') : k === 'rep' ? 'Reps' : k === 'pomoc' ? 'Assistance' : k === 'dalj' ? 'Distance' : x.minute ? 'Minutes' : 'Seconds';

function Ocjena({ n }: { n: Napor }) {
  if ('rir' in n) return <><b>{n.rir >= 4 ? '4+' : n.rir}</b><small>left</small></>;
  if ('rpe' in n) return <><small>RPE</small><b>{n.rpe}</b></>;
  return <b className="rijec">{OSJECAJ[n.ocjena]}</b>;
}
export const ocjenaRijecima = (n: Napor) => ('rir' in n ? `${n.rir >= 4 ? '4+' : n.rir} left` : 'rpe' in n ? `RPE ${n.rpe}` : OSJECAJ[n.ocjena]);

function Stoperica({ od, minute }: { od: number; minute: boolean }) {
  const [, otkucaj] = useState(0);
  useEffect(() => { const i = window.setInterval(() => otkucaj((n) => n + 1), 250); return () => window.clearInterval(i); }, []);
  const s = Math.max(0, Math.floor((Date.now() - od) / 1000));
  return <>Stop {minute || s >= 60 ? formatVrijeme(s) : s}</>;
}

/** How far a set has to be pulled to be added or deleted, px, and how far it goes at all. */
const PRAG = 70, NAJDALJE = 92;

/**
 * One set: its number, its boxes, how hard it was, and Done. Pulled to the right it adds another one like it, to the left it
 * goes away. The finger moves the row itself; React is told only when it lifts.
 */
export const RedSerije = memo(function RedSerije({ x, r, nacrt, tipka, svjeze, sada, rekord, novi, nacin, mjeri, krug, radnje }: {
  x: VjezbaTreninga; r: Red; nacrt?: Nacrt;
  /** The box of this row being typed in, and whether it was only just opened: then the first digit starts it over. */
  tipka: Mjesto | null; svjeze: boolean;
  /** The set that is next. */
  sada: boolean;
  rekord: boolean; novi: boolean; nacin: NacinOcjene | null;
  /** When its stopwatch was started. */
  mjeri: number | null;
  /** Rows of a superset that go together. */
  krug: string;
  radnje: Radnje;
}) {
  const { j } = x, gotov = !!r.s, napor = naporReda(r, nacrt), ime = imeReda(r), Ime = ime[0].toUpperCase() + ime.slice(1);
  const ocjenjuje = x.ocjenjuje && r.vrsta !== 'zag';
  // The pace stands where the stopwatch was, once there is a time and a distance.
  const naDaljinu = x.kutije.includes('dalj'), c = naDaljinu ? procitajRed(x, r, nacrt) : null;
  const brzina = gotov ? tempo(r.s!, x.v) : c && 'serija' in c && (nacrt?.sek || nacrt?.dalj) ? tempo(c.serija, x.v) : null;
  const kutija = (k: Kutija, siroka = false) => {
    const tekst = tekstKutije(x, r, k, nacrt), da = tipka === k, prazna = !tekst && !da;
    const jedinica = k === 'rep' ? (tekst === '1' ? 'rep' : 'reps') : k === 'sek' ? (x.minute ? 'min' : 'sec') : k === 'dalj' ? jedinicaDaljine(x.v) : x.jed;
    return (
      <button key={k} type="button" onClick={() => radnje.otvori(j, r, k)}
        className={`kuc${gotov || nacrt?.[k] || (da && !svjeze) ? ' upisana' : ''}${prazna && k !== 'pomoc' && k !== 'dalj' ? ' ceka' : ''}${da ? ` da${svjeze ? ' svjeze' : ''}` : ''}${siroka ? ' siroka' : ''}`}
        aria-label={`${NAZIV_KUTIJE(x, k)}, ${ime}: ${tekst || 'empty'}`}>
        <span>{x.vrsta === 'smith' && k === 'kg' && tekst === '0' && !da ? <small>bar only</small> : prazna ? <small>{k === 'pomoc' ? 'no help' : r.amrap && k === 'rep' ? `${x.pv.repMin}+ reps` : jedinica}</small> : <><b>{k === 'pomoc' && tekst ? '−' : ''}{tekst}</b><small>{jedinica}</small></>}</span>
      </button>
    );
  };
  const mozeW = !gotov && r.vrsta !== 'drop' && x.v.tip !== 'vrijeme';

  const red = useRef<HTMLDivElement>(null);
  const vuce = useRef<{ x: number; y: number; id: number; ide: boolean; prag: number } | null>(null), pusteno = useRef(-Infinity);
  const pomak = (px: number) => red.current?.style.setProperty('--x', `${px}px`);
  const smiri = () => { red.current?.classList.remove('vuce', 'preko'); pomak(0); };
  const pomakni = (e: Dodir) => {
    const s = vuce.current;
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y, a = Math.abs(dx);
    if (!s.ide) {
      // Up and down is the list's.
      if (Math.abs(dy) > 12 && a < Math.abs(dy) * 1.2) { vuce.current = null; return; }
      if (a < 9 || a < Math.abs(dy) * 1.2) return;
      s.ide = true;
      red.current!.classList.add('vuce');
      try { red.current!.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    }
    pomak(Math.sign(dx) * (a < NAJDALJE ? a : NAJDALJE + (a - NAJDALJE) * 0.22));
    const prag = a > PRAG ? Math.sign(dx) : 0;
    if (prag !== s.prag) { s.prag = prag; red.current!.classList.toggle('preko', !!prag); vibriraj(DODIR.prag); }
  };
  const pusti = (e: Dodir) => {
    const s = vuce.current;
    if (!s || e.pointerId !== s.id) return;
    vuce.current = null;
    if (!s.ide) return;
    pusteno.current = performance.now();
    if (e.type === 'pointercancel' || !s.prag) return smiri();
    if (s.prag > 0) { smiri(); return radnje.dodaj(j, r); }
    if (!radnje.smijeOtici(j, r)) return smiri();
    // The whole round of a superset goes at once.
    const svi = [...(red.current!.closest('.vk')?.querySelectorAll<HTMLElement>(`[data-krug="${krug}"]`) ?? [red.current!])];
    // The same elements show the sets that come after: they stand there at once, without sliding back in.
    const ocisti = () => { for (const q of svi) { q.style.transition = 'none'; q.classList.remove('vuce', 'preko', 'odlazi'); q.style.height = ''; q.style.removeProperty('--x'); void q.offsetHeight; q.style.transition = ''; } };
    if (mirnoKretanje()) { radnje.makni(j, r); return ocisti(); }
    for (const q of svi) { q.style.height = `${q.offsetHeight}px`; q.classList.remove('vuce', 'preko'); void q.offsetHeight; q.classList.add('odlazi'); }
    window.setTimeout(() => { radnje.makni(j, r); ocisti(); }, 330);
  };

  return (
    <div ref={red} data-krug={krug} className={`serija ${r.vrsta}${gotov ? ' gotova' : ''}${sada ? ' sada' : ''}${novi ? ' nova' : ''}`}
      onPointerDown={(e) => { vuce.current = { x: e.clientX, y: e.clientY, id: e.pointerId, ide: false, prag: 0 }; }}
      onPointerMove={pomakni} onPointerUp={pusti} onPointerCancel={pusti}
      // Letting go after a pull is not a tap on whatever is under the finger.
      onClickCapture={(e) => { if (performance.now() - pusteno.current < 120) { e.stopPropagation(); e.preventDefault(); } }}>
      {mozeW ? (
        <button type="button" className={`znak${sada ? ' sada' : ''}`} aria-label={r.vrsta === 'zag' ? `${Ime}: take it away` : `${Ime}: add a warm-up set`} onClick={() => radnje.broj(j, r)}><b key={r.vrsta}>{r.oznaka}</b></button>
      ) : (
        <button type="button" className={`znak${gotov ? ' gotov' : sada ? ' sada' : ''}`} aria-label={Ime} onClick={() => radnje.otvori(j, r, x.kutije[0])}>
          <b>{r.vrsta === 'drop' ? <Ikona ime="dolje" velicina={16} debljina={2.8} /> : r.oznaka}</b>
        </button>
      )}
      <div className={`kutije${naDaljinu ? ' daljina' : nacin ? '' : ' bez-ocjene'}`}>
        {x.kutije.map((k) => kutija(k, x.kutije.length === 1 && k === 'rep'))}
        {x.v.tip === 'vrijeme' && (gotov || (brzina && !mjeri) ? <span className="tempo">{brzina && <><b>{brzina.slice(0, brzina.indexOf(' '))}</b> {brzina.slice(brzina.indexOf(' ') + 1)}</>}</span> : (
          <button type="button" className={`mjeri${mjeri ? ' da' : ''}`} aria-label={mjeri ? 'Stop the stopwatch' : `Stopwatch, ${ime}`} onClick={() => radnje.stoperica(j, r)}>{mjeri ? <Stoperica od={mjeri} minute={x.minute} /> : 'Timer'}</button>
        ))}
        {ocjenjuje && nacin ? (
          <button type="button" className={`kuc ocjena${napor ? ' upisana' : ' ceka'}${tipka === 'ocjena' ? ' da' : ''}`} aria-label={`Rating, ${ime}: ${napor ? ocjenaRijecima(napor) : 'none yet'}`} onClick={() => radnje.otvori(j, r, 'ocjena')}>
            <span>{napor ? <Ocjena n={napor} /> : <small>{TRAZI[nacin]}</small>}</span>
          </button>
        ) : nacin && !naDaljinu && <span />}
        <Tipka className={`gotovo${gotov ? ' da' : napor || (sada && !ocjenjuje && !mjeri) ? ' spremno' : ''}`} pritisnuto={gotov} naziv={`Done, ${ime}`} onPritisak={() => radnje.gotovo(j, r)}>
          {gotov ? <Ikona ime="kvacica" velicina={19} debljina={3.2} /> : <span>Done</span>}
        </Tipka>
        {rekord && <span className="pr-pecat" aria-hidden="true">PR</span>}
      </div>
    </div>
  );
});
