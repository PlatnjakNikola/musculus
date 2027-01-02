import { useEffect, useMemo, useState } from 'react';
import { misicVjezbe, NAZIV_MISICA } from '../data/vjezbe';
import { mozdaPokret } from '../lib/pokret/ima';
import type { Prikaz } from '../lib/pokret/prikaz';
import { sporedniMisici } from '../lib/volumen';
import type { Misic, Vjezba } from '../types';
import { PolozajiVjezbe } from './PolozajiVjezbe';
import { Legenda, TijeloKarta } from './TijeloKarta';
import { prevedi } from '../lib/jezik';

const POMOCNI = 'var(--misic2)';
/** The muscles an exercise works, on a body at the start and the end of it; on the muscle map when it isn't drawn. */
export function MisiciVjezbe({ v }: { v: Vjezba }) {
  const [ucitano, setUcitano] = useState<{ id: string; prikaz: Prikaz | null } | null>(null);
  const trazi = mozdaPokret(v);
  useEffect(() => {
    if (!trazi) return;
    let vazi = true;
    // The figure and the positions load the first time one is shown, not with the app; without them the muscle map stays.
    import('../lib/pokret/prikaz').then(({ prikaz }) => prikaz(v.id), () => null).then((p) => vazi && setUcitano({ id: v.id, prikaz: p }));
    return () => {
      vazi = false;
    };
  }, [v.id, trazi]);

  // On the body: the main muscle strong, the helping ones lighter. Cardio isn't a muscle, but what it works still shows.
  const glavni = misicVjezbe(v) === 'kardio' ? null : misicVjezbe(v);
  const pomocni = useMemo<Misic[]>(() => sporedniMisici(v).filter((m) => m !== 'kardio'), [v]);
  if (!glavni && !pomocni.length) return null;

  const naslov = v.istezanje ? prevedi('What it stretches') : prevedi('Muscles worked');
  const legenda: [string, string][] = [
    ...(glavni ? [['var(--misic)', NAZIV_MISICA[glavni]] as [string, string]] : []),
    ...(pomocni.length ? [[POMOCNI, pomocni.map((m) => NAZIV_MISICA[m]).join(', ')] as [string, string]] : [])
  ];
  const karta = {
    boja: (m: Misic) => (m === glavni ? 'var(--misic)' : pomocni.includes(m) ? POMOCNI : 'var(--tijelo)'),
    opis: (m: Misic) => m === glavni ? prevedi('{0}: main', NAZIV_MISICA[m]) : pomocni.includes(m) ? prevedi('{0}: helping', NAZIV_MISICA[m]) : NAZIV_MISICA[m]
  };

  const stiglo = ucitano?.id === v.id;
  if (trazi && !stiglo) return <section className="slika-vjezbe" aria-busy="true"><div style={{ height: 380 }} /></section>;
  if (trazi && ucitano?.prikaz) {
    return (
      <PolozajiVjezbe key={v.id} prikaz={ucitano.prikaz} glavni={glavni} pomocni={pomocni} naziv={v.naziv}
        mapa={<TijeloKarta {...karta} legenda={[]} />} legenda={<Legenda boje={legenda} />} />
    );
  }
  return (
    <section className="kartica" style={{ gap: 12 }}>
      <h2>{naslov}</h2>
      <TijeloKarta {...karta} legenda={legenda} />
    </section>
  );
}
