import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { OPREMA_FILTER, odgovara, poMisicima, poredaj, rijeciUpita, SKUPINE_FILTER, useDrugaImena, useSlicne, type Odjeljak } from '../lib/trazenjeVjezbi';
import type { OpremaVjezbe, Vjezba } from '../types';
import { Ikona } from './Ikona';
import { prevedi } from '../lib/jezik';

/** A filter as one chip: it says what is picked, and the phone's own list does the picking. */
function Birac<T extends string>({ ime, sve, vrijednost, moguce, onOdaberi }: { ime: string; sve: string; vrijednost: T | null; moguce: [T, string][]; onOdaberi: (v: T | null) => void }) {
  return (
    <span className="cip filtar" data-odabran={!!vrijednost || undefined}>
      <span aria-hidden="true">{moguce.find(([v]) => v === vrijednost)?.[1] ?? sve}</span>
      <Ikona ime="strelica" velicina={16} />
      <select aria-label={ime} value={vrijednost ?? ''} onChange={(e) => onOdaberi((e.target.value || null) as T | null)}>
        <option value="">{sve}</option>
        {moguce.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
    </span>
  );
}

/** Both filters in one line, so the results start right under the search box. */
export function FilterVjezbi({ skupina, oprema, opreme, onSkupina, onOprema, children }: {
  skupina: string | null; oprema: OpremaVjezbe | null; onSkupina: (s: string | null) => void; onOprema: (o: OpremaVjezbe | null) => void;
  /** Only the equipment that is there. */
  opreme?: ReadonlySet<OpremaVjezbe>;
  children?: ReactNode;
}) {
  return (
    <div className="filtri-vjezbi" role="group" aria-label={prevedi('Filters')}>
      <Birac ime={prevedi('Muscle group')} sve={prevedi('All muscles')} vrijednost={skupina} moguce={SKUPINE_FILTER.map((s) => [s, s])} onOdaberi={onSkupina} />
      <Birac ime={prevedi('Equipment')} sve={prevedi('All equipment')} vrijednost={oprema} moguce={OPREMA_FILTER.filter(([o]) => !opreme || opreme.has(o))} onOdaberi={onOprema} />
      {children}
    </div>
  );
}

/**
 * What the search finds. With nothing typed it's the whole list by muscle; with words it's one list, best match first,
 * because with the keyboard up only a few rows are seen. Nothing found: what may have been meant.
 */
export function useTrazenje({ vjezbe, trazi, skupina, oprema, trenutna, odradene }: {
  vjezbe: Vjezba[]; trazi: string; skupina: string | null; oprema: OpremaVjezbe | null; trenutna?: Vjezba; odradene: ReadonlySet<string>;
}): { odjeljci: Odjeljak[]; ukupno: number; /** Nothing has that name, and nothing is like it either. */ nista: boolean } {
  const drugaImena = useDrugaImena();
  const sve = useMemo(() => {
    const poOpremi = oprema ? vjezbe.filter((v) => v.oprema === oprema) : vjezbe;
    return skupina ? poMisicima(poOpremi, trenutna).filter((o) => o.skupina === skupina).flatMap((o) => o.vjezbe) : poOpremi;
  }, [vjezbe, oprema, skupina, trenutna]);
  const upit = trazi.trim();
  const nadjene = useMemo(() => {
    const rijeci = rijeciUpita(upit);
    return rijeci.length ? poredaj(sve.filter((v) => odgovara(v, rijeci, drugaImena)), upit, odradene, trenutna) : [];
  }, [sve, upit, drugaImena, odradene, trenutna]);
  const nema = !!upit && !nadjene.length;
  const { vjezbe: slicne, trazi: jos } = useSlicne(nema, upit, sve);
  return useMemo(() => {
    if (!upit) { const odjeljci = poMisicima(sve, trenutna); return { odjeljci, ukupno: sve.length, nista: false }; }
    const u = nema ? poredaj(slicne, upit, odradene, trenutna) : nadjene;
    return { odjeljci: u.length ? [{ kljuc: 'nadjeno', skupina: '', naslov: nema ? prevedi('Did you mean') : '', vjezbe: u }] : [], ukupno: u.length, nista: nema && !jos && !u.length };
  }, [upit, sve, nadjene, slicne, nema, jos, odradene, trenutna]);
}

const PO_STRANICI = 40;
/** The list, drawn a screenful or two at a time: all 800 rows at once make a weak phone stutter. */
export function PopisVjezbi({ odjeljci, red, okvir, ime, koliko = PO_STRANICI, onKoliko, children }: {
  odjeljci: Odjeljak[]; red: (v: Vjezba) => ReactNode; ime?: string;
  /** What scrolls, when it isn't the screen. */
  okvir?: RefObject<HTMLElement | null>;
  koliko?: number; onKoliko?: (n: number) => void;
  /** After the last row. */
  children?: ReactNode;
}) {
  const [moje, setMoje] = useState(koliko);
  // Another search: from its first screenful again.
  const [za, setZa] = useState(odjeljci);
  if (za !== odjeljci) { setZa(odjeljci); setMoje(koliko); }
  const n = onKoliko ? koliko : moje;
  const jos = onKoliko ?? setMoje;
  const kraj = useRef<HTMLDivElement>(null);
  const ima = odjeljci.reduce((z, o) => z + o.vjezbe.length, 0) > n;
  useEffect(() => {
    if (!ima || !kraj.current) return;
    const io = new IntersectionObserver((e) => { if (e.at(-1)!.isIntersecting) jos(n + PO_STRANICI); }, { root: okvir?.current ?? null, rootMargin: '800px 0px' });
    io.observe(kraj.current);
    return () => io.disconnect();
  }, [ima, n]); // eslint-disable-line react-hooks/exhaustive-deps
  let ostalo = n;
  return (
    <>
      {odjeljci.map((o) => {
        const u = o.vjezbe.slice(0, Math.max(0, ostalo));
        ostalo -= o.vjezbe.length;
        if (!u.length) return null;
        return (
          <section key={o.kljuc} className="stup" style={{ gap: 8 }}>
            {o.naslov && <h2>{o.naslov}</h2>}
            <ul className="popis kartica" aria-label={ime}>{u.map((v) => <li key={v.id}>{red(v)}</li>)}</ul>
          </section>
        );
      })}
      {ima ? <div ref={kraj} style={{ height: 1 }} /> : children}
    </>
  );
}

/** For what isn't in the library: added under the name that was typed. Loud only when there is nothing else to pick. */
export function DodajSvoju({ upit, nista, filtri, onDodaj }: { upit: string; nista: boolean; filtri: boolean; onDodaj: () => void }) {
  if (!nista) return <button type="button" className="tekst-gumb dodaj-svoju" onClick={onDodaj}>{upit ? prevedi('Add “{0}” as your own', upit) : prevedi('Add your own exercise')}</button>;
  return (
    <div className="nema-nalaza">
      <p>{prevedi('Nothing called “{0}”{1}', upit, filtri ? prevedi(' with these filters') : '')}.</p>
      <button type="button" className="gumb" onClick={onDodaj}><Ikona ime="plus" velicina={18} />{prevedi('Add “{0}” as your own', upit)}</button>
    </div>
  );
}

/** How much of the page the keyboard covers, where it lies over the page instead of shrinking it (iPhone, Chrome). */
export function useVisinaTipkovnice(): number {
  const [visina, setVisina] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const mjeri = () => {
      const pokriveno = window.innerHeight - vv.height - vv.offsetTop;
      setVisina(vv.scale < 1.05 && pokriveno > 100 ? Math.round(pokriveno) : 0);
    };
    mjeri();
    vv.addEventListener('resize', mjeri);
    vv.addEventListener('scroll', mjeri);
    return () => { vv.removeEventListener('resize', mjeri); vv.removeEventListener('scroll', mjeri); };
  }, []);
  return visina;
}
