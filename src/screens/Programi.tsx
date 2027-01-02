import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { postaviPlan } from '../akcije';
import { DANI_DUGO, TjedanTreninga } from '../components/DaniTreninga';
import { Ikona } from '../components/Ikona';
import { ImeVjezbe } from '../components/ImeVjezbe';
import { Natrag } from '../components/Natrag';
import { Sheet } from '../components/Sheet';
import { LikTijela } from '../components/TijeloKarta';
import { useStanje } from '../kontekst';
import { istiPlan, kratkiNaziv, ponudaPlanova, type Ponuda } from '../lib/baza';
import { opisPlana, rijecimaDana } from '../lib/danas';
import { mn } from '../lib/format';
import { pocetakZaTjedan } from '../lib/faze';
import { daniPlana, naglasakPrograma } from '../lib/programi';
import { predlozeniDani } from '../lib/raspored';
import { formatDatum } from '../lib/vrijeme';
import type { Misic, Plan, StariPlan } from '../types';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

/** The week in seven dots, Monday first: how many days it asks for, seen before anything is read. */
function TjedanTockice({ dana }: { dana: number }) {
  const dani = predlozeniDani(dana);
  return (
    <span className="tockice">{prevediRedak('{0}{1} days<2> a week</2>', <span aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} className={dani.includes(i) ? 'da' : undefined} />)}</span>, dana, (x) => <span className="sr">{x}</span>)}</span>
  );
}

/** Front and back of the body, the more a plan works a muscle the stronger it is: no two plans look the same. */
function TijeloPlana({ naglasak }: { naglasak: Partial<Record<Misic, number>> }) {
  const boja = (m: Misic) => {
    const n = naglasak[m] ?? 0;
    return n < 0.2 ? 'var(--tijelo)' : `color-mix(in srgb, var(--misic) ${Math.round(100 * n)}%, var(--tijelo))`;
  };
  return <span className="program-tijelo"><LikTijela pogled="prednji" boja={boja} /><LikTijela pogled="straznji" boja={boja} /></span>;
}

/** "Push, Pull, Legs and core, Upper" */
const naziviDana = (plan: Pick<Plan, 'dani'>) => [...new Set(plan.dani.map((d) => d.naziv))].join(', ');

/** One plan before it is taken: its week, day by day, on the weekdays that suit. One button makes it the plan. */
function PregledPlana({ naziv, opis, plan, pocetniDani, trebaMaks, sada, onUzmi, onZatvori }: {
  naziv: string; opis: string; plan: Plan; pocetniDani: number[];
  /** It works in percentages of the 1RM. */
  trebaMaks?: boolean;
  /** What the plan now is called, to say where it goes; nothing during the first questions. */
  sada?: string;
  onUzmi: (plan: Plan, dani: number[]) => Promise<void>; onZatvori: () => void;
}) {
  const { p, pr } = useStanje();
  const [dani, setDani] = useState(pocetniDani);
  const [krece, setKrece] = useState(false);
  const tjedno = daniPlana(plan), stalni = dani.length === plan.dani.length;
  // Only a program that changes from week to week cares which one this is; an earlier plan goes on from its own.
  const poTjednima = !('doKad' in plan) && (!!plan.faze || plan.dani.some((d) => d.vjezbe.some((v) => v.tjedni)));
  const [tjedan, setTjedan] = useState('1');
  const n = Number(tjedan), valja = !poTjednima || (n >= 1 && n <= 200);
  return (
    <Sheet naslov={naziv} onZatvori={onZatvori}>
      <p className="sporedno" style={{ marginTop: -8 }}>{opis}{plan.dani.length < tjedno && prevedi(' {0} that take turns, {1} a week.', mn(plan.dani.length, 'workout'), mn(tjedno, 'day'))}</p>
      <TjedanTreninga dani={dani} nazivi={plan.dani.map((d) => d.naziv)} tjedno={tjedno} popis={false} onChange={setDani} />
      <div className="plan-dani">
        {plan.dani.map((d, i) => (
          <details key={`${d.naziv}-${i}`}>
            <summary>
              <span className="plan-dan">{stalni ? DANI_DUGO[dani[i]].slice(0, 3) : i + 1}</span>
              <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0 }}><strong>{d.naziv}</strong><span className="sporedno mali">{rijecimaDana(d.vjezbe, p.vjezbe)}</span></span>
              <Ikona ime="dolje2" velicina={18} />
            </summary>
            <ul>
              {d.vjezbe.map((x, j) => { const v = p.vjezbe.get(x.vjezbaId); return v && <li key={j}><span><ImeVjezbe v={v} /></span><span className="sporedno">{x.tjedni ? prevedi('changes by week') : opisPlana(x, v)}</span></li>; })}
            </ul>
          </details>
        ))}
      </div>
      {trebaMaks && <p className="sporedno">{prevedi('Weights come from your 1RM, which you enter once for each main lift.')}</p>}
      {poTjednima && (
        <label className="polje"><span>{prevedi('Already doing it? This week is week')}</span>
          <input autoComplete="off" inputMode="numeric" value={tjedan} aria-invalid={!valja} onChange={(e) => setTjedan(e.target.value.replace(/\D/g, '').slice(0, 3))} />
        </label>
      )}
      <div className="pregled-dno">
        <button type="button" className="gumb glavni" disabled={krece || !valja}
          onClick={() => { setKrece(true); void onUzmi(poTjednima && n > 1 ? { ...plan, pocetak: pocetakZaTjedan(n, new Date(), pr.pauze) } : plan, dani); }}>{prevedi('Use this plan')}</button>
        {sada && <span className="sporedno mali plan-ostaje">{prevedi('{0} stays under Your earlier plans.', sada)}</span>}
      </div>
    </Sheet>
  );
}

