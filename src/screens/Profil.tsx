import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { Medalja } from '../components/Medalja';
import { useStanje } from '../kontekst';
import { br, mn } from '../lib/format';
import { formatDatum } from '../lib/vrijeme';
import { nadjiZnacku, NAZIV_RAZINE, razinaZnacke, ZNACKE, type Znacka } from '../lib/znacke';

/** Badges whose numbers are a multiple of bodyweight, so they would give it away. */
const ZNACKE_S_KILAZOM = ['kilaza_na_klupi', 'dvostruko_mrtvo'];

function stazTekst(mjeseci: number): string {
  const m = Math.floor(mjeseci);
  const g = Math.floor(m / 12);
  const ost = m % 12;
  if (m < 1) return 'Just getting started';
  if (g === 0) return `Training for ${mn(m, 'month')}`;
  return `Training for ${g} y${ost ? ` ${ost} mo` : ''}`;
}

export function Profil() {
  const { p, pr } = useStanje();
  const [znacka, setZnacka] = useState<Znacka | null>(null);
  const osvojene = new Map(p.znacke.map((z) => [z.id, z]));
  const sakrij = p.profil.sakrijKilazu;
  /** How far a locked badge is, 0 to 1, for the ring around it. */
  const udio = (z: Znacka) => {
    const n = z.napredak?.(pr.kontekstZnacki);
    return n && n.cilj > 0 ? Math.max(0, n.trenutno) / n.cilj : 0;
  };
  const [okret, setOkret] = useState(0);
  const [sve, setSve] = useState(false);
  // The last four earned and the three closest; the rest one tap away.
  const zaradene = [...p.znacke].sort((a, b) => b.datum.localeCompare(a.datum)).map((z) => nadjiZnacku(z.id)).filter((z) => !!z);
  const zakljucane = ZNACKE.filter((z) => !osvojene.has(z.id));
  const najblize = zakljucane.map((z) => ({ z, u: udio(z) })).filter((x) => x.u > 0 && x.u < 1).sort((a, b) => b.u - a.u).map((x) => x.z);
  const prikazane = sve ? [...zaradene, ...zakljucane] : [...zaradene.slice(0, 4), ...(najblize.length ? najblize : zakljucane).slice(0, 3)];

  return (
    <main className="ekran">
      <header className="red" style={{ gap: 14 }}>
        <span aria-hidden="true" style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--primary-soft)', color: 'var(--primary)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 22 }}>{p.profil.ime ? p.profil.ime.slice(0, 1).toUpperCase() : <Ikona ime="profil" velicina={26} />}</span>
        <div className="stup" style={{ flex: 1, gap: 2 }}>
          <h1 style={{ fontSize: 24 }}>{p.profil.ime || 'My profile'}</h1>
          <span className="sporedno">{stazTekst(pr.staz)}</span>
        </div>
        {pr.ukupno && <span className="red" style={{ gap: 4, fontWeight: 600, whiteSpace: 'nowrap', color: BOJA_RANGA[pr.ukupno.rang] }}><RankIcon rang={pr.ukupno.rang} size={34} />{pr.ukupno.naziv}</span>}
      </header>

      <dl className="kartica" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', margin: 0, padding: '14px 8px', textAlign: 'center' }}>
        {([[p.treninzi.length, 'workout', 'workouts'], [pr.niz, 'week in a row', 'weeks in a row'], [p.znacke.length, 'badge', 'badges']] as const).map(([n, a, b]) => {
          const [broj, ...rijeci] = mn(n, a, b).split(' ');
          return <div key={b}><dd className="broj" style={{ margin: 0, fontSize: 22 }}>{broj}</dd><dt className="sporedno mali">{rijeci.join(' ')}</dt></div>;
        })}
      </dl>

      <ul className="popis kartica postavke-popis">
        <li>
          <Link to="/plan" className="popis-red postavka">
            <span className="postavka-ikona"><Ikona ime="kalendar" velicina={19} /></span>
            <span className="stup" style={{ gap: 1, flex: 1, minWidth: 0 }}><strong>Your plan</strong><span className="sporedno">{p.plan?.splitNaziv ?? 'None yet'}</span></span>
            <Ikona ime="strelica" velicina={18} />
          </Link>
        </li>
        <li>
          <Link to="/vjezbe" className="popis-red postavka">
            <span className="postavka-ikona"><Ikona ime="sipka" velicina={19} /></span>
            <span className="stup" style={{ gap: 1, flex: 1, minWidth: 0 }}><strong>All exercises</strong><span className="sporedno">See how each one is done</span></span>
            <Ikona ime="strelica" velicina={18} />
          </Link>
        </li>
        <li>
          <Link to="/postavke" className="popis-red postavka">
            <span className="postavka-ikona"><Ikona ime="postavke" velicina={19} /></span>
            <strong style={{ flex: 1 }}>Settings</strong>
            <Ikona ime="strelica" velicina={18} />
          </Link>
        </li>
      </ul>

      <section className="stup">
        <h2 style={{ fontSize: 18 }}>Badges <span className="sporedno" style={{ fontWeight: 500 }}>{zaradene.length} earned</span></h2>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
          {prikazane.map((z) => {
            const ima = osvojene.has(z.id);
            return (
              <li key={z.id}>
                <button type="button" className={`znacka${ima ? '' : ' zakljucana'}`} onClick={() => { setZnacka(z); setOkret(0); }} aria-label={`${z.naziv}${ima ? ', earned' : ', locked'}`}>
                  <Medalja z={z} velicina={54} zakljucana={!ima} napredak={ima ? undefined : udio(z)} />
                  <span>{z.naziv}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {zaradene.length + zakljucane.length > prikazane.length || sve ? <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} aria-expanded={sve} onClick={() => setSve(!sve)}>{sve ? 'Show fewer' : `See all ${zaradene.length + zakljucane.length}`}</button> : null}
      </section>

      {znacka && (() => {
        const o = osvojene.get(znacka.id);
        const n = znacka.napredak?.(pr.kontekstZnacki);
        return (
          <Sheet naslov={znacka.naziv} onZatvori={() => setZnacka(null)}>
            <div className="red" style={{ gap: 16 }}>
              <button type="button" className="novcic-gumb" style={{ width: 96, height: 96, perspective: 600 }} aria-label="Spin the badge" onClick={() => setOkret(okret + 1)}>
                <span key={okret} className={okret ? 'novcic ponovno' : ''} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', transformStyle: 'preserve-3d' }}>
                  <Medalja z={znacka} velicina={96} zakljucana={!o} napredak={o ? undefined : udio(znacka)} sjaj={!!o && okret > 0} />
                </span>
              </button>
              <div className="stup" style={{ gap: 2 }}>
                <span className={`oznaka razina-${razinaZnacke(znacka.id)}`}>{NAZIV_RAZINE[razinaZnacke(znacka.id)]}</span>
                <span>{znacka.opis}</span>
                <span className="sporedno mali">{o ? `Earned ${formatDatum(new Date(o.datum))}` : 'Not earned yet'}</span>
              </div>
            </div>
            {!o && n && (
              <div className="stup" style={{ gap: 6 }}>
                <div className="traka"><span style={{ width: `${Math.min(100, (n.trenutno / n.cilj) * 100)}%` }} /></div>
                {!(sakrij && ZNACKE_S_KILAZOM.includes(znacka.id)) && <span className="sporedno mali">{br(n.trenutno)} of {br(n.cilj)} {n.jedinica}</span>}
              </div>
            )}
          </Sheet>
        );
      })()}
    </main>
  );
}
