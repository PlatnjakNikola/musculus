import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zapocniProgram } from '../akcije';
import { pitaj } from '../components/Potvrda';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { predlozeniDani } from '../lib/raspored';
import { ImeVjezbe } from '../components/ImeVjezbe';
import { Sheet } from '../components/Sheet';
import { LikTijela } from '../components/TijeloKarta';
import { MJESTA } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { imeIOprema, mn } from '../lib/format';
import { naglasakPrograma, planIzPrograma, PROGRAMI, type Program, type Razina } from '../lib/programi';
import type { Misic } from '../types';

const RAZINE: Razina[] = ['Beginner', 'Intermediate', 'Advanced'];

/** The week in seven dots, Monday first: how many days it asks for, seen before anything is read. */
function TjedanTockice({ dana }: { dana: number }) {
  const dani = predlozeniDani(dana);
  return (
    <span className="tockice"><span aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} className={dani.includes(i) ? 'da' : undefined} />)}</span>{dana} days<span className="sr"> a week</span></span>
  );
}

/** Front and back of the body, the more a program works a muscle the stronger it is: no two programs look the same. */
function TijeloPrograma({ naglasak }: { naglasak: Partial<Record<Misic, number>> }) {
  const boja = (m: Misic) => {
    const n = naglasak[m] ?? 0;
    return n < 0.2 ? 'var(--tijelo)' : `color-mix(in srgb, var(--misic) ${Math.round(100 * n)}%, var(--tijelo))`;
  };
  return <span className="program-tijelo"><LikTijela pogled="prednji" boja={boja} /><LikTijela pogled="straznji" boja={boja} /></span>;
}

/**
 * Well-known programs to start from: filter by level and days, look inside, and start one. It becomes the plan,
 * fitted to the user's equipment and sore joints, and can be edited like any plan afterwards.
 */
