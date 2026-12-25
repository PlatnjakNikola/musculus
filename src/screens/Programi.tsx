import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { zapocniProgram } from '../akcije';
import { pitaj } from '../components/Potvrda';
import { Ikona } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { predlozeniDani } from '../lib/raspored';
import { Sheet } from '../components/Sheet';
import { MJESTA } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { mn } from '../lib/format';
import { planIzPrograma, PROGRAMI, type Program, type Razina } from '../lib/programi';

const RAZINE: Razina[] = ['Beginner', 'Intermediate', 'Advanced'];

/** The week in seven dots, Monday first: how many days it asks for, seen before anything is read. */
function TjedanTockice({ dana }: { dana: number }) {
  const dani = predlozeniDani(dana);
  return (
    <span className="tockice"><span aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} className={dani.includes(i) ? 'da' : undefined} />)}</span>{dana} days a week</span>
  );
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
  const ime = (id: string) => p.vjezbe.get(id)?.naziv ?? id;
  // A gym program at home without equipment would leave whole days empty, so only the ones that can be done are listed.
  const moguci = useMemo(() => PROGRAMI.filter((pr) => planIzPrograma(pr, p.profil, p.vlastite).dani.every((d) => d.vjezbe.length > 0)), [p.profil, p.vlastite]);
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
      <p className="sporedno">Starting one makes it your plan, fitted to your equipment and joints.</p>
      <div className="cipovi klizni" role="group" aria-label="Level">
        <button type="button" className="cip" aria-pressed={!razina} onClick={() => setRazina(null)}>All levels</button>
        {RAZINE.map((r) => <button key={r} type="button" className="cip" aria-pressed={razina === r} onClick={() => setRazina(r)}>{r}</button>)}
      </div>
      <div className="cipovi klizni" role="group" aria-label="Days per week">
        <button type="button" className="cip" aria-pressed={!dani} onClick={() => setDani(null)}>Any days</button>
        {[3, 4, 5, 6].map((d) => <button key={d} type="button" className="cip" aria-pressed={dani === d} onClick={() => setDani(d)}>{d} days</button>)}
      </div>
      <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 24 }}>
        {popis.map((pr) => (
          <li key={pr.id}>
            <button type="button" className="kartica uska" style={{ width: '100%', textAlign: 'left', gap: 8 }} onClick={() => setOtvoren(pr)}>
              <span className="red razmak">
                <h2>{pr.naziv}</h2>
                <span className="red" style={{ flex: 'none' }}>{p.plan?.programId === pr.id && <span className="sporedno">Current</span>}<span className="strelica-reda"><Ikona ime="strelica" velicina={18} /></span></span>
              </span>
              <TjedanTockice dana={pr.daniTjedno} />
              <span className="sporedno mali">{pr.razina} · {pr.cilj} · {naziv(pr)}{pr.autor ? ` · ${pr.autor}` : ''}</span>
              <span className="sporedno" style={{ fontSize: 14 }}>{pr.opis}</span>
            </button>
          </li>
        ))}
      </ul>
      {!popis.length && <p className="sporedno">No program with those filters.</p>}
      {skriveno > 0 && <p className="sporedno mali">{mn(skriveno, 'more program')} {skriveno === 1 ? 'needs' : 'need'} equipment you don't have. <Link to="/postavke/plan" className="u-recenici">Add a gym</Link> to see them.</p>}

      {otvoren && (
        <Sheet naslov={otvoren.naziv} onZatvori={() => setOtvoren(null)}>
          <TjedanTockice dana={otvoren.daniTjedno} />
          <span className="sporedno">{otvoren.razina} · {otvoren.cilj}</span>
          <p>{otvoren.opis}</p>
          {otvoren.trebaMaks && <p className="sporedno" style={{ fontSize: 14 }}>Uses percentages of your 1RM. You enter each main lift's 1RM once, in the workout or the plan, and every set gets its weight.</p>}
          {otvoren.dani.length < otvoren.daniTjedno && <p className="sporedno" style={{ fontSize: 14 }}>{mn(otvoren.dani.length, 'workout')} that rotate over {otvoren.daniTjedno} days a week.</p>}
          {otvoren.dani.map((d) => (
            <section key={d.naziv} className="stup" style={{ gap: 4 }}>
              <strong style={{ fontSize: 14 }}>{d.naziv}</strong>
              <ul className="popis" style={{ fontSize: 14 }}>
                {d.vjezbe.map((st, i) => (
                  <li key={i} className="red razmak" style={{ minHeight: 36 }}>
                    <span>{st.uz ? '↳ ' : ''}{ime(st.izbor[0])}</span>
                    <span className="sporedno mali">{st.tjedni ? '4-week wave' : `${st.serije} × ${st.repMin}${st.repMax && st.repMax !== st.repMin ? `–${st.repMax}` : ''}${st.amrap ? '+' : ''}`}{st.posto ? ` @ ${st.posto}%` : ''}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <button type="button" className="gumb glavni" disabled={krece} onClick={() => kreni(otvoren)}>Start this program</button>
        </Sheet>
      )}
    </main>
  );
}
