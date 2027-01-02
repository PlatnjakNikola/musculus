import { useEffect, useState, type ReactNode } from 'react';
import { formatVrijeme } from '../../lib/format';
import { DODIR, vibriraj } from '../../lib/vibracija';
import { pripremiZvuk, zvukKrajaOdmora } from '../../lib/zvuk';
import type { Misic } from '../../types';
import { Ikona } from '../Ikona';
import { SlikaPokreta } from '../SlikaPokreta';
import { Tipka } from '../Tipka';
import { GlavaKartice, Kartica, Sklopivo } from './Kartica';
import { prevedi } from '../../lib/jezik';

/** One move of the warm-up or one stretch. */
export interface PokretUKartici {
  id: string;
  naziv: string;
  kako?: string;
  /** What it is for: "Shoulders, for Incline Press". */
  zasto?: string;
  misici?: Misic[];
  /** How much of it: "10 each way", or a timer. */
  koliko?: string;
  sekunde?: number;
  straneObje?: boolean;
}

/** Only the name, so all of it fits on one screen; a tap shows how it's done and on what. */
function Pokret({ p, desno }: { p: PokretUKartici; desno: ReactNode }) {
  const [otvoren, setOtvoren] = useState(false);
  // Drawn at the first look, and there from then on.
  const [viden, setViden] = useState(false);
  const imaVise = !!(p.kako || p.zasto);
  return (
    <li className={otvoren ? 'otvoren' : undefined}>
      <div className="pokret-red">
        {imaVise ? (
          <button type="button" className="pokret-ime" aria-expanded={otvoren} onClick={() => { setViden(true); setOtvoren(!otvoren); }}>{p.naziv}<Ikona ime="dolje2" velicina={15} debljina={2.6} /></button>
        ) : <span className="pokret-ime">{p.naziv}</span>}
        {desno}
      </div>
      {imaVise && (
        <div className="pokret-vise" inert={!otvoren}><div>
          <div className="pokret-opis">
            {viden && p.misici ? <SlikaPokreta id={p.id} misici={p.misici} sirina={64} visina={71} /> : <span />}
            <div>{p.kako && <p>{p.kako}</p>}{p.zasto && <em>{p.zasto}</em>}</div>
          </div>
        </div></div>
      )}
    </li>
  );
}

interface Mjeri { id: string; kraj: number; druga: boolean }

/**
 * Warm-up and Stretching: a card on the workout's list like any other, with one Done for all of it. A time counts down when
 * it's tapped, one side after the other when there are two; nothing has to be, it's there to keep the pace.
 */
export function KarticaPokreta({ naziv, minuta, uvod, dijelovi, gotova, preskocena, aktivna, otvorena, onSklopi, onGotovo }: {
  naziv: string; minuta: number; uvod: string;
  /** Under each heading its moves; without a heading they come straight after the introduction. */
  dijelovi: { naslov?: string; pokreti: PokretUKartici[] }[];
  gotova: boolean; preskocena: boolean; aktivna: boolean; otvorena: boolean;
  onSklopi: () => void; onGotovo: () => void;
}) {
  const [mjeri, setMjeri] = useState<Mjeri | null>(null);
  const [odmjereni, setOdmjereni] = useState<ReadonlySet<string>>(new Set());
  const [, otkucaj] = useState(0);
  const svi = dijelovi.flatMap((d) => d.pokreti);
  const ovaj = mjeri && svi.find((p) => p.id === mjeri.id);
  useEffect(() => {
    if (!mjeri || !ovaj?.sekunde) return;
    const sat = window.setInterval(() => {
      if (Date.now() < mjeri.kraj) return otkucaj((n) => n + 1);
      zvukKrajaOdmora();
      vibriraj(DODIR.gotovo);
      if (ovaj.straneObje && !mjeri.druga) return setMjeri({ ...mjeri, druga: true, kraj: Date.now() + ovaj.sekunde! * 1000 });
      setOdmjereni((o) => new Set(o).add(mjeri.id));
      setMjeri(null);
    }, 200);
    return () => window.clearInterval(sat);
  }, [mjeri, ovaj]);
  const mjerac = (p: PokretUKartici) => {
    const ide = mjeri?.id === p.id ? mjeri : null, ukupno = p.sekunde!;
    const ostalo = ide ? Math.max(0, Math.ceil((ide.kraj - Date.now()) / 1000)) : 0;
    const pise = ide ? `${formatVrijeme(ostalo)}${p.straneObje ? `, ${prevedi('side {0}', ide.druga ? 2 : 1)}` : ''}` : ukupno >= 60 ? `${Math.round(ukupno / 60)} min` : `${p.straneObje ? '2 × ' : ''}${ukupno} s`;
    return (
      <button type="button" className={`mjerac${ide ? ' ide' : ''}${odmjereni.has(p.id) ? ' odmjereno' : ''}`} aria-label={prevedi('{0} the timer, {1}: {2}', ide ? prevedi('Stop') : prevedi('Start'), p.naziv, pise)}
        onClick={() => { pripremiZvuk(); setMjeri(ide ? null : { id: p.id, druga: false, kraj: Date.now() + ukupno * 1000 }); }}>{pise}</button>
    );
  };
  return (
    <Kartica naziv={naziv} aktivna={aktivna} otvorena={otvorena}>
      <GlavaKartice naziv={naziv} gotova={gotova || preskocena} otvorena={otvorena} onSklopi={onSklopi} uz={preskocena && !otvorena && <small>{prevedi('Skipped')}</small>}>
        {!gotova && !preskocena && <span className="vk-min">{prevedi('about {0} min', minuta)}</span>}
      </GlavaKartice>
      <Sklopivo otvoreno={otvorena}>
        <p className="vk-opis">{uvod}</p>
        {dijelovi.map((d, i) => d.pokreti.length > 0 && (
          <div key={d.naslov ?? i} className="pokreti">
            {d.naslov && <h3>{d.naslov}</h3>}
            <ul aria-label={d.naslov ?? naziv}>{d.pokreti.map((p) => <Pokret key={p.id} p={p} desno={p.sekunde ? mjerac(p) : p.koliko && <span className="pokret-koliko">{p.koliko}</span>} />)}</ul>
          </div>
        ))}
        {!gotova && <Tipka className={`gumb${aktivna ? ' glavni' : ''}`} naziv={prevedi('{0} done', naziv)} onPritisak={() => { setMjeri(null); onGotovo(); }}>{prevedi('Done')}</Tipka>}
      </Sklopivo>
    </Kartica>
  );
}
