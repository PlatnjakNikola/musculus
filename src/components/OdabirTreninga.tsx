import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStanje } from '../kontekst';
import { bazaTreninga, MISICI_VRSTE, NAZIV_VRSTE, type GotovTrening, type Vrsta, VRSTE } from '../lib/baza';
import { minutaDana, misiciDana, rijecimaDana } from '../lib/danas';
import { imeIOprema, mn } from '../lib/format';
import type { Oprema, PlanDan, PlanVjezba } from '../types';
import { Ikona } from './Ikona';
import { LikoviDana } from './KarticaDana';
import { PregledTreninga } from './PregledTreninga';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';

/** The first few exercises by name and how many more: enough to know a workout without opening it. */
function Vjezbe({ vjezbe, koliko = 3 }: { vjezbe: PlanVjezba[]; koliko?: number }) {
  const { p } = useStanje();
  const imena = vjezbe.map((x) => { const v = p.vjezbe.get(x.vjezbaId); return v ? imeIOprema(v)[0] : x.vjezbaId; });
  return <span className="sporedno odabir-vjezbe">{imena.slice(0, koliko).join(', ')}{imena.length > koliko && `\u00A0+${imena.length - koliko}`}</span>;
}

/**
 * What to do today when the plan's workout isn't it: another day of the week, any ready workout by the part of the body, an
 * empty one, or a rest. A ready one is looked at first, and taken for today only or into the plan in that day's place.
 */
export function OdabirTreninga({ dani, dan, umjesto, kada, mjesto, krece, onDan, onGotov, onPrazan, onOporavak, onZatvori }: {
  dani: PlanDan[];
  /** The plan's day that stands today, and its name when a ready workout already took its place. */
  dan: number; umjesto: boolean;
  /** "Every Monday", or "Every time" when the plan has no fixed days. */
  kada: string;
  mjesto: Oprema; krece: boolean;
  onDan: (i: number) => void;
  onGotov: (t: GotovTrening, uvijek: boolean) => void;
  onPrazan: () => void; onOporavak: () => void; onZatvori: () => void;
}) {
  const { p } = useStanje();
  const [vrsta, setVrsta] = useState<Vrsta | null>(null);
  const [odabran, setOdabran] = useState<GotovTrening | null>(null);
  const baza = useMemo(() => bazaTreninga({ profil: p.profil, vlastite: p.vlastite, katalog: p.vjezbe, plan: p.plan, mjesto }), [p.profil, p.vlastite, p.vjezbe, p.plan, mjesto]);
  const popis = baza.filter((x) => x.vrsta === vrsta);
  // Another list starts at its top; back from a workout, the list is where it was left.
  const popisRef = useRef<HTMLUListElement>(null), ostavljen = useRef(0);
  const prozor = () => popisRef.current?.closest('.sheet');
  useLayoutEffect(() => { if (!odabran) { const p = prozor(); if (p) p.scrollTop = ostavljen.current; ostavljen.current = 0; } }, [vrsta, odabran]);

  if (odabran) {
    return (
      <PregledTreninga naziv={odabran.naziv} vjezbe={odabran.vjezbe} minuta={minutaDana(odabran.vjezbe, p.vjezbe)} katalog={p.vjezbe} misici={misiciDana(odabran.vjezbe, p.vjezbe)} krece={krece} bezPlana
        dno={<>
          <button type="button" className="gumb glavni" onClick={() => onGotov(odabran, false)}>{prevedi('Only today')}</button>
          <button type="button" className="gumb" onClick={() => onGotov(odabran, true)}>{prevedi('{0} instead of {1}', kada, dani[dan].naziv)}</button>
        </>}
        onNatrag={() => setOdabran(null)} onZatvori={onZatvori} />
    );
  }

  const redGotovog = (t: GotovTrening) => (
    <li key={t.kljuc}>
      <button type="button" className="popis-red odabir-red" onClick={() => { ostavljen.current = prozor()?.scrollTop ?? 0; setOdabran(t); }}>
        <span className="stup">
          <strong>{t.naziv}</strong>
          <Vjezbe vjezbe={t.vjezbe} />
          <span className="sporedno mali">{t.naziv.startsWith(t.izvor) ? '' : `${t.izvor}, `}{minutaDana(t.vjezbe, p.vjezbe)} min</span>
        </span>
        <Ikona ime="strelica" velicina={16} />
      </button>
    </li>
  );
  const ovajTjedan = (
    <ul className="popis" aria-label={prevedi('Your days')}>
      {dani.map((d, i) => (
        <li key={i}>
          <button type="button" className="popis-red odabir-red" aria-pressed={!umjesto && i === dan} onClick={() => onDan(i)}>
            <span className="stup">
              <strong>{d.naziv}</strong>
              <span className="sporedno">{rijecimaDana(d.vjezbe, p.vjezbe)}</span>
            </span>
            {!umjesto && i === dan ? <Ikona ime="kvacica" velicina={18} /> : <span className="sporedno mali">{minutaDana(d.vjezbe, p.vjezbe)} min</span>}
          </button>
        </li>
      ))}
    </ul>
  );
  const ostalo = (
    <ul className="popis" aria-label={prevedi('Something else')}>
      <li><button type="button" className="popis-red" disabled={krece} onClick={onPrazan}><span className="stup" style={{ gap: 0 }}><span>{prevedi('Free workout')}</span><span className="sporedno mali">{prevedi('Starts empty, add exercises as you go')}</span></span><Ikona ime="strelica" velicina={16} /></button></li>
      <li><button type="button" className="popis-red" disabled={krece} onClick={onOporavak}><span className="stup" style={{ gap: 0 }}><span>{prevedi('Recovery day')}</span><span className="sporedno mali">{prevedi('{0} waits for you', dani[dan].naziv)}</span></span><Ikona ime="strelica" velicina={16} /></button></li>
      <li><Link to="/programi" className="popis-red"><span className="stup" style={{ gap: 0 }}><span>{prevedi('Change the whole plan')}</span><span className="sporedno mali">{p.plan?.splitNaziv}</span></span><Ikona ime="strelica" velicina={16} /></Link></li>
    </ul>
  );

  return (
    <Sheet naslov={vrsta ? NAZIV_VRSTE[vrsta] : prevedi('What do you feel like?')} onZatvori={onZatvori}>
      {vrsta ? (<>
        <button type="button" className="tekst-gumb odabir-natrag" onClick={() => setVrsta(null)}><Ikona ime="natrag" velicina={18} />{prevedi('All kinds')}</button>
        <ul ref={popisRef} className="popis" aria-label={prevedi('{0} workouts#kind', NAZIV_VRSTE[vrsta])}>{popis.map(redGotovog)}</ul>
      </>) : (<>
        <div className="odabir-plocice" role="group" aria-label={prevedi('Kind of workout')}>
          {VRSTE.map((v) => {
            const koliko = baza.filter((x) => x.vrsta === v).length;
            return koliko > 0 && (
              <button key={v} type="button" className="odabir-plocica" aria-label={`${NAZIV_VRSTE[v]}, ${mn(koliko, 'workout')}`} onClick={() => setVrsta(v)}>
                <LikoviDana m={{ glavni: new Set(MISICI_VRSTE[v]), pomocni: new Set() }} />
                <strong>{NAZIV_VRSTE[v]}</strong><span className="sporedno mali">{mn(koliko, 'workout')}</span>
              </button>
            );
          })}
        </div>
        <h3 className="odabir-naslov">{prevedi('Or another day of your week')}</h3>
        {ovajTjedan}
        {ostalo}
      </>)}
    </Sheet>
  );
}