export function Programi() {
  const { p } = useStanje();
  const navigate = useNavigate();
  const [razina, setRazina] = useState<Razina | null>(null);
  const [dani, setDani] = useState<number | null>(null);
  const [otvoren, setOtvoren] = useState<Program | null>(null);
  const [krece, setKrece] = useState(false);
  // A gym program at home without equipment would leave whole days empty, so only the ones that can be done are listed.
  const { moguci, naglasak } = useMemo(() => {
    const planovi = PROGRAMI.map((pr) => ({ pr, dani: planIzPrograma(pr, p.profil, p.vlastite).dani })).filter(({ dani }) => dani.every((d) => d.vjezbe.length > 0));
    return { moguci: planovi.map(({ pr }) => pr), naglasak: new Map(planovi.map(({ pr, dani }) => [pr.id, naglasakPrograma(dani, p.vjezbe)])) };
  }, [p.profil, p.vlastite, p.vjezbe]);
  const skriveno = PROGRAMI.length - moguci.length;
  const popis = moguci.filter((pr) => (!razina || pr.razina === razina) && (!dani || pr.daniTjedno === dani));
  const naziv = (pr: Program) => MJESTA.find(([m]) => m === pr.oprema)?.[1] ?? pr.oprema;

  async function kreni(pr: Program) {
    if ((p.plan?.uredjen || (p.plan?.programId && p.plan.programId !== pr.id)) && !(await pitaj({ naslov: `Start ${pr.naziv}?`, tekst: 'It replaces your current plan. Your history and ranks stay.', da: 'Start this program' }))) return;
    setKrece(true);
    await zapocniProgram(pr.id);
    navigate('/plan?novi=1', { replace: true });
  }

  return (
    <main className="ekran">
      <div className="red zaglavlje"><Natrag /><h1>Program library</h1></div>
      <p className="sporedno">Starting one replaces your plan.</p>
      <div className="cipovi klizni" role="group" aria-label="Level">
        <button type="button" className="cip" aria-pressed={!razina} onClick={() => setRazina(null)}>All levels</button>
        {RAZINE.map((r) => <button key={r} type="button" className="cip" aria-pressed={razina === r} onClick={() => setRazina(r)}>{r}</button>)}
      </div>
      <div className="cipovi klizni" role="group" aria-label="Days per week">
        <button type="button" className="cip" aria-pressed={!dani} onClick={() => setDani(null)}>Any days</button>
        {[3, 4, 5, 6].map((d) => <button key={d} type="button" className="cip" aria-pressed={dani === d} onClick={() => setDani(d)}>{d} days</button>)}
      </div>
      <ul className="programi">
        {popis.map((pr) => (
          <li key={pr.id}>
            <button type="button" className="program" onClick={() => setOtvoren(pr)}>
              <span className="program-tekst">
                {p.plan?.programId === pr.id && <span className="program-sada">Your plan now</span>}
                <h2>{pr.naziv}{'\u00A0'}<Ikona ime="strelica" velicina={18} /></h2>
                <TjedanTockice dana={pr.daniTjedno} />
                <span className="sporedno">{pr.razina} · {pr.cilj} · {naziv(pr)}</span>
                {pr.autor && <span className="sporedno">by {pr.autor}</span>}
              </span>
              <TijeloPrograma naglasak={naglasak.get(pr.id)!} />
              <span className="sporedno program-opis">{pr.opis}</span>
            </button>
          </li>
        ))}
      </ul>
      {!popis.length && <p className="sporedno">No program with those filters.</p>}
      {skriveno > 0 && <p className="sporedno mali">{mn(skriveno, 'more program')} {skriveno === 1 ? 'needs' : 'need'} equipment you don't have. <Link to="/postavke/plan" className="u-recenici">Add a gym</Link> to see them.</p>}

      {otvoren && (
        <Sheet naslov={otvoren.naziv} onZatvori={() => setOtvoren(null)}>
          <div className="program">
            <span className="program-tekst">
              <TjedanTockice dana={otvoren.daniTjedno} />
              <span className="sporedno">{otvoren.razina} · {otvoren.cilj} · {naziv(otvoren)}</span>
              {otvoren.autor && <span className="sporedno">by {otvoren.autor}</span>}
            </span>
            <TijeloPrograma naglasak={naglasak.get(otvoren.id)!} />
          </div>
          <p>{otvoren.opis}</p>
          {otvoren.trebaMaks && <p className="sporedno" style={{ fontSize: 14 }}>Uses percentages of your 1RM, which you enter once for each main lift.</p>}
          {otvoren.dani.length < otvoren.daniTjedno && <p className="sporedno" style={{ fontSize: 14 }}>{mn(otvoren.dani.length, 'workout')} that rotate over {otvoren.daniTjedno} days a week.</p>}
          {otvoren.dani.map((d) => (
            <section key={d.naziv} className="stup" style={{ gap: 4 }}>
              <strong style={{ fontSize: 14 }}>{d.naziv}</strong>
              <ul className="popis" style={{ fontSize: 14 }}>
                {d.vjezbe.map((st, i) => {
                  const v = p.vjezbe.get(st.izbor[0]), oprema = v && imeIOprema(v)[1];
                  return (
                    <li key={i} className="red razmak" style={{ minHeight: 44 }}>
                      <span className="stup" style={{ gap: 0 }}>
                        <span>{st.uz ? '↳ ' : ''}{v ? <ImeVjezbe v={v} /> : st.izbor[0]}</span>
                        {oprema && <span className="sporedno mali">{oprema}</span>}
                      </span>
                      <span className="sporedno mali">{st.tjedni ? '4-week wave' : `${st.serije} × ${st.repMin}${st.repMax && st.repMax !== st.repMin ? `–${st.repMax}` : ''}${st.amrap ? '+' : ''}`}{st.posto ? ` @ ${st.posto}%` : ''}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <button type="button" className="gumb glavni" disabled={krece} onClick={() => kreni(otvoren)}>Start this program</button>
        </Sheet>
      )}
    </main>
  );
}
