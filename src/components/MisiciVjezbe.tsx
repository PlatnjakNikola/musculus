import { useEffect, useMemo, useState } from 'react';
import { misicVjezbe, NAZIV_MISICA } from '../data/vjezbe';
import { mozdaPokret } from '../lib/pokret/ima';
import type { Prikaz } from '../lib/pokret/prikaz';
import { sporedniMisici } from '../lib/volumen';
import type { Misic, Vjezba } from '../types';
import { PokretKartica } from './PokretKartica';
import { Legenda, TijeloKarta } from './TijeloKarta';

const POMOCNI = 'var(--primary-mid)';
/** The muscles an exercise works, on a body that does the exercise; on the still map when its movement isn't drawn. */
export function MisiciVjezbe({ v }: { v: Vjezba }) {
  const [ucitano, setUcitano] = useState<{ id: string; prikaz: Prikaz | null } | null>(null);
  const trazi = mozdaPokret(v);
  useEffect(() => {
    if (!trazi) return;
    let vazi = true;
    // The figure and the movements load the first time one is shown, not with the app; without them the still map stays.
    import('../lib/pokret/prikaz').then(({ prikaz }) => prikaz(v.id), () => null).then((p) => vazi && setUcitano({ id: v.id, prikaz: p }));
    return () => {
      vazi = false;
    };
  }, [v.id, trazi]);

  // On the body: the main muscle strong, the helping ones lighter. Cardio isn't a muscle, but what it works still shows.
  const glavni = misicVjezbe(v) === 'kardio' ? null : misicVjezbe(v);
  const pomocni = useMemo<Misic[]>(() => sporedniMisici(v).filter((m) => m !== 'kardio'), [v]);
  if (!glavni && !pomocni.length) return null;

  const naslov = v.istezanje ? 'What it stretches' : 'Muscles worked';
  const legenda: [string, string][] = [
    ...(glavni ? [['var(--primary)', NAZIV_MISICA[glavni]] as [string, string]] : []),
    ...(pomocni.length ? [[POMOCNI, pomocni.map((m) => NAZIV_MISICA[m]).join(', ')] as [string, string]] : [])
  ];
  const karta = {
    boja: (m: Misic) => (m === glavni ? 'var(--primary)' : pomocni.includes(m) ? POMOCNI : 'var(--track)'),
    opis: (m: Misic) => `${NAZIV_MISICA[m]}${m === glavni ? ': main' : pomocni.includes(m) ? ': helping' : ''}`
  };

  const stiglo = ucitano?.id === v.id;
  if (trazi && !stiglo) return <section className="kartica" aria-busy="true" style={{ gap: 10 }}><span className="oznaka">{naslov}</span><div style={{ height: 380 }} /></section>;
  if (trazi && ucitano?.prikaz) {
    return (
      <PokretKartica key={v.id} prikaz={ucitano.prikaz} glavni={glavni} pomocni={pomocni} naziv={v.naziv} naslov={v.istezanje ? 'Stretch' : 'Muscles'}
        mapa={(strana) => <TijeloKarta {...karta} strana={strana} legenda={[]} />} legenda={<Legenda boje={legenda} />} />
    );
  }
  return (
    <section className="kartica" style={{ gap: 10 }}>
      <span className="oznaka">{naslov}</span>
      <TijeloKarta {...karta} legenda={legenda} />
    </section>
  );
}
