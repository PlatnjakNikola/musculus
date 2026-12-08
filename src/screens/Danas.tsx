import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zapocniTrening } from '../akcije';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon } from '../components/RankIcon';
import { useStanje } from '../kontekst';
import { KATEGORIJE_NAZIVI, MJESTA } from '../data/vjezbe';
import { planZaMjesto } from '../lib/plan';
import type { Oprema } from '../types';
import { mn } from '../lib/format';
import { DANI_KRATKO, formatDatum } from '../lib/vrijeme';

export function Danas() {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const [dan, setDan] = useState(pr.sljedeciDan);
  const [biraDan, setBiraDan] = useState(false);
  const [krece, setKrece] = useState(false);
  const prof = p.profil;
  const [mjesto, setMjesto] = useState<Oprema>(prof.oprema);
  const drugdje = !!prof.drugoMjesto && mjesto === prof.drugoMjesto;
  // The same day with the second place's equipment, so the list below shows what will really be done.
  const planDrugdje = useMemo(() => (drugdje && p.plan ? planZaMjesto(prof, p.vlastite, p.plan.splitId, mjesto) : null), [drugdje, p.plan, prof, p.vlastite, mjesto]);
  const planDan = (planDrugdje ?? p.plan)?.dani[dan];
  const danasIdx = (new Date().getDay() + 6) % 7;
  const nazivMjesta = (m: Oprema) => MJESTA.find(([x]) => x === m)?.[1] ?? m;
  const trupDan = p.plan?.trup;
  const trupDanas = p.treninzi.some((t) => t.vrsta === 'trup' && new Date(t.datum).toDateString() === new Date().toDateString());

  async function kreni(idx: number | 'trup' | null) {
    setKrece(true);
    await zapocniTrening(idx, idx !== 'trup' && drugdje ? mjesto : undefined);
    navigate('/trening');
  }

  const glavne = planDan?.vjezbe.filter((v) => p.vjezbe.get(v.vjezbaId)?.kategorija !== 'trup') ?? [];
  const trup = planDan?.vjezbe.filter((v) => p.vjezbe.get(v.vjezbaId)?.kategorija === 'trup') ?? [];
  const ime = (id: string) => p.vjezbe.get(id)?.naziv ?? id;
  const procjena = glavne.length * 8 + trup.length * 3 + 14;

  // Everything lives only on this phone, so after a few workouts remind about a backup once a month.
  const danaOdKopije = p.profil.zadnjaKopija ? Math.floor((Date.now() - new Date(p.profil.zadnjaKopija).getTime()) / 864e5) : null;
  const podsjetnikKopije = p.treninzi.length >= 5 && (danaOdKopije === null || danaOdKopije > 30);

  return (
    <main className="ekran">
      <header className="red razmak" style={{ alignItems: 'flex-end' }}>
        <div className="stup" style={{ gap: 2 }}>
          <span className="sporedno">{formatDatum(new Date(), true)}</span>
          <h1>{p.profil.ime ? `Bok, ${p.profil.ime}` : 'Bok'}</h1>
        </div>
        <Link to="/napredak" className="red" aria-label={pr.ukupno ? `Rang snage: ${pr.ukupno.naziv}` : 'Rang snage'}
          style={{ minHeight: 44, padding: '6px 14px 6px 8px', borderRadius: 999, background: 'var(--surface)', border: '1px solid var(--border)', color: pr.ukupno ? BOJA_RANGA[pr.ukupno.rang] : 'var(--text2)', gap: 6 }}>
          {pr.ukupno ? <RankIcon rang={pr.ukupno.rang} size={28} /> : <Ikona ime="liga" />}
          <span style={{ fontWeight: 600, fontSize: 14 }}>{pr.ukupno?.naziv ?? 'Bez ranga'}</span>
        </Link>
      </header>

      {p.aktivni ? (
        <section className="kartica">
          <span className="oznaka plava">Trening u tijeku</span>
          <h2>{p.aktivni.danNaziv}</h2>
          <Link to="/trening" className="gumb glavni"><Ikona ime="igraj" velicina={18} />Nastavi</Link>
        </section>
      ) : planDan ? (
        <section className="kartica" style={{ gap: 14 }}>
          <div className="stup" style={{ gap: 4 }}>
            <div className="red razmak">
              <span className="oznaka plava">Današnji trening</span>
              <button type="button" className="tekst-gumb mali" onClick={() => setBiraDan(!biraDan)} aria-expanded={biraDan}>Drugi dan</button>
            </div>
            <h2 style={{ fontSize: 26 }}>{planDan.naziv}</h2>
            <span className="sporedno" style={{ fontSize: 14 }}>oko {procjena} min · {mn(glavne.length, 'vježba', 'vježbe', 'vježbi')}{trup.length ? ' · trup na kraju' : ''}</span>
          </div>
          {prof.drugoMjesto && (
            <div className="cipovi" role="group" aria-label="Gdje si danas">
              {[prof.oprema, prof.drugoMjesto].map((m) => (
                <button key={m} type="button" className="cip" aria-pressed={mjesto === m} onClick={() => setMjesto(m)}>{nazivMjesta(m)}</button>
              ))}
            </div>
          )}
          {biraDan && (
            <div className="cipovi">
              {p.plan!.dani.map((d, i) => (
                <button key={d.naziv} type="button" className="cip" aria-pressed={i === dan} onClick={() => { setDan(i); setBiraDan(false); }}>{d.naziv}</button>
              ))}
              <button type="button" className="cip" disabled={krece} onClick={() => kreni(null)}>Slobodni trening</button>
            </div>
          )}
          <ol className="popis" style={{ fontSize: 14 }}>
            {[
              ['Zagrijavanje', '5 min', true],
              ['Razgibavanje zglobova', '4 min', true],
              [`Glavni dio · ${glavne.slice(0, 3).map((v) => ime(v.vjezbaId)).join(', ')}${glavne.length > 3 ? '…' : ''}`, `${glavne.length * 8} min`, false],
              ...(trup.length ? [[`Trup · ${trup.map((v) => ime(v.vjezbaId)).join(', ')}`, `${trup.length * 3} min`, false]] : []),
              ['Istezanje', '5 min', false]
            ].map(([n, t, prvi]) => (
              <li key={String(n)} className="red razmak" style={{ minHeight: 34, borderTop: 0 }}>
                <span className="red" style={{ gap: 10, minWidth: 0 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', flex: 'none', background: prvi ? 'var(--primary)' : 'transparent', border: prvi ? 0 : '1.5px solid var(--muted)' }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n}</span>
                </span>
                <span className="sporedno" style={{ whiteSpace: 'nowrap', flex: 'none' }}>{t}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="gumb glavni" disabled={krece} onClick={() => kreni(dan)}><Ikona ime="igraj" velicina={18} />Kreni</button>
        </section>
      ) : null}

      {!p.aktivni && trupDan && trupDan.vjezbe.length > 0 && (
        <section className="kartica uska" style={{ gap: 10 }}>
          <div className="red razmak">
            <span className="stup" style={{ gap: 2, minWidth: 0 }}>
              <strong>{trupDan.naziv}</strong>
              <span className="sporedno mali">oko 12 min · {trupDan.vjezbe.map((v) => ime(v.vjezbaId)).join(', ')}</span>
            </span>
            {trupDanas
              ? <span className="oznaka" style={{ flex: 'none' }}>Gotovo danas</span>
              : <button type="button" className="gumb mali" style={{ flex: 'none' }} disabled={krece} onClick={() => kreni('trup')} aria-label={`Kreni: ${trupDan.naziv}`}>Kreni</button>}
          </div>
        </section>
      )}

      <section className="kartica">
        <div className="red razmak">
          <h3>Ovaj tjedan</h3>
          <span className="sporedno">{pr.ovajTjedan} od {p.profil.daniTjedno} · niz <strong style={{ color: 'var(--reward)' }}>{mn(pr.niz, 'tjedan', 'tjedna', 'tjedana')}</strong></span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', textAlign: 'center', fontSize: 11, color: 'var(--text2)' }}>
          {DANI_KRATKO.map((d, i) => {
            const gotov = pr.daniOvajTjedan.includes(i);
            return (
              <div key={d} className="stup" style={{ alignItems: 'center', gap: 6, color: i === danasIdx ? 'var(--text)' : undefined, fontWeight: i === danasIdx ? 600 : 400 }}>
                <span className={`dan-kruzic${gotov ? ' gotov' : i === danasIdx ? ' danas' : ''}`}>{gotov && <Ikona ime="kvacica" velicina={16} debljina={2.4} />}</span>
                {d}
              </div>
            );
          })}
        </div>
      </section>

      <div className="mreza2">
        <Link to="/napredak" className="kartica uska" style={{ gap: 8 }}>
          <span className="sporedno mali">Rang snage</span>
          {pr.ukupno ? (
            <>
              <span className="red broj" style={{ fontSize: 20, color: BOJA_RANGA[pr.ukupno.rang], gap: 6 }}><RankIcon rang={pr.ukupno.rang} size={26} />{pr.ukupno.naziv}</span>
              <div className="traka"><span style={{ width: `${pr.ukupno.napredak * 100}%`, background: ISPUNA_RANGA[pr.ukupno.rang] }} /></div>
              <span className="sporedno mali">{pr.najslabija ? `Najslabije: ${KATEGORIJE_NAZIVI[pr.najslabija.kategorija].toLowerCase()}` : 'Treniraj više kategorija'}</span>
            </>
          ) : (
            <span className="sporedno">{pr.kilaza ? 'Pojavi se kad imaš rezultat u barem tri skupine.' : 'Upiši kilažu u Napretku.'}</span>
          )}
        </Link>
        <Link to="/liga" className="kartica uska" style={{ gap: 8 }}>
          <span className="sporedno mali">Bodovi ovaj tjedan</span>
          <span className="broj" style={{ fontSize: 20, color: 'var(--reward)' }}>{pr.xpOvajTjedan} XP</span>
          <div className="traka"><span style={{ width: `${Math.min(100, (pr.xpOvajTjedan / (p.profil.daniTjedno * 140 + 150)) * 100)}%`, background: 'var(--reward)' }} /></div>
          <span className="sporedno mali">Liga stiže s računima</span>
        </Link>
      </div>

      {podsjetnikKopije && (
        <Link to="/postavke#podaci" className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <span className="stup" style={{ gap: 2, flex: 1 }}>
            <strong>Napravi sigurnosnu kopiju</strong>
            <span className="sporedno mali">{danaOdKopije === null ? 'Treninzi su spremljeni samo na ovom mobitelu.' : `Zadnja je prije ${mn(danaOdKopije, 'dan', 'dana', 'dana')}.`}</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
      )}
    </main>
  );
}
