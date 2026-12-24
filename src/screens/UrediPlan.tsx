import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { azurirajProfil, postaviMaks, spremiPlan } from '../akcije';
import { mjestoUPlanu, pocetakZaTjedan, PREDLOSCI_FAZA } from '../lib/faze';
import { pitaj } from '../components/Potvrda';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { Ikona } from '../components/Ikona';
import { Natrag, natrag } from '../components/Natrag';
import { TjedanTreninga } from '../components/DaniTreninga';
import { daniPlana } from '../lib/programi';
import { predlozeniDani } from '../lib/raspored';
import { Sheet } from '../components/Sheet';
import { useStanje } from '../kontekst';
import { mn, parseBroj, pocetneSerije } from '../lib/format';
import { broj, jedinicaZa, procitajTezinu } from '../lib/jedinice';
import { odrezi } from '../lib/tekst';
import { misicVjezbe } from '../data/vjezbe';
import { useNatrag } from '../lib/android';
import { pomakniEkran } from '../lib/naVrh';
import { bezVeze, napraviPlan, rasponPonavljanja, SPLITOVI, UVEZENO } from '../lib/plan';
import { napomenaZaVjezbu } from '../lib/savjeti';
import type { Jedinica, Faza, Plan, PlanDan, PlanVjezba, Vjezba } from '../types';

/** A plan day by position; 'trup' is the home core session. */
type KljucDana = number | 'trup';

/**
 * The proposed plan, day by day, to accept as it is or change: swap, add or remove an exercise, set its sets and reps,
 * and drag it up or down. Opened right after the first questions (?prvi=1) and later from Today, Profile and Settings.
 */
