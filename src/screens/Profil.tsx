import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { Medalja } from '../components/Medalja';
import { MJESTA } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { br, mn } from '../lib/format';
import { godinaTrofeja, TROFEJ_NAZIVI, TROFEJ_VJEZBE, trofej } from '../lib/trofej';
import { formatDatum } from '../lib/vrijeme';
import { NAZIV_RAZINE, razinaZnacke, ZNACKE, type Znacka } from '../lib/znacke';

/** Badges whose numbers are a multiple of bodyweight, so they would give it away. */
const ZNACKE_S_KILAZOM = ['kilaza_na_klupi', 'dvostruko_mrtvo'];

function stazTekst(mjeseci: number): string {
  const m = Math.floor(mjeseci);
  const g = Math.floor(m / 12);
  const ost = m % 12;
  if (m < 1) return 'Tek počinješ';
  if (g === 0) return `${m} mj. treninga`;
  return `${g} god.${ost ? ` i ${ost} mj.` : ''} treninga`;
}

function Zvijezde({ n }: { n: number }) {
  return (
    <span className="red" style={{ gap: 2, color: 'var(--gold-fill)' }} aria-label={`${n} od 3 zvjezdice`}>
      {[0, 1, 2].map((i) => (
        <svg key={i} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8z" fill={i < n ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={i < n ? 0 : 1.5} style={{ color: i < n ? undefined : 'var(--muted)' }} />
        </svg>
      ))}
    </span>
  );
}

