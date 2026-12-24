import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigationType, useSearchParams } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { SlicicaVjezbe } from '../components/SlicicaVjezbe';
import { misicVjezbe, NAZIV_MISICA, OPREMA_NAZIVI, SKUPINE_MISICA, zglobProblema, ZGLOBOVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { mojiRezultati } from '../lib/mojiRezultati';
import { naVisinu, visinaEkrana } from '../lib/naVrh';
import { mn } from '../lib/format';
import { ISTEZANJE, KARDIO, odgovara, OPREMA_FILTER, rijeciUpita, SKUPINE_FILTER, useDrugaImena } from '../lib/trazenjeVjezbi';
import type { Vjezba } from '../types';

const PO_STRANICI = 40;
/** Where the list was left, so coming back from an exercise lands on the same row. */
let ostavljeno = { adresa: '', koliko: PO_STRANICI, y: 0 };

/** The whole library: every exercise by muscle, with search and equipment, each one a tap away from how it's done. */
export function Vjezbe() {
  const { p, pr } = useStanje();
  // Kept in the address, so coming back lands on the same search.
  const [par, setPar] = useSearchParams();
  const skupina = SKUPINE_FILTER.find((s) => s === par.get('m')) ?? null;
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

  const drugaImena = useDrugaImena();
  const moje = useMemo(() => new Map(mojiRezultati(p, pr.kilaza).map(({ v, tekst }) => [v.id, tekst])), [p, pr.kilaza]);
  const bolni = useMemo(() => new Set(p.profil.problemi.map(zglobProblema)), [p.profil.problemi]);
  const odjeljci = useMemo(() => {
    const upit = rijeciUpita(trazi);
    const sve = [...p.vjezbe.values()].filter((v) => !v.ukinuta && (!oprema || v.oprema === oprema) && odgovara(v, upit, drugaImena));
    const redMisica = SKUPINE_MISICA.flatMap((g) => g.misici.map(([m]) => m));
    return [
      ...SKUPINE_MISICA.flatMap((g) => g.misici.map(([m, n]) => ({ skupina: g.naziv, naslov: g.naziv === n ? n : `${g.naziv} · ${n}`, vjezbe: sve.filter((v) => !v.istezanje && misicVjezbe(v) === m) }))),
      { skupina: KARDIO, naslov: KARDIO, vjezbe: sve.filter((v) => !v.istezanje && misicVjezbe(v) === 'kardio') },
      { skupina: ISTEZANJE, naslov: 'Stretching and mobility', vjezbe: sve.filter((v) => v.istezanje).sort((a, b) => redMisica.indexOf(misicVjezbe(a)) - redMisica.indexOf(misicVjezbe(b))) }
    ].filter((o) => o.vjezbe.length && (!skupina || o.skupina === skupina));
  }, [p.vjezbe, trazi, oprema, skupina, drugaImena]);
  const ukupno = odjeljci.reduce((n, o) => n + o.vjezbe.length, 0);

  const mjera = useRef({ adresa, koliko });
  useEffect(() => { mjera.current = { adresa, koliko }; }, [adresa, koliko]);
  useLayoutEffect(() => {
    // After the app's own jump to the top of a new screen.
    const id = vracen ? requestAnimationFrame(() => naVisinu(ostavljeno.y)) : 0;
    return () => cancelAnimationFrame(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const zapamti = () => { ostavljeno = { ...mjera.current, y: visinaEkrana() }; };

  // The next rows come in before the end of the list is reached.
  const kraj = useRef<HTMLDivElement>(null);
  const ima = ukupno > koliko;
  useEffect(() => {
    if (!ima || !kraj.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setKoliko((n) => n + PO_STRANICI); }, { rootMargin: '800px 0px' });
    io.observe(kraj.current);
    return () => io.disconnect();
  }, [ima, koliko]);

  const opis = (v: Vjezba) => {
    const jako = v.opterecuje.filter((z) => bolni.has(z));
    if (jako.length) return `Hard on: ${jako.map((z) => ZGLOBOVI.find(([y]) => y === z)?.[1].toLowerCase()).join(', ')}`;
    if (v.vlastita) return 'Your exercise';
    return v.istezanje ? NAZIV_MISICA[misicVjezbe(v)] : OPREMA_NAZIVI[v.oprema];
  };
  let ostalo = koliko;
  return (
    <main className="ekran">
      <div className="red"><Natrag /></div>
      <h1>All exercises</h1>
      <label className="trazilica">
        <Ikona ime="trazi" velicina={19} />
        <input type="text" enterKeyHint="search" autoComplete="off" value={trazi} aria-label="Search exercises" placeholder="e.g. single arm cable row" onChange={(e) => postavi({ q: e.target.value })} />
        {trazi && <button type="button" aria-label="Clear search" onClick={() => postavi({ q: null })}><Ikona ime="zatvori" velicina={18} /></button>}
      </label>
      <div className="stup" style={{ gap: 8 }}>
        <div className="cipovi klizni" role="group" aria-label="Muscle group">
          <button type="button" className="cip" aria-pressed={!skupina} onClick={() => postavi({ m: null })}>All</button>
          {SKUPINE_FILTER.map((g) => <button key={g} type="button" className="cip" aria-pressed={skupina === g} onClick={() => postavi({ m: skupina === g ? null : g })}>{g}</button>)}
        </div>
        <div className="cipovi klizni" role="group" aria-label="Equipment">
          {OPREMA_FILTER.map(([o, n]) => <button key={o} type="button" className="cip" aria-pressed={oprema === o} onClick={() => postavi({ o: oprema === o ? null : o })}>{n}</button>)}
        </div>
      </div>
      <span className="sporedno mali" role="status">{ukupno ? mn(ukupno, 'exercise') : 'No such exercise. Try other words or fewer filters.'}</span>
      {odjeljci.map((o) => {
        const u = o.vjezbe.slice(0, Math.max(0, ostalo));
        ostalo -= o.vjezbe.length;
        if (!u.length) return null;
        return (
          <section key={o.naslov} className="stup" style={{ gap: 6 }}>
            <h2 className="oznaka" style={{ margin: 0 }}>{o.naslov}</h2>
            <ul className="popis kartica" style={{ padding: '2px 16px 2px 10px' }}>
              {u.map((v) => (
                <li key={v.id}>
                  <Link to={`/vjezba/${v.id}`} className="popis-red vjezba-red" onClick={zapamti}>
                    <SlicicaVjezbe v={v} />
                    <span className="stup" style={{ gap: 1, flex: 1, minWidth: 0 }}>
                      <strong>{v.naziv}</strong>
                      <span className="sporedno mali" style={{ color: v.opterecuje.some((z) => bolni.has(z)) ? 'var(--reward)' : undefined }}>{opis(v)}{moje.has(v.id) ? ` · best ${moje.get(v.id)}` : ''}</span>
                    </span>
                    <Ikona ime="strelica" velicina={18} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {ima && <div ref={kraj} style={{ height: 1 }} />}
    </main>
  );
}