export function UrediPlan() {
  const { p } = useStanje();
  const navigate = useNavigate();
  const [parametri] = useSearchParams();
  const prvi = parametri.has('prvi');
  // Straight from the program library: which week of the program this is has to be filled in.
  const novi = parametri.has('novi');
  // Or just brought in from elsewhere: then too its days are proposed.
  const lokacija = useLocation();
  const nov = prvi || novi || (lokacija.state as { uvezen?: boolean } | null)?.uvezen === true;
  const prof = p.profil;
  const [plan, setPlan] = useState<Plan | undefined>(p.plan);
  // A new plan proposes its training days: as many as it asks for, spread through the week. Later they are the person's own.
  const zaPlan = (pl: Plan | undefined) => {
    if (!nov) return prof.daniTreninga ?? [];
    const n = pl ? daniPlana(pl) : prof.daniTjedno;
    return prof.daniTreninga && (prof.daniTreninga.length === n || prof.daniTreninga.length === 0) ? prof.daniTreninga : predlozeniDani(n);
  };
  const [daniTreninga, setDaniTreninga] = useState<number[]>(() => zaPlan(p.plan));
  // What is typed in "This week is week": empty from the library until filled in, otherwise the week the plan is on.
  const [tjedanTekst, setTjedanTekst] = useState<string | null>(novi ? '' : null);
  const tjedanValja = tjedanTekst === null || (Number(tjedanTekst) >= 1 && Number(tjedanTekst) <= 200);
  const [zamjene, setZamjene] = useState<Record<string, string>>(prof.zamjene ?? {});
  const [promijenjen, setPromijenjen] = useState(false);
  /** The days were changed by hand here (the screen also proposes days on its own, and those aren't anyone's edits). */
  const [daniDirani, setDaniDirani] = useState(false);
  // Never asked yet reads as no fixed days, which is nothing to save until it's picked or proposed here.
  const daniPromijenjeni = JSON.stringify(daniTreninga) !== JSON.stringify(prof.daniTreninga ?? (nov || daniDirani ? null : []));
  const mijenjajDane = (d: number[]) => { setDaniTreninga(d); setDaniDirani(true); };
  const [otvoren, setOtvoren] = useState<{ dan: KljucDana; i: number } | null>(null);
  const [bira, setBira] = useState<{ dan: KljucDana; i?: number } | null>(null);
  const [vuce, setVuce] = useState<{ dan: KljucDana; i: number } | null>(null);
  const vuceRef = useRef<{ dan: KljucDana; i: number } | null>(null);

  // The stored plan can arrive after the editor opens (straight after starting a program, the database
  // has not told us yet). Without unsaved edits, the editor follows the stored plan.
  useEffect(() => {
    if (promijenjen) return;
    setPlan(p.plan);
    setZamjene(p.profil.zamjene ?? {});
    // Days picked here and not yet saved stay picked: entering a 1RM is saved at once and comes back through here.
    if (!daniDirani) setDaniTreninga(zaPlan(p.plan));
  }, [p.plan]);

  // Leaving with changes that were not saved asks first, from the arrow and from Android's back alike.
  const nespremljeno = !prvi && (promijenjen || daniDirani);
  const odlazi = async () => { if (await pitaj({ naslov: 'Leave without saving?', tekst: 'Your changes to the plan are lost.', da: 'Leave', ne: 'Keep editing', opasno: true })) natrag(navigate); };
  useNatrag(nespremljeno && !otvoren && !bira, () => void odlazi());

  if (!plan) return null;
  const ime = (id: string) => p.vjezbe.get(id)?.naziv ?? id;
  const misicIsti = (a: string, b: string) => {
    const [x, y] = [p.vjezbe.get(a), p.vjezbe.get(b)];
    return !!x && !!y && misicVjezbe(x) === misicVjezbe(y);
  };
  const danIz = (k: KljucDana): PlanDan | undefined => (k === 'trup' ? plan.trup : plan.dani[k]);
  const mjestoDana = (k: KljucDana) => (k === 'trup' ? prof.drugoMjesto ?? prof.oprema : prof.oprema);

  function promijeni(k: KljucDana, f: (vjezbe: PlanVjezba[]) => PlanVjezba[]) {
    setPlan((pl) => {
      if (!pl) return pl;
      const dan = k === 'trup' ? pl.trup! : pl.dani[k];
      const novi = { ...dan, vjezbe: f(dan.vjezbe) };
      return k === 'trup' ? { ...pl, trup: novi } : { ...pl, dani: pl.dani.map((d, i) => (i === k ? novi : d)) };
    });
    setPromijenjen(true);
  }

  /** Reps a new exercise starts with: its own range for isolation work, otherwise by goal and place in the day. */
  const raspon = (v: Vjezba, k: KljucDana, i: number) =>
    rasponPonavljanja(prof.cilj, v.kategorija === 'trup' || k === 'trup' ? 'trup' : i === 0 ? 'glavna' : 'pomocna', v, prof.ciljevi);

  function zamijeni(k: KljucDana, i: number, nova: Vjezba) {
    const stara = danIz(k)!.vjezbe[i].vjezbaId;
    // Stored under the original exercise, so the swap also holds when the plan is built again.
    const izvorna = Object.keys(zamjene).find((x) => zamjene[x] === stara) ?? stara;
    const z = { ...zamjene };
    if (nova.id === izvorna) delete z[izvorna];
    else z[izvorna] = nova.id;
    setZamjene(z);
    const [repMin, repMax] = raspon(nova, k, i);
    promijeni(k, (vs) => vs.map((x, j) => (j === i ? { ...x, vjezbaId: nova.id, repMin, repMax } : x)));
  }

  function pomakni(k: KljucDana, od: number, na: number) {
    promijeni(k, (vs) => {
      if (na < 0 || na >= vs.length) return vs;
      // A moved exercise leaves its superset, and nothing links to it by accident in the new spot.
      const novi = bezVeze(vs, od);
      const [x] = novi.splice(od, 1);
      novi.splice(na, 0, { ...x, uz: false });
      if (novi[na + 1]?.uz) novi[na + 1] = { ...novi[na + 1], uz: false };
      return novi;
    });
  }

  async function promijeniSplit(id: string) {
    if (promijenjen && !(await pitaj({ naslov: 'Rebuild the plan?', tekst: 'A new schedule rebuilds every day from scratch. Your changes on this screen are lost, but exercise swaps stay.', da: 'Rebuild', opasno: true }))) return;
    const split = SPLITOVI.find((s) => s.id === id)!;
    // The days are new; the phases and the week the plan is on are the person's own, so they stay.
    setPlan((stari) => ({ ...napraviPlan({ ...prof, daniTjedno: split.dani.length, zamjene }, p.vlastite, id), ...(stari?.pocetak ? { pocetak: stari.pocetak } : {}), ...(stari?.faze ? { faze: stari.faze } : {}) }));
    if (daniTreninga.length && daniTreninga.length !== split.dani.length) setDaniTreninga(predlozeniDani(split.dani.length));
    setPromijenjen(true);
  }

  // Saving (or nothing to save) leaves the editor for Today, where the plan shows.
  async function spremi() {
    if (promijenjen) await spremiPlan(plan!, zamjene, daniPromijenjeni ? daniTreninga : undefined);
    else if (daniPromijenjeni) await azurirajProfil({ daniTreninga });
    setPromijenjen(false);
    setDaniDirani(false);
    if (prvi) navigate('/', { replace: true, state: { dobrodoslica: true } });
    else navigate('/', { replace: true, state: { planSpremljen: true } });
  }

  // Drag by the handle: the row under the finger takes the dragged exercise's place as it moves. Listening on the
  // window keeps the drag alive while the rows re-render under it.
  const ruckaDolje = (k: KljucDana, i: number) => (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    vuceRef.current = { dan: k, i };
    setVuce(vuceRef.current);
    const pomak = (ev: globalThis.PointerEvent) => {
      // Near the bottom bar or the top, the page scrolls along so every row can be reached.
      if (ev.clientY > window.innerHeight - 150) pomakniEkran(14);
      else if (ev.clientY < 70) pomakniEkran(-14);
      const v = vuceRef.current;
      const red = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-red]');
      if (!v || !red || red.dataset.dan !== String(v.dan)) return;
      const j = Number(red.dataset.red);
      if (j === v.i) return;
      pomakni(v.dan, v.i, j);
      vuceRef.current = { dan: v.dan, i: j };
      setVuce(vuceRef.current);
    };
    const kraj = () => {
      window.removeEventListener('pointermove', pomak);
      window.removeEventListener('pointerup', kraj);
      window.removeEventListener('pointercancel', kraj);
      vuceRef.current = null;
      setVuce(null);
    };
    window.addEventListener('pointermove', pomak);
    window.addEventListener('pointerup', kraj);
    window.addEventListener('pointercancel', kraj);
  };
  const ruckaTipka = (k: KljucDana, i: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    pomakni(k, i, e.key === 'ArrowUp' ? i - 1 : i + 1);
  };

  // Only looking at the plan needs no button.
  const imaZaSpremiti = prvi || novi || promijenjen || daniPromijenjeni || !tjedanValja;
  const imaVjezbi = plan.dani.some((d) => d.vjezbe.length > 0);

  const dani: [KljucDana, PlanDan][] = [...plan.dani.map((d, i): [KljucDana, PlanDan] => [i, d]), ...(plan.trup ? [['trup', plan.trup] as [KljucDana, PlanDan]] : [])];
  const otvorenaVjezba = otvoren ? danIz(otvoren.dan)?.vjezbe[otvoren.i] : undefined;

  const tjedan = (
    <section className="kartica" style={{ gap: 10 }}>
      <div className="red razmak">
        <h2 style={{ fontSize: 18 }}>Your week</h2>
        <span className="sporedno mali">{daniTreninga.length ? `${mn(daniTreninga.length, 'day')} a week` : 'any day'}</span>
      </div>
      <TjedanTreninga dani={daniTreninga} nazivi={plan.dani.map((d) => d.naziv)} tjedno={daniPlana(plan)} onChange={mijenjajDane} />
      {daniTreninga.length > 0 && <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} onClick={() => mijenjajDane([])}>Any day (no fixed days)</button>}
    </section>
  );
  const faze = (
    <Faze faze={plan.faze ?? []} plan={plan} onPromijeni={(faze) => { setPlan({ ...plan, faze }); setPromijenjen(true); }}
      tjedanTekst={tjedanTekst} onTjedanTekst={setTjedanTekst} obavezan={novi}
      onTjedan={(pocetak) => { setPlan({ ...plan, pocetak }); setPromijenjen(true); }} />
  );

  return (
    <main className="ekran bez-nav">
      <div className="red">
        {!prvi && <Natrag onKlik={nespremljeno ? odlazi : undefined} />}
        <h1 style={{ fontSize: 26 }}>Your plan</h1>
      </div>
      <p className="sporedno">
        {!prvi && <><strong style={{ color: 'var(--text)' }}>{plan.splitNaziv}.</strong> </>}{prvi ? (plan.splitId === UVEZENO ? 'Here\'s your own plan, brought in. Accept it as it is or adjust it. ' : 'Here\'s what I suggest for you. Accept it as it is or adjust it. ') : ''}
        Tap an exercise to change it, drag the handle to move it.
      </p>

      {/* What you do comes first; what it's made of, and the calendar around it, after. A program just started asks for its week before anything else. */}
      {novi && faze}
      {prvi && tjedan}
      {dani.map(([k, d]) => (
        <section key={String(k)} className="kartica" style={{ gap: 6 }}>
          <div className="red razmak">
            <h2 style={{ fontSize: 18 }}>{d.naziv}</h2>
            <span className="sporedno mali">{k === 'trup' ? 'at home, short' : `Day ${Number(k) + 1}`}</span>
          </div>
          <ul className="popis">
            {d.vjezbe.map((x, i) => {
              const v = p.vjezbe.get(x.vjezbaId);
              const pazi = v ? napomenaZaVjezbu(v, prof.problemi) : null;
              const vucem = vuce?.dan === k && vuce.i === i;
              return (
                <li key={x.vjezbaId} data-red={i} data-dan={String(k)} className="red" style={{ gap: 4, background: vucem ? 'var(--primary-soft)' : undefined, borderRadius: vucem ? 10 : undefined }}>
                  <button type="button" className="ikona-gumb tihi" aria-label={`Move ${ime(x.vjezbaId)}, with the up and down arrow keys`}
                    style={{ touchAction: 'none', cursor: 'grab', color: 'var(--text2)', flex: 'none' }}
                    onPointerDown={ruckaDolje(k, i)} onKeyDown={ruckaTipka(k, i)}>
                    <Ikona ime="rucka" velicina={20} debljina={3} />
                  </button>
                  <button type="button" className="popis-red" style={{ flex: 1, minWidth: 0 }} onClick={() => setOtvoren({ dan: k, i })}>
                    <span className="stup" style={{ gap: 0, minWidth: 0 }}>
                      {x.uz && <span className="mali" style={{ color: 'var(--primary)', fontWeight: 600 }}>↳ superset with previous</span>}
                      <span>{ime(x.vjezbaId)}</span>
                      {x.dropset && v?.tip === 'kg' && <span className="sporedno mali">+ drop set at the end</span>}
                      {pazi && <span className="sporedno mali" style={{ color: 'var(--reward)' }}>{pazi.naslov}</span>}
                    </span>
                    <span className="sporedno mali" style={{ flex: 'none' }}>{x.tjedni ? `${x.tjedni.length}-week wave` : `${x.serije} × ${v?.tip === 'vrijeme' ? 'hold' : x.repMin === x.repMax ? x.repMin : `${x.repMin}–${x.repMax}`}${x.amrap ? '+' : ''}${x.posto ? ` @ ${x.posto}%` : ''}`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {k !== 'trup' && d.vjezbe.length === 0 && <span className="sporedno mali">No exercises: this day is left out when you save.</span>}
          <button type="button" className="tekst-gumb red" style={{ gap: 4, alignSelf: 'flex-start' }} onClick={() => setBira({ dan: k })}><Ikona ime="plus" velicina={16} />Add exercise</button>
        </section>
      ))}

      {!prvi && tjedan}
      {!novi && faze}
      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>{prvi ? 'Want something else?' : 'Change the whole plan'}</h2>
        <label className="polje"><span>Weekly schedule</span>
          <select value={plan.splitId} onChange={(e) => promijeniSplit(e.target.value)}>
            {!SPLITOVI.some((s) => s.id === plan.splitId) && <option value={plan.splitId}>{plan.splitNaziv}{plan.programId ? ' (program)' : plan.splitId === UVEZENO ? ' (imported)' : ''}</option>}
            {SPLITOVI.map((s) => <option key={s.id} value={s.id}>{s.naziv}</option>)}
          </select>
        </label>
        <div className="red" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Link to="/programi" className="gumb mekan" style={{ flex: '1 1 160px' }}>Program library</Link>
          <Link to={prvi ? '/uvoz?prvi=1' : '/uvoz'} className="gumb mekan" style={{ flex: '1 1 160px' }}>Import your own</Link>
        </div>
        {!prvi && (
          <Link to="/postavke/plan" className="popis-red">
            <span className="stup" style={{ gap: 0 }}><strong>Goal, places and joints</strong><span className="sporedno mali">What the plan is built from</span></span>
            <Ikona ime="strelica" velicina={18} />
          </Link>
        )}
      </section>

      {imaZaSpremiti && <div className="dno">
        {!tjedanValja && (
          <button type="button" role="alert" className="tekst-gumb mali" style={{ color: 'var(--danger)', alignSelf: 'center' }}
            onClick={() => { const polje = document.getElementById('tjedan-plana'); polje?.closest('details')?.setAttribute('open', ''); polje?.scrollIntoView({ block: 'center' }); polje?.focus(); }}>
            Fill in which week of the plan this is (1 if you start now)
          </button>
        )}
        {!imaVjezbi && <p role="alert" className="mali" style={{ color: 'var(--danger)', textAlign: 'center' }}>Add an exercise to at least one day.</p>}
        <button type="button" className="gumb glavni" disabled={!tjedanValja || !imaVjezbi} onClick={spremi}>
          {/* Either way the plan starts on Today next, so the button says so. */}
          {promijenjen || daniPromijenjeni || novi ? 'Save and start' : 'Accept plan'}
        </button>
      </div>}

      {otvoren && otvorenaVjezba && (
        <PostavkeVjezbe
          key={`${otvoren.dan}-${otvoren.i}-${otvorenaVjezba.vjezbaId}`}
          naziv={ime(otvorenaVjezba.vjezbaId)}
          pv={otvorenaVjezba}
          naVrijeme={p.vjezbe.get(otvorenaVjezba.vjezbaId)?.tip === 'vrijeme'}
          onPromijeni={(promjene) => promijeni(otvoren.dan, (vs) => vs.map((x, j) => (j === otvoren.i ? { ...x, ...promjene } : x)))}
          onZamijeni={() => { setBira({ dan: otvoren.dan, i: otvoren.i }); setOtvoren(null); }}
          prethodna={otvoren.i > 0 ? ime(danIz(otvoren.dan)!.vjezbe[otvoren.i - 1].vjezbaId) : undefined}
          istiMisic={otvoren.i > 0 && misicIsti(danIz(otvoren.dan)!.vjezbe[otvoren.i - 1].vjezbaId, otvorenaVjezba.vjezbaId)}
          naKilazu={p.vjezbe.get(otvorenaVjezba.vjezbaId)?.tip === 'kg'}
          jedanRM={p.profil.maksimumi?.[otvorenaVjezba.vjezbaId]} jed={jedinicaZa(p.vjezbe.get(otvorenaVjezba.vjezbaId))}
          onJedanRM={(kg) => postaviMaks(otvorenaVjezba.vjezbaId, kg)}
          onMakni={() => { promijeni(otvoren.dan, (vs) => bezVeze(vs, otvoren.i).filter((_, j) => j !== otvoren.i)); setOtvoren(null); }}
          onZatvori={() => setOtvoren(null)}
        />
      )}

      {bira && (
        <BiracVjezbe
          naslov={bira.i === undefined ? `Add to: ${danIz(bira.dan)?.naziv}` : `Instead of: ${ime(danIz(bira.dan)!.vjezbe[bira.i].vjezbaId)}`}
          trenutna={bira.i === undefined ? undefined : p.vjezbe.get(danIz(bira.dan)!.vjezbe[bira.i].vjezbaId)}
          oprema={mjestoDana(bira.dan)}
          iskoristene={danIz(bira.dan)!.vjezbe.map((x) => x.vjezbaId)}
          onZatvori={() => setBira(null)}
          onOdaberi={(v) => {
            if (bira.i !== undefined) zamijeni(bira.dan, bira.i, v);
            else {
              const i = danIz(bira.dan)!.vjezbe.length;
              const [repMin, repMax] = raspon(v, bira.dan, i);
              promijeni(bira.dan, (vs) => [...vs, { vjezbaId: v.id, serije: pocetneSerije(v), repMin, repMax }]);
            }
            setBira(null);
          }}
        />
      )}
    </main>
  );
}

/** Sets, reps, superset and drop set for one exercise in the plan, plus swap and remove. */
function PostavkeVjezbe({ naziv, pv, naVrijeme, naKilazu, prethodna, istiMisic, jedanRM, jed, onJedanRM, onPromijeni, onZamijeni, onMakni, onZatvori }: {
  naziv: string; pv: PlanVjezba; naVrijeme: boolean; naKilazu: boolean; prethodna?: string; istiMisic?: boolean;
  jedanRM?: number; jed: Jedinica; onJedanRM: (kg: number | undefined) => void;
  onPromijeni: (p: Partial<PlanVjezba>) => void; onZamijeni: () => void; onMakni: () => void; onZatvori: () => void;
}) {
  const [odmor, setOdmor] = useState(pv.odmor ? String(pv.odmor) : '');
  const [posto, setPosto] = useState(pv.posto ? String(pv.posto) : '');
  const [rpe, setRpe] = useState(pv.rpe ? String(pv.rpe) : '');
  const [amrap, setAmrap] = useState(!!pv.amrap);
  const [rm, setRm] = useState(broj(jedanRM, jed));
  const [uz, setUz] = useState(!!pv.uz);
  const [dropset, setDropset] = useState(!!pv.dropset);
  const [serije, setSerije] = useState(String(pv.serije));
  const [od, setOd] = useState(String(pv.repMin));
  const [doo, setDo] = useState(String(pv.repMax));
  const s = parseBroj(serije);
  const a = parseBroj(od);
  const b = parseBroj(doo);
  const o = parseBroj(odmor);
  const pct = parseBroj(posto);
  const r = parseBroj(rpe);
  // What keeps Done grey, so the message names the box that needs it.
  const krivo = !s || s < 1 || s > 10 || (!naVrijeme && (!a || !b || a < 1 || b > 50 || a > b)) ? (naVrijeme ? 'Sets go from 1 to 10.' : 'Sets from 1 to 10, reps up to 50, and "from" no higher than "to".')
    : odmor && (!o || o < 15 || o > 600) ? 'Rest is 15 to 600 seconds, or empty.'
      : rpe && (!r || r < 5 || r > 10) ? 'Target RPE is 5 to 10, or empty.'
        : posto && (!pct || pct < 20 || pct > 105) ? '% of 1RM is 20 to 105, or empty.'
          : null;

  function gotovo() {
    if (krivo) return;
    const promijenjeno = s !== pv.serije || uz !== !!pv.uz || dropset !== !!pv.dropset || (!naVrijeme && (a !== pv.repMin || b !== pv.repMax))
      || o !== pv.odmor || pct !== pv.posto || r !== pv.rpe || amrap !== !!pv.amrap;
    if (promijenjeno) onPromijeni({ serije: s!, uz, dropset, odmor: o, posto: naKilazu ? pct : undefined, rpe: r, amrap, ...(naVrijeme ? {} : { repMin: a!, repMax: b! }) });
    const noviRM = procitajTezinu(parseBroj(rm), jed, jedanRM);
    if (naKilazu && noviRM !== jedanRM) onJedanRM(noviRM);
    onZatvori();
  }

  return (
    <Sheet naslov={naziv} onZatvori={onZatvori}>
      <div style={{ display: 'grid', gridTemplateColumns: naVrijeme ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
        <label className="polje"><span>Sets</span><input autoComplete="off" inputMode="numeric" value={serije} onChange={(e) => setSerije(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label>
        {!naVrijeme && (
          <>
            <label className="polje"><span>Reps from</span><input autoComplete="off" inputMode="numeric" value={od} onChange={(e) => setOd(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label>
            <label className="polje"><span>to</span><input autoComplete="off" inputMode="numeric" value={doo} onChange={(e) => setDo(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label>
          </>
        )}
      </div>
      {prethodna && (
        <label className="red" style={{ minHeight: 44, alignItems: 'flex-start' }}>
          <input type="checkbox" checked={uz} onChange={(e) => setUz(e.target.checked)} style={{ width: 22, height: 22, marginTop: 2 }} />
          <span className="stup" style={{ gap: 2 }}>
            <strong>Superset with previous</strong>
            <span className="sporedno mali">{prethodna}, then straight into {naziv}, then rest.</span>
            {istiMisic && uz && <span className="mali" style={{ color: 'var(--reward)' }}>Both work the same muscle. That rarely makes sense; usually you pair different muscles, like chest and biceps.</span>}
          </span>
        </label>
      )}
      {naKilazu && (
        <label className="red" style={{ minHeight: 44, alignItems: 'flex-start' }}>
          <input type="checkbox" checked={dropset} onChange={(e) => setDropset(e.target.checked)} style={{ width: 22, height: 22, marginTop: 2 }} />
          <span className="stup" style={{ gap: 2 }}>
            <strong>Drop set at the end</strong>
            <span className="sporedno mali">Right after the last set, one more with about 20% less weight, to failure.</span>
          </span>
        </label>
      )}
      <details>
        <summary style={{ minHeight: 44, display: 'flex', alignItems: 'center', fontWeight: 600, color: 'var(--primary)' }}>Rest, % of 1RM, RPE</summary>
        <div className="stup" style={{ gap: 10 }}>
          <div className="mreza2">
            <label className="polje"><span>Rest (seconds)</span><input autoComplete="off" inputMode="numeric" value={odmor} placeholder="auto" onChange={(e) => setOdmor(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
            <label className="polje"><span>Target RPE</span><input autoComplete="off" inputMode="decimal" value={rpe} placeholder="none" onChange={(e) => setRpe(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 4))} /></label>
          </div>
          {naKilazu && (
            <div className="mreza2">
              <label className="polje"><span>% of 1RM</span><input autoComplete="off" inputMode="decimal" value={posto} placeholder={pv.tjedni ? 'from the program' : 'none'} onChange={(e) => setPosto(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 5))} /></label>
              <label className="polje"><span>Your 1RM ({jed})</span><input autoComplete="off" inputMode="decimal" value={rm} placeholder="estimated" onChange={(e) => setRm(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 6))} /></label>
            </div>
          )}
          {!naVrijeme && (
            <label className="red" style={{ minHeight: 44 }}>
              <input type="checkbox" checked={amrap} onChange={(e) => setAmrap(e.target.checked)} style={{ width: 22, height: 22 }} />
              <span>Last set as many reps as possible</span>
            </label>
          )}
          {pv.tjedni && <span className="sporedno mali">This exercise follows a {pv.tjedni.length}-week wave from the program; each week sets its own weights and reps.</span>}
          <span className="sporedno mali">Empty rest uses 2.5 min for main lifts, 2 min for other compounds and 75 s for isolation work. With a % of 1RM every set gets its weight worked out.</span>
        </div>
      </details>
      {krivo && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{krivo}</p>}
      <button type="button" className="gumb glavni" disabled={!!krivo} onClick={gotovo}>Done</button>
      <button type="button" className="gumb" onClick={onZamijeni}>Change this exercise</button>
      <button type="button" className="gumb opasan" onClick={onMakni}>Remove from plan</button>
    </Sheet>
  );
}

/** Weeks and phases: a ready layout or your own blocks, each with a length, a set multiplier and an effort target. */
function Faze({ faze, plan, onPromijeni, onTjedan, tjedanTekst, onTjedanTekst, obavezan }: {
  faze: Faza[]; plan: Plan; onPromijeni: (f: Faza[]) => void; onTjedan: (pocetak: string) => void;
  tjedanTekst: string | null; onTjedanTekst: (s: string | null) => void; obavezan: boolean;
}) {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(obavezan || faze.length > 0);
  const gdje = mjestoUPlanu(plan, new Date(), pr.pauze);
  const ukupno = faze.reduce((a, f) => a + f.tjedana, 0);
  const promijeni = (i: number, f: Partial<Faza>) => onPromijeni(faze.map((x, j) => (j === i ? { ...x, ...f } : x)));
  const imaDeload = faze.some((f) => f.tjedana > 0 && (f.serije ?? 1) < 1);
  let prije = 0;
  return (
    <details className="kartica faze" open={otvoreno} onToggle={(e) => setOtvoreno(e.currentTarget.open)}>
      <summary className="red razmak">
        <h2 style={{ fontSize: 18 }}>Weeks and phases</h2>
        <span className="sporedno red" style={{ gap: 4 }}>Week {gdje.tjedan}{gdje.faza ? ` · ${gdje.faza.naziv}` : ''}<Ikona ime="dolje2" velicina={18} /></span>
      </summary>
      <div className="stup" style={{ gap: 10, paddingTop: 10 }}>
      <div className="cipovi" role="group" aria-label="Phase layout">
        {PREDLOSCI_FAZA.map((pr) => (
          <button key={pr.id} type="button" className="cip" title={pr.opis} aria-pressed={JSON.stringify(pr.faze) === JSON.stringify(faze)} onClick={() => onPromijeni(pr.faze.map((f) => ({ ...f })))}>{pr.naziv}</button>
        ))}
      </div>
      {faze.map((f, i) => {
        const od = prije + 1;
        prije += f.tjedana;
        const sada = f.tjedana > 0 && gdje.tjedanCiklusa >= od && gdje.tjedanCiklusa <= prije;
        return (
        <div key={i} className="stup" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
          <span className="sporedno mali" style={sada ? { color: 'var(--primary)', fontWeight: 600 } : undefined}>
            {f.tjedana ? (f.tjedana === 1 ? `Week ${od}` : `Weeks ${od} to ${prije}`) : 'No weeks yet'}{sada ? ' · this week' : ''}
          </span>
          {/* Name and delete, then the numbers side by side, then the effort: fits a narrow phone without anything cut off. */}
          <div className="red" style={{ gap: 8, alignItems: 'flex-end' }}>
            <label className="polje" style={{ flex: 1, minWidth: 0 }}><span>Phase</span><input autoComplete="off" value={f.naziv} onChange={(e) => promijeni(i, { naziv: odrezi(e.target.value, 30) })} /></label>
            <button type="button" className="ikona-gumb" aria-label={`Remove ${f.naziv}`} onClick={() => onPromijeni(faze.filter((_, j) => j !== i))}><Ikona ime="kanta" velicina={18} /></button>
          </div>
          <div className="red" style={{ gap: 8 }}>
            <label className="polje" style={{ flex: 1, minWidth: 0 }}><span>Weeks</span><input autoComplete="off" inputMode="numeric" value={f.tjedana || ''} onChange={(e) => promijeni(i, { tjedana: Math.min(26, Number(e.target.value.replace(/\D/g, '')) || 0) })} /></label>
            <label className="polje" style={{ flex: 1, minWidth: 0 }}><span>Sets %</span><input autoComplete="off" inputMode="numeric" value={Math.round((f.serije ?? 1) * 100)} onChange={(e) => promijeni(i, { serije: Math.min(200, Number(e.target.value.replace(/\D/g, '')) || 0) / 100 })} /></label>
          </div>
          <label className="polje"><span>Effort</span><input autoComplete="off" value={f.napor ?? ''} placeholder="e.g. 2 reps in reserve" onChange={(e) => promijeni(i, { napor: odrezi(e.target.value, 40) || undefined })} /></label>
        </div>
        );
      })}
      <div className="red razmak">
        <button type="button" className="tekst-gumb red" style={{ gap: 4 }} onClick={() => onPromijeni([...faze, { naziv: faze.length ? 'Deload' : 'Build', tjedana: faze.length ? 1 : 4, ...(faze.length ? { serije: 0.5 } : {}) }])}>
          <Ikona ime="plus" velicina={16} />Add phase
        </button>
      </div>
      {/* Already some weeks into a plan (on paper, or with a coach)? Say which week this is and the phases line up. */}
      <label className="polje"><span>This week is week</span>
        <input autoComplete="off" id="tjedan-plana" inputMode="numeric" placeholder="1" value={tjedanTekst ?? String(gdje.tjedan)} aria-invalid={tjedanTekst !== null && !(Number(tjedanTekst) >= 1)}
          onBlur={() => { if (!obavezan && Number(tjedanTekst) >= 1) onTjedanTekst(null); }} onChange={(e) => {
            const s = e.target.value.replace(/\D/g, '').slice(0, 3);
            onTjedanTekst(s);
            const n = Number(s);
            if (n >= 1 && n <= 200) onTjedan(pocetakZaTjedan(n, new Date(), pr.pauze));
          }} />
      </label>
      {obavezan && <span className="sporedno mali">Already doing this program? Write which week you're in. Starting now: 1.</span>}
      <span className="sporedno mali">{ukupno ? `A ${ukupno}-week cycle that repeats. Sets % scales every exercise's sets (50% is a deload).` : 'No phases: every week is the same and the weights climb with progression.'}</span>
      {!imaDeload && (p.profil.tjedanOdmora !== false
        ? <span className="sporedno mali"><strong style={{ color: 'var(--text)' }}>Every 9th week is a rest week:</strong> after 8 weeks of training you skip the gym for a week so joints, tendons and muscles catch up. Today tells you when. <Link to="/postavke/upis">Turn it off in Settings</Link>.</span>
        : <span className="sporedno mali">Rest weeks are off in Settings.</span>)}
      {imaDeload && p.profil.tjedanOdmora !== false && (
        <span className="sporedno mali">Your phases have their own deload, so the rest week after 8 weeks could land on top of it. <Link to="/postavke/upis">Turn it off in Settings</Link> if you go by the phases.</span>
      )}
      </div>
    </details>
  );
}
