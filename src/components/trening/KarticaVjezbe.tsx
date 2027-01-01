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

/** Where the number pad types: an exercise, a row of it, and what in that row. */
export interface Gdje { j: number; kljuc: string; sto: Mjesto }

/** The small line under the name: what it's done with, what the bar weighs, and how many reps. */
export function opisVjezbe(x: VjezbaTreninga, sipka?: ReactNode): ReactNode {
  const oprema = imeIOprema(x.v)[1]?.replace(/ Machine$/, ' machine'), plan = serijeIPonavljanja(x.pv, x.v);
  const dijelovi: ReactNode[] = [];
  if (oprema) dijelovi.push(sipka ? oprema.replace(/ machine$/, '') : oprema);
  if (sipka) dijelovi.push(<>{sipka} bar</>);
  if (x.v.poRuci) dijelovi.push(`${x.jed} per hand`);
  // What the plan asks of a sport, in its own words too: "1000 m or more, with sprints".
  const sport = [x.minute && ciljKardija(x.pv, x.v), x.pv.napomena].filter((y): y is string => !!y);
  if (sport.length) dijelovi.push(...sport);
  else if (x.v.tip === 'vrijeme') dijelovi.push(dijelovi.length ? ciljVremena(x.v) : ciljVremena(x.v).replace(/^./, (s) => s.toUpperCase()));
  else if (plan) dijelovi.push(<span className="ne-lomi">{plan.ponavljanja} reps{x.pv.rpe ? ` @ RPE ${br(x.pv.rpe)}` : ''}</span>);
  if (x.pv.posto && !x.pv.setovi) dijelovi.push(<span className="ne-lomi">{br(x.pv.posto)}% of 1RM</span>);
  if (x.pv.amrap) dijelovi.push(<span className="ne-lomi">last set all-out</span>);
  return dijelovi.map((d, i) => <Fragment key={i}>{i > 0 && ', '}{d}</Fragment>);
}

/** The bar as a box of its own while nobody has said what it weighs, or while it is being changed. Then only the number under the name is left of it. */
function RedSipke({ x, otvoren, tekst, tipka, svjeze, onOtvori }: { x: VjezbaTreninga; otvoren: boolean; tekst: string; tipka: boolean; svjeze: boolean; onOtvori: () => void }) {
  return (
    <div className={`sipka-red${otvoren ? '' : ' zatvoren'}`} inert={!otvoren}><div><div className="sipka-unutra">
      <i aria-hidden="true">Bar</i>
      <button type="button" className={`kuc${tipka ? ` da${svjeze ? ' svjeze' : ' upisana'}` : ' ceka'}`} aria-label={`Weight of the bar (${x.jed}): ${tekst}`} onClick={onOtvori}><span><b>{tekst}</b><small>{x.jed}</small></span></button>
      <p>How heavy is the {x.vrsta === 'ez' ? 'EZ bar' : 'empty bar'}?</p>
    </div></div></div>
  );
}

