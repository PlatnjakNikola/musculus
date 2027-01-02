import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom';
import { NovaVjezba } from '../components/BiracVjezbe';
import { ImeVjezbe } from '../components/ImeVjezbe';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { Sheet } from '../components/Sheet';
import { SlicicaVjezbe } from '../components/SlicicaVjezbe';
import { DodajSvoju, FilterVjezbi, PopisVjezbi, useTrazenje } from '../components/TrazenjeVjezbi';
import { Trazilica } from '../components/Trazilica';
import { misicVjezbe, NAZIV_MISICA, OPREMA_NAZIVI, zglobProblema, ZGLOBOVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { mojiRezultati } from '../lib/mojiRezultati';
import { naVisinu, visinaEkrana } from '../lib/naVrh';
import { imeIOprema, mn } from '../lib/format';
import { OPREMA_FILTER, SKUPINE_FILTER } from '../lib/trazenjeVjezbi';
import type { Vjezba } from '../types';
import { malim, prevedi } from '../lib/jezik';

const PO_STRANICI = 40;
/** Where the list was left, so coming back from an exercise lands on the same row. */
let ostavljeno = { adresa: '', koliko: PO_STRANICI, y: 0 };

/** The whole library: every exercise by muscle, with search and equipment, each one a tap away from how it's done. */
export function Vjezbe() {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  // Kept in the address, so coming back lands on the same search.
  const [par, setPar] = useSearchParams();
  const skupina = SKUPINE_FILTER.find((s) => s === par.get('m')) ?? null;
  const samoMoje = par.get('m') === 'yours';
  const oprema = OPREMA_FILTER.find(([o]) => o === par.get('o'))?.[0] ?? null;
  const trazi = par.get('q') ?? '';
  const adresa = par.toString();
  const vracen = useNavigationType() === 'POP' && ostavljeno.adresa === adresa;
  const [koliko, setKoliko] = useState(vracen ? ostavljeno.koliko : PO_STRANICI);
  const postavi = (x: Record<string, string | null>) => {
    const n = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(x)) if (v) n.set(k, v); else n.delete(k);
    setKoliko(PO_STRANICI);
    setPar(n, { replace: true });
  };

  const moje = useMemo(() => new Map(mojiRezultati(p, pr.kilaza).map(({ v, tekst }) => [v.id, tekst])), [p, pr.kilaza]);
  const odradene = useMemo(() => new Set(moje.keys()), [moje]);
  const bolni = useMemo(() => new Set(p.profil.problemi.map(zglobProblema)), [p.profil.problemi]);
  const moguce = useMemo(() => [...p.vjezbe.values()].filter((v) => (samoMoje ? moje.has(v.id) : !v.ukinuta)), [p.vjezbe, samoMoje, moje]);
  const { odjeljci, ukupno, nista } = useTrazenje({ vjezbe: moguce, trazi, skupina, oprema, odradene });
  const upit = trazi.trim();

  // Tapped or typed in, the box goes to the top of the screen and the results start from the best match.
  const traka = useRef<HTMLDivElement>(null);
  const naTraku = () => { const t = traka.current; if (t) naVisinu(t.offsetTop); };
  const [nova, setNova] = useState(false);

  const mjera = useRef({ adresa, koliko });
  useEffect(() => { mjera.current = { adresa, koliko }; }, [adresa, koliko]);
  useLayoutEffect(() => {
    // After the app's own jump to the top of a new screen.
    const id = vracen ? requestAnimationFrame(() => naVisinu(ostavljeno.y)) : 0;
    return () => cancelAnimationFrame(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const zapamti = () => { ostavljeno = { ...mjera.current, y: visinaEkrana() }; };

  const opis = (v: Vjezba) => {
    const jako = v.opterecuje.filter((z) => bolni.has(z));
    if (jako.length) return prevedi('Hard on: {0}', jako.map((z) => malim(ZGLOBOVI.find(([y]) => y === z)?.[1] ?? '')).join(', '));
    if (v.vlastita) return prevedi('Your exercise');
    return v.istezanje ? NAZIV_MISICA[misicVjezbe(v)] : imeIOprema(v)[1] ?? OPREMA_NAZIVI[v.oprema];
  };
  return (
    <main className="ekran">
      <div className="red zaglavlje"><Natrag /><h1>{prevedi('All exercises')}</h1></div>
      <div className="trazi-traka" ref={traka}>
        <Trazilica vrijednost={trazi} onFokus={naTraku} onChange={(v) => { postavi({ q: v }); naTraku(); }} ime={prevedi('Search exercises')} primjer={prevedi('e.g. single arm cable row')} />
        <FilterVjezbi skupina={skupina} oprema={oprema} onSkupina={(m) => postavi({ m })} onOprema={(o) => postavi({ o })}>
          {(moje.size > 0 || samoMoje) && <button type="button" className="cip" aria-pressed={samoMoje} onClick={() => postavi({ m: samoMoje ? null : 'yours' })}>{prevedi('Yours')}</button>}
        </FilterVjezbi>
      </div>
      {nova ? (
        <Sheet naslov={prevedi('Your own exercise')} onZatvori={() => setNova(false)}><NovaVjezba naziv={upit} onOdustani={() => setNova(false)} onSpremljena={(v) => { zapamti(); setNova(false); navigate(`/vjezba/${v.id}`); }} /></Sheet>
      ) : null}
      <span className={upit ? 'sr' : 'sporedno mali'} role="status">{ukupno ? mn(ukupno, 'exercise') : nista ? prevedi('Nothing for {0}', upit) : samoMoje && !moje.size ? prevedi('Every exercise you do will show up here.') : upit ? '' : prevedi('No such exercise. Try fewer filters.')}</span>
      <PopisVjezbi odjeljci={odjeljci} koliko={koliko} onKoliko={setKoliko} red={(v) => (
        <Link to={`/vjezba/${v.id}`} className="popis-red vjezba-red" onClick={zapamti}>
          <SlicicaVjezbe v={v} />
          <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0 }}>
            <strong><ImeVjezbe v={v} /></strong>
            <span className="sporedno mali" style={{ color: v.opterecuje.some((z) => bolni.has(z)) ? 'var(--reward)' : undefined }}>{opis(v)}{moje.has(v.id) ? ` · ${prevedi('best {0}', moje.get(v.id))}` : ''}</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
      )}>
        {(upit || !samoMoje) && <DodajSvoju upit={upit} nista={nista} filtri={!!(skupina || oprema || samoMoje)} onDodaj={() => setNova(true)} />}
      </PopisVjezbi>
    </main>
  );
}
