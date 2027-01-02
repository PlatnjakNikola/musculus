import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { br, formatVrijeme } from '../../lib/format';
import { RIR_OPCIJE, RPE_OPCIJE, type Napor, type NacinOcjene } from '../../lib/rpe';
import { DODIR, vibriraj } from '../../lib/vibracija';
import type { Ocjena } from '../../types';
import { Ikona } from '../Ikona';
import { Tipka } from '../Tipka';
import { useOstaloOdmora } from './OdmorTraka';
import { decimale, prevedi } from '../../lib/jezik';

const PITANJE: Record<NacinOcjene, string> = { osjecaj: prevedi('How did it feel?'), rir: prevedi('How many more could you do?'), rpe: prevedi('How hard was it?') };
const OSJECAJ: [Ocjena, string][] = [['lako', prevedi('Easy')], ['taman', prevedi('Just right')], ['tesko', prevedi('Hard')]];
/** From easy to hard, whichever way sets are rated. */
const ODGOVORI: Record<NacinOcjene, { n: Napor; tekst: string; ispod?: string; opis?: string }[][]> = {
  osjecaj: [OSJECAJ.map(([ocjena, tekst]) => ({ n: { ocjena }, tekst }))],
  rir: [[...RIR_OPCIJE].reverse().map((o) => ({ n: { rir: o.v }, tekst: o.naziv, ispod: o.v === 4 ? prevedi('easy') : o.v === 0 ? prevedi('all out') : undefined, opis: prevedi('{0} left: {1}', o.naziv, o.opis) }))],
  rpe: [true, false].map((cijele) => RPE_OPCIJE.filter((o) => Number.isInteger(o.v) === cijele).map((o) => ({ n: { rpe: o.v }, tekst: br(o.v), ispod: o.v === 10 ? 'max' : undefined, opis: `RPE ${o.v}: ${o.opis}` })))
};
const isto = (a: Napor | null, b: Napor) => !!a && JSON.stringify(a) === JSON.stringify(b);

export interface Unos {
  /** The set's number, in front of what is typed. */
  znak?: ReactNode;
  naslov: string;
  /** Last time's set; a tap takes it over. */
  prosli?: { tekst: string; uzmi: () => void };
  napomena?: string;
  /** A done set can go away from here. */
  onMakni?: () => void;
  /** The question of how hard it was, in the place of the digits. */
  ocjena?: { nacin: NacinOcjene; odabrano: Napor | null; onOdaberi: (n: Napor) => void };
  decimale: boolean;
  onTipka: (t: string) => void;
  /** The big key; an answer that saves by itself leaves it out. */
  dalje: { naziv: string; radi: () => void } | null;
}

/**
 * The workout's own number pad. It comes up from below like the phone's, over a list that stays where it was, and goes from
 * the weight to the reps to how hard it was without closing.
 */
export function PlocaUnosa({ unos, odmorDo, odmorUkupno, onZatvori, onVisina }: {
  unos: Unos | null; odmorDo: number | null; odmorUkupno: number;
  onZatvori: () => void;
  /** How much of the screen it covers. */
  onVisina: (px: number) => void;
}) {
  // It keeps its keys while it slides away.
  const zadnji = useRef(unos);
  if (unos) zadnji.current = unos;
  const u = zadnji.current, otvorena = !!unos;
  const ploca = useRef<HTMLDivElement>(null), unutra = useRef<HTMLDivElement>(null), bilaOtvorena = useRef(false);
  const odmor = useOstaloOdmora(otvorena && !u?.ocjena ? odmorDo : null, odmorUkupno);
  useLayoutEffect(() => {
    const el = ploca.current, un = unutra.current;
    if (!el || !un) return;
    if (!otvorena) { bilaOtvorena.current = false; return onVisina(0); }
    const uskladi = () => { el.style.height = `${un.offsetHeight}px`; onVisina(un.offsetHeight); };
    if (!bilaOtvorena.current) {
      // It opens at its full height and only slides; from step to step the height changes smoothly.
      el.style.transition = 'none';
      uskladi();
      void el.offsetHeight;
      el.style.transition = '';
    } else uskladi();
    bilaOtvorena.current = true;
    const promatrac = new ResizeObserver(uskladi);
    promatrac.observe(un);
    return () => promatrac.disconnect();
  }, [otvorena, u?.ocjena?.nacin, !!u?.ocjena, onVisina]);
  const dalje = u?.dalje && (
    <Tipka className="ploca-dalje" onPritisak={() => { vibriraj(DODIR.dalje); u.dalje!.radi(); }}>{u.dalje.naziv}</Tipka>
  );
  const znamenka = (t: string) => <Tipka key={t} odmah onPritisak={() => { vibriraj(DODIR.znamenka); u!.onTipka(t); }}>{t}</Tipka>;
  return (
    <div className={`ploca-unosa${otvorena ? ' da' : ''}`} ref={ploca} inert={!otvorena}>
      {u && (
        <div ref={unutra} className="ploca-unutra">
          <div className="ploca-glava">
            {u.znak && <span className="znak">{u.znak}</span>}
            <p>{u.naslov}</p>
            {u.onMakni ? <button type="button" className="ploca-uz" onClick={u.onMakni}>{prevedi('Remove set')}</button>
              : odmor ? <span className="ploca-uz">{prevedi('Rest {0}', formatVrijeme(odmor))}</span>
                : u.prosli ? <button type="button" className="ploca-uz" aria-label={prevedi('Use last time: {0}', u.prosli.tekst)} onClick={u.prosli.uzmi}>{prevedi('Last time {0}', u.prosli.tekst)}</button>
                  : u.napomena && <span className="ploca-uz">{u.napomena}</span>}
            <button type="button" className="ploca-spusti" aria-label={prevedi('Close the number pad')} onClick={onZatvori}><Ikona ime="dolje2" velicina={23} debljina={2.3} /></button>
          </div>
          {u.ocjena ? (
            <div key="ocjena" className={`ocjena ${u.ocjena.nacin}`} role="group" aria-label={PITANJE[u.ocjena.nacin]}>
              {ODGOVORI[u.ocjena.nacin].map((red, i) => (
                <div key={i} className="ocjena-red">
                  {red.map((o) => (
                    <Tipka key={o.tekst} naziv={o.opis} pritisnuto={isto(u.ocjena!.odabrano, o.n)} onPritisak={() => { vibriraj(DODIR.dalje); u.ocjena!.onOdaberi(o.n); }}>{o.tekst}{o.ispod && <small>{o.ispod}</small>}</Tipka>
                  ))}
                </div>
              ))}
              {dalje}
            </div>
          ) : (
            <div key="tipke" className="tipke" role="group" aria-label={prevedi('Number pad')}>
              <div className="tipke-polje">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(znamenka)}
                {u.decimale ? <Tipka odmah className="tiha" naziv={prevedi('Decimal point')} onPritisak={() => { vibriraj(DODIR.znamenka); u.onTipka('.'); }}>{decimale('.')}</Tipka> : <span />}
                {znamenka('0')}
                <Tipka odmah className="tiha" naziv={prevedi('Delete a digit')} onPritisak={() => { vibriraj(DODIR.znamenka); u.onTipka('brisi'); }}><Ikona ime="brisi" velicina={27} debljina={2} /></Tipka>
              </div>
              {dalje}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
export const pitanjeOcjene = (nacin: NacinOcjene) => PITANJE[nacin];
