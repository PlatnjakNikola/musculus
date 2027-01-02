import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { Medalja } from '../components/Medalja';
import { TrofejRed } from '../components/Trofej';
import { useOtvoreno, useStanje } from '../kontekst';
import { br, mn } from '../lib/format';
import { formatDatum } from '../lib/vrijeme';
import { nadjiZnacku, NAZIV_RAZINE, razinaZnacke, zaBrojTreninga, ZNACKE, type Znacka } from '../lib/znacke';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

/** Badges whose numbers are a multiple of bodyweight, so they would give it away. */
const ZNACKE_S_KILAZOM = ['kilaza_na_klupi', 'dvostruko_mrtvo'];

function stazTekst(mjeseci: number): string {
  const m = Math.floor(mjeseci);
  const g = Math.floor(m / 12);
  const ost = m % 12;
  if (m < 1) return prevedi('Just getting started');
  if (g === 0) return prevedi('Training for {0}', mn(m, 'month'));
  return prevedi('Training for {0} y{1}', g, ost ? ` ${ost} mo` : '');
}

export function Profil() {
  const { p, pr } = useStanje();
  const [znacka, setZnacka] = useState<Znacka | null>(null);
  const osvojene = new Map(p.znacke.map((z) => [z.id, z]));
  const sakrij = p.profil.sakrijKilazu;
  // A long word in the name leaves the rank a line of its own on a narrow phone.
  const dugoIme = /\S{11}/.test(p.profil.ime);
  /** How far a locked badge is, 0 to 1, for the ring around it. */
  const udio = (z: Znacka) => {
    const n = z.napredak?.(pr.kontekstZnacki);
    return n && n.cilj > 0 ? Math.max(0, n.trenutno) / n.cilj : 0;
  };
  /** The same in numbers, "40 / 83 kg"; a share when the numbers would give away a hidden bodyweight. */
  const koliko = (z: Znacka) => {
    const n = z.napredak?.(pr.kontekstZnacki);
    if (!n) return '';
    const imam = Math.min(n.trenutno, n.cilj);
    return sakrij && ZNACKE_S_KILAZOM.includes(z.id) ? `${Math.floor(udio(z) * 100)}%` : `${br(imam >= 100 ? Math.floor(imam) : imam)} / ${br(n.cilj)}${n.jedinica ? ` ${n.jedinica}` : ''}`;
  };
  const [okret, setOkret] = useState(0);
  const [sve, setSve] = useState(false);
  const otvoreno = useOtvoreno();
  // Before the first workout just its badge, one row until the league opens, then two: the last four earned and the closest
  // ones after them. The rest is one tap away.
  const zaradene = [...p.znacke].sort((a, b) => b.datum.localeCompare(a.datum)).map((z) => nadjiZnacku(z.id)).filter((z) => !!z);
  const zakljucane = ZNACKE.filter((z) => !osvojene.has(z.id));
  const najblize = zakljucane.map((z) => ({ z, u: udio(z) })).filter((x) => x.u > 0 && x.u < 1).sort((a, b) => b.u - a.u).map((x) => x.z);
  const redom = otvoreno.rang ? [...najblize, ...zakljucane.filter((z) => !najblize.includes(z))] : zakljucane.filter((z) => z.id === 'prvi_trening');
  const prikazane = sve ? [...zaradene, ...zakljucane] : [...zaradene.slice(0, 4), ...redom].slice(0, otvoreno.liga ? 8 : 4);

  return (
    <main className="ekran">
      <header className="red" style={{ gap: 16, flexWrap: dugoIme ? 'wrap' : undefined }}>
        <span aria-hidden="true" style={{ flex: 'none', width: 52, height: 52, borderRadius: '50%', background: 'var(--text)', color: 'var(--bg)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: '1.25rem' }}>{p.profil.ime ? p.profil.ime.slice(0, 1).toUpperCase() : <Ikona ime="profil" velicina={26} />}</span>
        <div className="stup" style={{ flex: dugoIme ? '1 1 auto' : 1, maxWidth: 'calc(100% - 66px)', gap: 4, minWidth: 0 }}>
          <h1 style={{ overflowWrap: 'anywhere' }}>{p.profil.ime || prevedi('My profile')}</h1>
          <span className="sporedno">{stazTekst(pr.staz)}</span>
        </div>
        {otvoreno.rang && pr.ukupno && <span className="red" style={{ flex: 'none', gap: 4, fontWeight: 600, whiteSpace: 'nowrap', color: BOJA_RANGA[pr.ukupno.rang] }}><RankIcon rang={pr.ukupno.rang} size={34} />{pr.ukupno.naziv}</span>}
      </header>

      <dl className="kartica brojevi">
        {([[p.treninzi.length, 'workout', 'workouts'], [pr.niz, prevedi('week in a row'), prevedi('weeks in a row')], [p.znacke.length, 'badge', 'badges']] as const).map(([n, a, b]) => {
          const [broj, ...rijeci] = mn(n, a, b).split(' ');
          return <div key={b}><dd>{broj}</dd><dt className="sporedno">{rijeci.join(' ')}</dt></div>;
        })}
      </dl>

      <ul className="popis kartica postavke-popis">
        <li>
          <Link to="/vjezbe" className="popis-red postavka">
            <span className="postavka-ikona"><Ikona ime="sipka" velicina={19} /></span>
            <strong style={{ flex: 1 }}>{prevedi('All exercises')}</strong>
            <Ikona ime="strelica" velicina={18} />
          </Link>
        </li>
        <li>
          <Link to="/povijest" className="popis-red postavka">
            <span className="postavka-ikona"><Ikona ime="povijest" velicina={19} /></span>
            <strong style={{ flex: 1 }}>{prevedi('History')}</strong>
            <Ikona ime="strelica" velicina={18} />
          </Link>
        </li>
        <li>
          <Link to="/postavke" className="popis-red postavka">
            <span className="postavka-ikona"><Ikona ime="postavke" velicina={19} /></span>
            <strong style={{ flex: 1 }}>{prevedi('Settings')}</strong>
            <Ikona ime="strelica" velicina={18} />
          </Link>
        </li>
      </ul>

      <section className="kartica">
        <h2 className="red razmak">{prevediRedak('Badges {0}', <span className="sporedno">{prevedi('{0} earned', zaradene.length)}</span>)}</h2>
        <ul className="znacke-mreza" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '16px 8px' }}>
          {prikazane.map((z) => {
            const ima = osvojene.has(z.id);
            return (
              <li key={z.id}>
                <button type="button" className={`znacka${ima ? '' : ' zakljucana'}`} onClick={() => { setZnacka(z); setOkret(ima ? 1 : 0); }} aria-label={`${z.naziv}${ima ? ', earned' : ', locked'}`}>
                  <Medalja z={z} velicina={54} zakljucana={!ima} napredak={ima ? undefined : udio(z)} />
                  <span className="znacka-naziv">{z.naziv.replace(/(\d) (kg|km|cm|min)\b/g, '$1\u00a0$2')}</span>
                  {ima ? <span className={`znacka-razina razina-${razinaZnacke(z.id)}`}>{NAZIV_RAZINE[razinaZnacke(z.id)]}</span> : <span className="znacka-koliko">{koliko(z)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {zaradene.length + zakljucane.length > prikazane.length || sve ? <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} aria-expanded={sve} onClick={() => setSve(!sve)}>{sve ? prevedi('Show fewer') : prevedi('See all {0}', zaradene.length + zakljucane.length)}</button> : null}
        <TrofejRed />
      </section>

      {znacka && (() => {
        const o = osvojene.get(znacka.id);
        const n = znacka.napredak?.(pr.kontekstZnacki);
        return (
          <Sheet naslov={znacka.naziv} onZatvori={() => setZnacka(null)}>
            <div className="red" style={{ gap: 16 }}>
              <button type="button" className="novcic-gumb" style={{ width: 96, height: 96, perspective: 600 }} aria-label={prevedi('Spin the badge')} onClick={() => setOkret(okret + 1)}>
                <span key={okret} className={okret ? 'novcic ponovno' : ''} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', transformStyle: 'preserve-3d' }}>
                  <Medalja z={znacka} velicina={96} zakljucana={!o} napredak={o ? undefined : udio(znacka)} sjaj={!!o && okret > 0} godina={o && new Date(o.datum).getFullYear()} />
                </span>
              </button>
              <div className="stup" style={{ gap: 4 }}>
                <span className={`oznaka razina-${razinaZnacke(znacka.id)}`}>{NAZIV_RAZINE[razinaZnacke(znacka.id)]}</span>
                {!(o && zaBrojTreninga(znacka.id)) && <span>{znacka.opis}</span>}
                <span className="sporedno mali">{o ? prevedi('Earned {0}', formatDatum(new Date(o.datum))) : prevedi('Not earned yet')}</span>
              </div>
            </div>
            {!o && n && (
              <div className="stup" style={{ gap: 8 }}>
                <div className="traka"><span style={{ width: `${Math.min(100, (n.trenutno / n.cilj) * 100)}%` }} /></div>
                {!(sakrij && ZNACKE_S_KILAZOM.includes(znacka.id)) && <span className="sporedno mali">{prevedi('{0} of {1} {2}', br(n.trenutno), br(n.cilj), n.jedinica)}</span>}
              </div>
            )}
          </Sheet>
        );
      })()}
    </main>
  );
}
