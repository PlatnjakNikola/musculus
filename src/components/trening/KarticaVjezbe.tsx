import { Fragment, type ReactNode } from 'react';
import { serijeIPonavljanja } from '../../lib/danas';
import { ciljKardija } from '../../lib/daljina';
import { br, ciljVremena, imeIOprema, mn } from '../../lib/format';
import { tezina } from '../../lib/jedinice';
import type { Nacrt, Nacrti, Red, VjezbaTreninga } from '../../lib/redovi';
import { brojDropova } from '../../lib/tok';
import type { NacinOcjene } from '../../lib/rpe';
import { Ikona } from '../Ikona';
import { GlavaKartice, Kartica, Sklopivo } from './Kartica';
import { RedSerije, type Mjesto, type Radnje } from './RedSerije';
import { prevedi } from '../../lib/jezik';
import { prevediRedak } from '../../lib/jezikJsx';

/** Where the number pad types: an exercise, a row of it, and what in that row. */
export interface Gdje { j: number; kljuc: string; sto: Mjesto }

/** The small line under the name: what it's done with, and how many reps. */
export function opisVjezbe(x: VjezbaTreninga): ReactNode {
  const oprema = imeIOprema(x.v)[1]?.replace(/ Machine$/, ' machine'), plan = serijeIPonavljanja(x.pv, x.v);
  const dijelovi: ReactNode[] = [];
  if (oprema) dijelovi.push(oprema);
  if (x.v.poRuci) dijelovi.push(prevedi('{0} per hand', x.jed));
  // What the plan asks of a sport, in its own words too: "1000 m or more, with sprints".
  const sport = [x.minute && ciljKardija(x.pv, x.v), x.pv.napomena].filter((y): y is string => !!y);
  if (sport.length) dijelovi.push(...sport);
  else if (x.v.tip === 'vrijeme') dijelovi.push(dijelovi.length ? ciljVremena(x.v) : ciljVremena(x.v).replace(/^./, (s) => s.toUpperCase()));
  else if (plan) dijelovi.push(<span className="ne-lomi">{prevedi('{0} reps{1}', plan.ponavljanja, x.pv.rpe ? ` @ RPE ${br(x.pv.rpe)}` : '')}</span>);
  if (x.pv.posto && !x.pv.setovi) dijelovi.push(<span className="ne-lomi">{prevedi('{0}% of 1RM', br(x.pv.posto))}</span>);
  if (x.pv.amrap) dijelovi.push(<span className="ne-lomi">{prevedi('last set all-out')}</span>);
  if (x.pv.drugaSprava) dijelovi.push(<span className="ne-lomi">{prevedi('another machine')}</span>);
  return dijelovi.map((d, i) => <Fragment key={i}>{i > 0 && ', '}{d}</Fragment>);
}