/**
 * Change the plan in two taps: pick one, take it. Every plan is already fitted to this person's equipment, time and joints.
 * The one it replaces is kept here with its changes, so nothing is lost by trying another.
 */
export function Programi() {
  const { p } = useStanje();
  const navigate = useNavigate();
  // During the first questions a plan taken here goes back there, to be accepted like any other.
  const prvi = useSearchParams()[0].has('prvi');
  const [dana, setDana] = useState<number | null>(null);
  const [otvoren, setOtvoren] = useState<Ponuda | StariPlan | null>(null);
  const { moguci, skriveno } = useMemo(() => ponudaPlanova(p.profil, p.vlastite), [p.profil, p.vlastite]);
  const naglasci = useMemo(() => new Map(moguci.map((x) => [x.kljuc, naglasakPrograma(x.plan.dani, p.vjezbe)])), [moguci, p.vjezbe]);
  const popis = moguci.filter((x) => (!dana || x.dana === dana) && !(p.plan && istiPlan(x.plan, p.plan)));
  const stari = prvi ? [] : p.profil.stariPlanovi ?? [];
  const sada = prvi || !p.plan ? undefined : kratkiNaziv(p.plan.splitNaziv);

  async function uzmi(plan: Plan, dani: number[]) {
    const prije = p.plan && { plan: p.plan, profil: { daniTreninga: p.profil.daniTreninga, daniTjedno: p.profil.daniTjedno, stariPlanovi: p.profil.stariPlanovi } };
    await postaviPlan(plan, dani, prvi);
    if (prvi) navigate('/plan?prvi=1', { replace: true });
    else navigate('/', { replace: true, state: { planPromijenjen: prije } });
  }
  /** The weekdays someone trains on stay when there are as many. */
  const daniZa = (plan: Plan, svoji?: number[]) => {
    const n = daniPlana(plan), sad = p.profil.daniTreninga;
    return svoji ?? (sad && (sad.length === n || sad.length === 0) ? sad : predlozeniDani(n));
  };

  return (
    <main className="ekran">
      <div className="red zaglavlje"><Natrag /><h1>{prvi ? prevedi('Ready plans') : prevedi('Change plan')}</h1></div>
      {p.plan && !prvi && (
        <section className="kartica">
          <h2>{prevedi('Your plan now')}</h2>
          <Link to="/plan" className="popis-red">
            <span className="stup" style={{ gap: 2 }}><strong>{kratkiNaziv(p.plan.splitNaziv)}</strong><span className="sporedno">{naziviDana(p.plan)}</span></span>
            <span className="red" style={{ flex: 'none', gap: 4 }}><span className="sporedno mali">{prevedi('Edit')}</span><Ikona ime="strelica" velicina={16} /></span>
          </Link>
        </section>
      )}
      {stari.length > 0 && (
        <section className="kartica">
          <h2>{prevedi('Your earlier plans')}</h2>
          <ul className="popis">
            {stari.map((x) => (
              <li key={x.doKad}><button type="button" className="popis-red" onClick={() => setOtvoren(x)}>
                <span className="stup" style={{ gap: 2 }}><strong>{kratkiNaziv(x.splitNaziv)}</strong><span className="sporedno">{prevedi('{0}, until {1}', mn(daniPlana(x), 'day'), formatDatum(new Date(x.doKad)))}</span></span>
                <Ikona ime="strelica" velicina={16} />
              </button></li>
            ))}
          </ul>
        </section>
      )}
      <section className="kartica">
        {!prvi && <h2>{prevedi('Pick another')}</h2>}
        <div className="cipovi klizni" role="group" aria-label={prevedi('Days per week')}>
          <button type="button" className="cip" aria-pressed={!dana} onClick={() => setDana(null)}>{prevedi('Any days')}</button>
          {[...new Set(moguci.map((x) => x.dana))].sort().map((d) => <button key={d} type="button" className="cip" aria-pressed={dana === d} onClick={() => setDana(d)}>{prevedi('{0} days', d)}</button>)}
        </div>
        <ul className="programi">
          {popis.map((x) => (
            <li key={x.kljuc}>
              <button type="button" className="program" onClick={() => setOtvoren(x)}>
                <span className="program-tekst">
                  <h2>{x.naziv}{'\u00A0'}<Ikona ime="strelica" velicina={18} /></h2>
                  <TjedanTockice dana={x.dana} />
                  <span className="sporedno">{x.kome}</span>
                  {x.program?.autor && <span className="sporedno">{prevedi('by {0}', x.program.autor)}</span>}
                </span>
                <TijeloPlana naglasak={naglasci.get(x.kljuc)!} />
              </button>
            </li>
          ))}
        </ul>
        {!popis.length && <p className="sporedno">{prevedi('No plan with that many days.')}</p>}
        {skriveno > 0 && <p className="sporedno mali">{prevediRedak(skriveno === 1 ? '{0} needs equipment you don\'t have. <1>Add a gym</1> to see them.' : '{0} need equipment you don\'t have. <1>Add a gym</1> to see them.', mn(skriveno, 'more plan'), (x) => <Link to="/postavke/plan" className="u-recenici">{x}</Link>)}</p>}
      </section>
      {!prvi && <section className="kartica">
        <h2>{prevedi('Or your own')}</h2>
        <ul className="popis">
          <li><Link to="/uvoz" className="popis-red"><span className="stup" style={{ gap: 2 }}><strong>{prevedi('Import a plan')}</strong><span className="sporedno">{prevedi('Paste it or take it from a file')}</span></span><Ikona ime="strelica" velicina={16} /></Link></li>
          <li><Link to="/postavke/plan" className="popis-red"><span className="stup" style={{ gap: 2 }}><strong>{prevedi('Goal, places and joints')}</strong><span className="sporedno">{prevedi('What plans are made for')}</span></span><Ikona ime="strelica" velicina={16} /></Link></li>
        </ul>
      </section>}

      {otvoren && ('plan' in otvoren
        ? <PregledPlana key={otvoren.kljuc} naziv={otvoren.naziv} opis={otvoren.opis} plan={otvoren.plan} trebaMaks={otvoren.program?.trebaMaks} pocetniDani={daniZa(otvoren.plan)} sada={sada} onUzmi={uzmi} onZatvori={() => setOtvoren(null)} />
        : <PregledPlana key={otvoren.doKad} naziv={kratkiNaziv(otvoren.splitNaziv)} opis={prevedi('As you left it, with your changes.')} plan={otvoren} pocetniDani={daniZa(otvoren, otvoren.daniTreninga)} sada={sada} onUzmi={uzmi} onZatvori={() => setOtvoren(null)} />)}
    </main>
  );
}