/** One exercise, or the ones of a superset together. Every exercise looks the same from the start, all its sets in sight. */
export function KarticaVjezbe({ vjezbe, nacrti, ispravak, gdje, svjeze, sipkaTekst, sada, aktivna, otvorena, gotova, preskocene, rekordi, novi, sveZagrijane, nacin, mjeri, biljeske, napomene, tjedan, radnje, onSklopi, onSakrijSavjet }: {
  vjezbe: VjezbaTreninga[];
  nacrti: Record<string, Nacrti>;
  /** A done set being corrected. */
  ispravak: { id: number; nacrt: Nacrt } | null;
  gdje: Gdje | null; svjeze: boolean; sipkaTekst: string;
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
    const naSipki = moje?.sto === 'sipka', brojSerija = Math.max(x.pv.serije, x.radnih);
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
          {r.kljuc === prviDrop && <p className="drop-natpis"><b>Drop set.</b> No rest, less weight.</p>}
          <RedSerije x={x} r={r} nacrt={r.s ? (ispravak?.id === r.s.id ? ispravak?.nacrt : undefined) : n?.[r.vrsta][r.n]}
            tipka={moje?.kljuc === r.kljuc ? moje.sto : null} svjeze={svjeze} sada={sada?.j === j && sada.kljuc === r.kljuc}
            rekord={!!r.s && rekordi.has(r.s.id!)} novi={novi === `${j}/${r.kljuc}`} nacin={nacin}
            mjeri={mjeri?.vjezbaId === v.id && mjeri.kljuc === r.kljuc && !r.s ? mjeri.od : null} krug={superset && r.vrsta === 'radna' ? `r${r.i}` : `${j}-${r.kljuc}`} radnje={radnje} />
        </Fragment>
      );
    };
    const sipka = x.vrsta && !x.pitaSipku && <button type="button" className="sipka-broj" aria-label={`${tezina(x.sipka, v)}, change the bar`} onClick={() => radnje.sipka(j)}>{tezina(x.sipka, v)}</button>;
    const napomena = napomene.get(v.id);
    return (
      <div key={`${j}-${v.id}`} data-vjezba={j} className={prva ? undefined : 'vk-druga'}>
        <GlavaKartice naziv={imeIOprema(v)[0]} puniNaziv={v.naziv} gotova={gotova} otvorena={otvorena} onSklopi={prva ? onSklopi : undefined}
          uz={!otvorena && (rekord ? <span className="pr-pecat">PR</span> : skip && <small>Skipped</small>)}>
          {otvorena && <button type="button" className="vise-gumb" aria-label={`More for ${v.naziv}`} onClick={() => radnje.vise(j)}><Ikona ime="vise" velicina={22} debljina={3.4} /></button>}
        </GlavaKartice>
        <Sklopivo otvoreno={otvorena}>
          <p className="vk-opis">{opisVjezbe(x, sipka)}</p>
          {tjedan && prva && <p className="vk-opis">{tjedan}</p>}
          {biljeske?.[v.id] && <p className="vk-biljeska"><Ikona ime="olovka" velicina={15} /><span>{biljeske[v.id]}</span></p>}
          {napomena && (
            <div className="vk-napomena" role="note">
              <strong><Ikona ime="bol" velicina={16} />{napomena.naslov}</strong>
              <p>{napomena.tekst}</p>
              <button type="button" className="tekst-gumb mali" onClick={() => onSakrijSavjet(v.id)}>Don't show again for this exercise</button>
            </div>
          )}
          {x.naPostotku && !x.jedanRM && !gotova && <button type="button" className="gumb mali vk-maks" onClick={() => radnje.maks(j)}>Set your 1RM to get the weights</button>}
          {x.vrsta && <RedSipke x={x} otvoren={x.pitaSipku || naSipki} tekst={naSipki ? sipkaTekst : tezina(x.sipka, v).replace(/ \w+$/, '')} tipka={naSipki} svjeze={svjeze} onOtvori={() => radnje.sipka(j)} />}
          {x.redovi.map(red)}
          <div className="vk-noga">
            {gotova ? <span /> : <button type="button" className="zamijeni" onClick={() => radnje.zamijeni(j)}><Ikona ime="zamjena" velicina={17} debljina={2.2} />Swap</button>}
            <div className="koliko-serija" role="group" aria-label={`Sets of ${v.naziv}`}>
              <button type="button" aria-label="One set fewer" onClick={() => radnje.makni(j)}><Ikona ime="minus" velicina={15} debljina={2.8} /></button>
              <span>{mn(brojSerija, 'set')}</span>
              <button type="button" aria-label="One set more" onClick={() => radnje.dodaj(j)}><Ikona ime="plus" velicina={15} debljina={2.8} /></button>
            </div>
          </div>
        </Sklopivo>
      </div>
    );
  };
  return (
    <Kartica naziv={vjezbe.map((x) => x.v.naziv).join(' and ')} aktivna={aktivna} pise={!!gdje} otvorena={otvorena}>
      {superset && <Sklopivo otvoreno={otvorena}><p className="superset-natpis"><b>Superset.</b> One set of each, then rest.</p></Sklopivo>}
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