/** One exercise, or the ones of a superset together. Every exercise looks the same from the start, all its sets in sight. */
export function KarticaVjezbe({ vjezbe, nacrti, ispravak, gdje, svjeze, sada, aktivna, otvorena, gotova, preskocene, rekordi, novi, sveZagrijane, nacin, mjeri, biljeske, napomene, tjedan, radnje, onSklopi, onSakrijSavjet }: {
  vjezbe: VjezbaTreninga[];
  nacrti: Record<string, Nacrti>;
  /** A done set being corrected. */
  ispravak: { id: number; nacrt: Nacrt } | null;
  gdje: Gdje | null; svjeze: boolean;
  sada: { j: number; kljuc: string } | null;
  aktivna: boolean; otvorena: boolean; gotova: boolean;
  preskocene: ReadonlySet<string>;
  rekordi: ReadonlySet<number>;
  /** The row just added. */
  novi: string | null;
  /** Exercises whose finished warm-up sets are all shown. */
  sveZagrijane: ReadonlySet<string>;
  nacin: NacinOcjene | null;
  mjeri: { vjezbaId: string; kljuc: string; od: number } | null;
  biljeske?: Record<string, string>;
  napomene: ReadonlyMap<string, { naslov: string; tekst: string }>;
  tjedan?: string;
  radnje: Radnje;
  onSklopi: () => void;
  onSakrijSavjet: (vjezbaId: string) => void;
}) {
  const superset = vjezbe.length > 1;
  const jedna = (x: VjezbaTreninga, prva: boolean) => {
    const { j, v } = x, moje = gdje?.j === j ? gdje : null, n = nacrti[v.id], skip = preskocene.has(v.id);
    const zag = x.redovi.filter((r) => r.vrsta === 'zag'), otvorenaZag = zag.some((r) => r.kljuc === moje?.kljuc);
    const slozi = zag.length > 1 && zag.every((r) => r.s) && !sveZagrijane.has(v.id) && !otvorenaZag;
    const rekord = x.redovi.some((r) => r.s && rekordi.has(r.s.id!));
    const prviDrop = x.redovi.find((r) => r.vrsta === 'drop')?.kljuc, prvaW = zag[0]?.kljuc;
    const brojSerija = Math.max(x.pv.serije, x.radnih);
    const red = (r: Red) => {
      if (slozi && r.vrsta === 'zag') {
        return r.kljuc !== prvaW ? null : (
          <button key="zagrijane" type="button" className="serija zag gotova sve-zag" onClick={() => radnje.otvoriZagrijane(j)}>
            <span className="znak gotov">W</span><span>{mn(zag.length, 'warm-up set')}</span><span className="tipka gotovo da"><Ikona ime="kvacica" velicina={19} debljina={3.2} /></span>
          </button>
        );
      }
      return (
        <Fragment key={r.kljuc}>
          {r.kljuc === prviDrop && <p className="drop-natpis">{prevediRedak('<0>Drop set.</0> No rest, less weight.', (x) => <b>{x}</b>)}</p>}
          <RedSerije x={x} r={r} nacrt={r.s ? (ispravak?.id === r.s.id ? ispravak?.nacrt : undefined) : n?.[r.vrsta][r.n]}
            tipka={moje?.kljuc === r.kljuc ? moje.sto : null} svjeze={svjeze} sada={sada?.j === j && sada.kljuc === r.kljuc}
            rekord={!!r.s && rekordi.has(r.s.id!)} novi={novi === `${j}/${r.kljuc}`} nacin={nacin}
            mjeri={mjeri?.vjezbaId === v.id && mjeri.kljuc === r.kljuc && !r.s ? mjeri.od : null} krug={superset && r.vrsta === 'radna' ? `r${r.i}` : `${j}-${r.kljuc}`} radnje={radnje} />
        </Fragment>
      );
    };
    const napomena = napomene.get(v.id);
    // The app goes lighter only with a word on why, and it's only a suggestion.
    const manje = !x.naPostotku && x.savjet.manje, ostaje = !!manje && x.savjet.kg === manje.ostani.kg;
    return (
      <div key={`${j}-${v.id}`} data-vjezba={j} className={prva ? undefined : 'vk-druga'}>
        <GlavaKartice naziv={imeIOprema(v)[0]} puniNaziv={v.naziv} gotova={gotova} otvorena={otvorena} onSklopi={prva ? onSklopi : undefined}
          uz={!otvorena && (rekord ? <span className="pr-pecat">PR</span> : skip && <small>{prevedi('Skipped')}</small>)}>
          {otvorena && <button type="button" className="vise-gumb" aria-label={prevedi('More for {0}', v.naziv)} onClick={() => radnje.vise(j)}><Ikona ime="vise" velicina={22} debljina={3.4} /></button>}
        </GlavaKartice>
        <Sklopivo otvoreno={otvorena}>
          <p className="vk-opis">{opisVjezbe(x)}</p>
          {tjedan && prva && <p className="vk-opis">{tjedan}</p>}
          {x.pv.drugaSprava && <p className="vk-opis">{prevedi('Today won\'t change your next weight or your records.')}</p>}
          {biljeske?.[v.id] && <p className="vk-biljeska"><Ikona ime="olovka" velicina={15} /><span>{biljeske[v.id]}</span></p>}
          {napomena && (
            <div className="vk-napomena" role="note">
              <strong><Ikona ime="bol" velicina={16} />{napomena.naslov}</strong>
              <p>{napomena.tekst}</p>
              <button type="button" className="tekst-gumb mali" onClick={() => onSakrijSavjet(v.id)}>{prevedi('Don\'t show again for this exercise')}</button>
            </div>
          )}
          {x.naPostotku && !x.jedanRM && !gotova && <button type="button" className="gumb mali vk-maks" onClick={() => radnje.maks(j)}>{prevedi('Set your 1RM to get the weights')}</button>}
          {manje && (
            <Sklopivo otvoreno={x.radnih === 0 && !gotova}>
              <div className="vk-izbor">
                <p>{manje.razlog}</p>
                <div className="cipovi" role="group" aria-label={prevedi('Weight today')}>
                  <button type="button" className="cip" aria-pressed={!ostaje} onClick={() => radnje.ostani(j, false)}>{tezina(manje.kg, v)}, {manje.cemu}</button>
                  <button type="button" className="cip" aria-pressed={ostaje} onClick={() => radnje.ostani(j, true)}>{prevedi('{0} again', tezina(manje.ostani.kg, v))}</button>
                </div>
              </div>
            </Sklopivo>
          )}
          {x.redovi.map(red)}
          <div className="vk-noga">
            {gotova ? <span /> : <button type="button" className="zamijeni" onClick={() => radnje.zamijeni(j)}><Ikona ime="zamjena" velicina={17} debljina={2.2} />{prevedi('Swap')}</button>}
            <div className="koliko-serija" role="group" aria-label={prevedi('Sets of {0}', v.naziv)}>
              <button type="button" aria-label={prevedi('One set fewer')} onClick={() => radnje.makni(j)}><Ikona ime="minus" velicina={15} debljina={2.8} /></button>
              <span>{mn(brojSerija, 'set')}</span>
              <button type="button" aria-label={prevedi('One set more')} onClick={() => radnje.dodaj(j)}><Ikona ime="plus" velicina={15} debljina={2.8} /></button>
            </div>
          </div>
        </Sklopivo>
      </div>
    );
  };
  return (
    <Kartica naziv={vjezbe.map((x) => x.v.naziv).join(` ${prevedi('and')} `)} aktivna={aktivna} pise={!!gdje} otvorena={otvorena}>
      {superset && <Sklopivo otvoreno={otvorena}><p className="superset-natpis">{prevediRedak('<0>Superset.</0> One set of each, then rest.', (x) => <b>{x}</b>)}</p></Sklopivo>}
      {vjezbe.map((x, i) => jedna(x, i === 0))}
    </Kartica>
  );
}

/** How much of an exercise is done, for its dash at the top: the drops count too, warm-up sets don't. */
export function udioVjezbe(x: VjezbaTreninga, preskocena: boolean): number {
  if (preskocena) return 1;
  const gotovih = x.redovi.filter((r) => r.s && r.vrsta !== 'zag').length;
  return gotovih / Math.max(1, gotovih, Math.max(x.pv.serije, x.radnih) + brojDropova(x.pv, x.v));
}