export function Profil() {
  const { p, pr } = useStanje();
  const [znacka, setZnacka] = useState<Znacka | null>(null);
  const osvojene = new Map(p.znacke.map((z) => [z.id, z]));
  const godina = godinaTrofeja(pr.staz);
  const tr = trofej(godina, pr.kontekstZnacki.najbolje, pr.kilaza, p.profil.spol);
  const sortirane = [...ZNACKE].sort((a, b) => Number(osvojene.has(b.id)) - Number(osvojene.has(a.id)));
  const opisTrofeja = tr.zvjezdice === 3 ? 'Brutalno u barem 3 od 5 vježbi' : tr.zvjezdice === 2 ? 'Solidno u svih 5 vježbi' : tr.zvjezdice === 1 ? 'Solidno u 3 od 5 vježbi' : 'Još nema zvjezdica';
  const zakljucuje = 12 * godina - pr.staz;
  const sakrij = p.profil.sakrijKilazu;
  /** How far a locked badge is, 0 to 1, for the ring around it. */
  const udio = (z: Znacka) => {
    const n = z.napredak?.(pr.kontekstZnacki);
    return n && n.cilj > 0 ? Math.max(0, n.trenutno) / n.cilj : 0;
  };
  const [okret, setOkret] = useState(0);

  return (
    <main className="ekran">
      <header className="red" style={{ gap: 14 }}>
        <span aria-hidden="true" style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--primary-soft)', color: 'var(--primary)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 22 }}>{p.profil.ime ? p.profil.ime.slice(0, 1).toUpperCase() : <Ikona ime="profil" velicina={26} />}</span>
        <div className="stup" style={{ flex: 1, gap: 2 }}>
          <h1 style={{ fontSize: 24 }}>{p.profil.ime || 'Moj profil'}</h1>
          <span className="sporedno">{stazTekst(pr.staz)}</span>
        </div>
        {pr.ukupno && <span className="red" style={{ gap: 4, fontWeight: 600, color: BOJA_RANGA[pr.ukupno.rang] }}><RankIcon rang={pr.ukupno.rang} size={34} />{pr.ukupno.naziv}</span>}
      </header>

      <dl className="kartica" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', margin: 0, padding: '14px 8px', textAlign: 'center' }}>
        {([[p.treninzi.length, 'trening', 'treninga', 'treninga'], [pr.niz, 'tjedan u nizu', 'tjedna u nizu', 'tjedana u nizu'], [p.znacke.length, 'značka', 'značke', 'znački']] as const).map(([n, a, b, c]) => {
          const [broj, ...rijeci] = mn(n, a, b, c).split(' ');
          return <div key={c}><dd className="broj" style={{ margin: 0, fontSize: 22 }}>{broj}</dd><dt className="sporedno mali">{rijeci.join(' ')}</dt></div>;
        })}
      </dl>

      <section className="kartica">
        <div className="red razmak">
          <span className="oznaka nagrada">Godišnji trofej · {godina}. godina</span>
          <Zvijezde n={tr.zvjezdice} />
        </div>
        <span style={{ fontWeight: 600 }}>{opisTrofeja}</span>
        <table className="trofej">
          <thead><tr><th scope="col"><span className="sr">Vježba</span></th><th scope="col">Sad</th><th scope="col">Solidno</th><th scope="col">Brutalno</th></tr></thead>
          <tbody>
            {TROFEJ_VJEZBE.map((l) => {
              const v = pr.kontekstZnacki.najbolje[l];
              const [s, b] = tr.ciljevi[l];
              const zgib = l === 'pullups';
              // Targets are multiples of bodyweight: in kilos when it is known and not hidden, otherwise as the multiple.
              const jed = (n: number) => {
                if (zgib) return `${Math.round(n)}`;
                if (!pr.kilaza) return `${br(n, 2)}×`;
                return sakrij ? `${br(n / pr.kilaza, 2)}×` : `${br(n, 0)} kg`;
              };
              const sol = tr.solidno.includes(l);
              const bru = tr.brutalno.includes(l);
              return (
                <tr key={l}>
                  <td>{TROFEJ_NAZIVI[l]}</td>
                  <td style={{ fontWeight: 600 }}>{v !== undefined ? (zgib ? Math.round(v) : `${br(v, 0)} kg`) : '–'}</td>
                  <td style={{ color: sol ? 'var(--primary)' : 'var(--text2)', fontWeight: sol ? 600 : 400 }}>{sol && '✓ '}{jed(s)}</td>
                  <td style={{ color: bru ? 'var(--reward)' : 'var(--text2)', fontWeight: bru ? 600 : 400 }}>{bru && '✓ '}{jed(b)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <span className="sporedno mali">{zakljucuje > 0 ? `Trofej se zaključuje za ${Math.ceil(zakljucuje)} mj. ` : ''}Gleda se najbolji procijenjeni 1RM do sad, a zgibovi u ponavljanjima.</span>
      </section>

      <section className="stup">
        <h2 style={{ fontSize: 18 }}>Značke <span className="sporedno" style={{ fontWeight: 500 }}>{p.znacke.length}/{ZNACKE.length}</span></h2>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }}>
          {sortirane.map((z) => {
            const ima = osvojene.has(z.id);
            return (
              <li key={z.id}>
                <button type="button" className={`znacka${ima ? '' : ' zakljucana'}`} onClick={() => { setZnacka(z); setOkret(0); }} aria-label={`${z.naziv}${ima ? ', osvojeno' : ', zaključano'}`}>
                  <Medalja z={z} velicina={54} zakljucana={!ima} napredak={ima ? undefined : udio(z)} />
                  <span>{z.naziv}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <ul className="popis kartica" style={{ padding: '4px 16px' }}>
        <li><Link to="/postavke#plan" className="popis-red"><span>Plan i split</span><span className="sporedno red" style={{ gap: 4 }}>{p.plan?.splitNaziv ?? '–'}<Ikona ime="strelica" velicina={16} /></span></Link></li>
        <li><Link to="/postavke#oprema" className="popis-red"><span>Oprema</span><span className="sporedno red" style={{ gap: 4 }}>{[p.profil.oprema, p.profil.drugoMjesto].filter(Boolean).map((m) => MJESTA.find(([x]) => x === m)?.[1]).join(' i ')}<Ikona ime="strelica" velicina={16} /></span></Link></li>
        <li><Link to="/postavke#vjezbe" className="popis-red"><span>Isključene i vlastite vježbe</span><span className="sporedno red" style={{ gap: 4 }}>{p.profil.iskljuceneVjezbe.length + p.vlastite.length}<Ikona ime="strelica" velicina={16} /></span></Link></li>
        <li><Link to="/postavke" className="popis-red"><span className="red" style={{ gap: 8 }}><Ikona ime="postavke" velicina={20} />Postavke, uvoz i izvoz</span><Ikona ime="strelica" velicina={16} /></Link></li>
      </ul>

      {znacka && (() => {
        const o = osvojene.get(znacka.id);
        const n = znacka.napredak?.(pr.kontekstZnacki);
        return (
          <Sheet naslov={znacka.naziv} onZatvori={() => setZnacka(null)}>
            <div className="red" style={{ gap: 16 }}>
              <button type="button" className="novcic-gumb" style={{ width: 96, height: 96, perspective: 600 }} aria-label="Okreni značku" onClick={() => setOkret(okret + 1)}>
                <span key={okret} className={okret ? 'novcic ponovno' : ''} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', transformStyle: 'preserve-3d' }}>
                  <Medalja z={znacka} velicina={96} zakljucana={!o} napredak={o ? undefined : udio(znacka)} sjaj={!!o && okret > 0} />
                </span>
              </button>
              <div className="stup" style={{ gap: 2 }}>
                <span className={`oznaka razina-${razinaZnacke(znacka.id)}`}>{NAZIV_RAZINE[razinaZnacke(znacka.id)]}</span>
                <span>{znacka.opis}</span>
                <span className="sporedno mali">{o ? `Osvojeno ${formatDatum(new Date(o.datum))}` : 'Još nije osvojeno'}</span>
              </div>
            </div>
            {!o && n && (
              <div className="stup" style={{ gap: 6 }}>
                <div className="traka"><span style={{ width: `${Math.min(100, (n.trenutno / n.cilj) * 100)}%` }} /></div>
                {!(sakrij && ZNACKE_S_KILAZOM.includes(znacka.id)) && <span className="sporedno mali">{br(n.trenutno)} od {br(n.cilj)} {n.jedinica}</span>}
              </div>
            )}
          </Sheet>
        );
      })()}
    </main>
  );
}
