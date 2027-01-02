import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { dodajMjerenje, dodajTest, obrisiMjerenje, obrisiTest } from '../akcije';
import { ImeVjezbe } from '../components/ImeVjezbe';
import { pitaj } from '../components/Potvrda';
import { Graf } from '../components/Graf';
import { GrafRanga } from '../components/GrafRanga';
import { Ikona, Otvara } from '../components/Ikona';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon, SJAJ_RANGA } from '../components/RankIcon';
import { Prizor } from '../components/Prizor';
import { RangPravila } from '../components/RangPravila';
import { Sheet } from '../components/Sheet';
import { SJedinicom } from '../components/SJedinicom';
import { BOJA_VOLUMENA, kartaVolumena, TijeloKarta } from '../components/TijeloKarta';
import { Zakljucano } from '../components/Zakljucano';
import { KATEGORIJE_NAZIVI, NAZIV_MISICA, SKUPINE_MISICA } from '../data/vjezbe';
import { rangoviMisica, vjezbaZaRang } from '../lib/misicniRang';
import { NAJVISE_BODOVA, rangIzBodova, RANG_NAZIVI, RANGOVI, sljedeciNaziv, type RangInfo } from '../lib/rang';
import type { Misic } from '../types';
import { serijeGotovih } from '../stanje';
import { doprinosiMisicu, preporukaSerija, serijePoMisicu, stanjeVolumena } from '../lib/volumen';
import { useOtvoreno, useStanje } from '../kontekst';
import { kolikoFali, PROZOR_DANA, RANG_KATEGORIJE } from '../lib/analiza';
import { padoviRanga } from '../lib/rangCilj';
import { br, formatVrijeme, imeIOprema, opisSerije, parseBroj } from '../lib/format';
import { izKg, jedinicaZa, procitajTezinu, tezina } from '../lib/jedinice';
import { bodoviTesta, granicaTesta, parseVrijeme, provjeriTest, TEST_NAZIVI } from '../lib/kondicija';
import { mastNavy, omjerStrukVisina, opisOmjera, prvaVrijednost, zadnjaVrijednost } from '../lib/tijelo';
import { danasKljuc, dodajDane, formatDatum, kratkiDatum, pocetakTjedna } from '../lib/vrijeme';
import type { Mjerenje, Test, TipTesta } from '../types';
import { malim, prevedi } from '../lib/jezik';

/** The muscles tab: a rank for every muscle, or the sets each one got. */
function Misici() {
  const [nacin, setNacin] = useState<'rang' | 'serije'>('rang');
  return (
    <>
      <div className="cipovi" role="group" aria-label={prevedi('Show')} style={{ flexWrap: 'nowrap' }}>
        <button type="button" className="cip" aria-pressed={nacin === 'rang'} onClick={() => setNacin('rang')}>{prevedi('Rank per muscle')}</button>
        <button type="button" className="cip" aria-pressed={nacin === 'serije'} onClick={() => setNacin('serije')}>{prevedi('Sets per muscle')}</button>
      </div>
      {nacin === 'rang' ? <RangoviMisica /> : <SerijeMisica />}
    </>
  );
}

/** Every muscle ranked Beginner to Titan from its best set, coloured on the body, with what earned it. */
function RangoviMisica() {
  const { p, pr } = useStanje();
  const rangovi = useMemo(() => rangoviMisica(serijeGotovih(p), p.vjezbe, p.profil, pr.kilaza), [p, pr.kilaza]);
  const legenda: [string, string][] = [...RANGOVI.map((r) => [ISPUNA_RANGA[r], RANG_NAZIVI[r]] as [string, string]), ['var(--tijelo)', prevedi('No result')]];
  return (
    <>
      <section className="kartica" style={{ gap: 12 }}>
        <TijeloKarta
          boja={(m: Misic) => (rangovi[m] ? ISPUNA_RANGA[rangovi[m]!.info.rang] : 'var(--tijelo)')}
          opis={(m: Misic) => `${NAZIV_MISICA[m]}: ${rangovi[m]?.info.naziv ?? prevedi('no result yet')}`}
          legenda={legenda}
        />
        <span className="sporedno mali">
          {pr.kilaza ? prevedi('Best sets of the last 12 weeks, for your bodyweight, sex and age.') : prevedi('Enter your bodyweight on the Body tab: most muscle ranks compare to it.')}
        </span>
      </section>
      {SKUPINE_MISICA.map((g) => (
        <section key={g.naziv} className="kartica" style={{ gap: 4 }}>
          <h3 aria-level={2}>{g.naziv}</h3>
          <ul className="popis">
            {g.misici.map(([m, naziv]) => {
              const r = rangovi[m];
              const v = r ? p.vjezbe.get(r.vjezbaId) : vjezbaZaRang(m, p.vjezbe);
              return (
                <li key={m} style={{ display: 'grid', gridTemplateColumns: '30px 1fr auto', alignItems: 'center', gap: 12, minHeight: 54 }}>
                  {r ? <RankIcon rang={r.info.rang} size={30} /> : <span aria-hidden="true" style={{ width: 26, height: 26, margin: 2, borderRadius: '50%', border: '2px dashed var(--muted)' }} />}
                  <span className="stup" style={{ gap: 0, minWidth: 0 }}>
                    <span>{naziv}</span>
                    <span className="sporedno jedan-red">{v ? `${r ? '' : prevedi('Try ')}${imeIOprema(v).filter(Boolean).join(' · ')}` : prevedi('No standard yet')}</span>
                  </span>
                  <span className="stup" style={{ gap: 0, alignItems: 'flex-end' }}>
                    <span className="broj" style={{ fontSize: '1rem', color: r ? BOJA_RANGA[r.info.rang] : 'var(--text2)' }}>{r?.info.naziv ?? prevedi('No rank')}</span>
                    {/* In its own column, so a long exercise name never cuts off the result. */}
                    {r && v && <span className="sporedno tablicni">{opisSerije(r.serija, v, true)}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

const RAZDOBLJA = { ovaj: prevedi('This week'), prosli: prevedi('Last week'), mjesec: prevedi('Month') } as const;
type Razdoblje = keyof typeof RAZDOBLJA;
const U_RAZDOBLJU: Record<Razdoblje, string> = { ovaj: prevedi('this week'), prosli: prevedi('last week'), mjesec: prevedi('in the last 30 days') };

/** Working sets per muscle this week (from Monday), last week or the last 30 days, on a body map and as bars. */
function SerijeMisica() {
  const { p } = useStanje();
  const [razdoblje, setRazdoblje] = useState<Razdoblje>('ovaj');
  const [odabran, setOdabran] = useState<Misic | null>(null);
  // A week starts again on Monday; 30 days stays a rolling window, shown as a weekly average.
  const danas = danasKljuc();
  const { od, doo, dana } = useMemo(() => {
    const ponedjeljak = pocetakTjedna(new Date());
    if (razdoblje === 'ovaj') return { od: ponedjeljak, doo: undefined, dana: 7 };
    if (razdoblje === 'prosli') return { od: dodajDane(ponedjeljak, -7), doo: ponedjeljak, dana: 7 };
    return { od: new Date(Date.now() - 30 * 864e5), doo: undefined, dana: 30 };
    // The day too: left open over Sunday night, Monday starts a new week.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [razdoblje, danas]);
  const vrijednosti = useMemo(() => serijePoMisicu(serijeGotovih(p), p.vjezbe, od, doo), [p, od, doo]);
  const doprinosi = useMemo(() => (odabran ? doprinosiMisicu(serijeGotovih(p), p.vjezbe, od, odabran, doo) : []), [p, od, doo, odabran]);
  const ukupno = Object.values(vrijednosti).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <>
      <section className="kartica" style={{ gap: 12 }}>
        <div className="segmenti" role="group" aria-label={prevedi('Period')}>
          {(Object.keys(RAZDOBLJA) as Razdoblje[]).map((r) => (
            <button key={r} type="button" aria-pressed={razdoblje === r} onClick={() => setRazdoblje(r)}>{RAZDOBLJA[r]}</button>
          ))}
        </div>
        <TijeloKarta {...kartaVolumena(dana === 7 ? vrijednosti : Object.fromEntries(Object.entries(vrijednosti).map(([m, n]) => [m, (n ?? 0) * 7 / dana])))}
          odabran={odabran} onMisic={(m) => setOdabran((x) => (x === m ? null : m))} />
        {odabran ? (
          <div className="stup" style={{ gap: 8, padding: '12px 16px', borderRadius: 12, background: 'var(--chip)' }}>
            <div className="red razmak">
              <strong>{NAZIV_MISICA[odabran]}</strong>
              <span className="sporedno mali tablicni">{prevedi('{0} sets · target {1}/week', br(Math.round((vrijednosti[odabran] ?? 0) * 2) / 2), preporukaSerija(odabran).join('–'))}</span>
            </div>
            {doprinosi.length === 0
              ? <span className="sporedno mali">{prevedi('Nothing for this muscle {0}', U_RAZDOBLJU[razdoblje])}.</span>
              : doprinosi.slice(0, 6).map((d) => (
                <div key={d.vjezba.id} className="red razmak" style={{ fontSize: '.875rem' }}>
                  <span className="jedan-red">{imeIOprema(d.vjezba)[0]}{imeIOprema(d.vjezba)[1] && <span className="sporedno"> · {imeIOprema(d.vjezba)[1]}</span>}</span>
                  <span className="sporedno tablicni" style={{ flex: 'none' }}>{br(d.serije)} {d.glavni ? '' : prevedi('(helping)')}</span>
                </div>
              ))}
          </div>
        ) : (
          <span className="sporedno mali">
            {ukupno ? prevedi('Tap a muscle to see what worked it.{0}', dana === 30 ? prevedi(' Colours show the weekly average.') : '') : razdoblje === 'ovaj' ? prevedi('No working sets this week yet.') : prevedi('No working sets {0}.', U_RAZDOBLJU[razdoblje])}
          </span>
        )}
      </section>
      {SKUPINE_MISICA.map((g) => (
        <section key={g.naziv} className="kartica" style={{ gap: 12 }}>
          <div className="red razmak">
            <h3 aria-level={2}>{g.naziv}</h3>
            <span className="sporedno">{prevedi('sets{0} · target', dana === 7 ? '' : prevedi(' a week'))}</span>
          </div>
          {g.misici.map(([m, naziv]) => {
            const n = vrijednosti[m] ?? 0;
            const tjedno = (n * 7) / dana;
            const [ciljOd, ciljDo] = preporukaSerija(m);
            const stanje = stanjeVolumena(m, tjedno);
            return (
              <div key={m} className="stup" style={{ gap: 4 }}>
                <div className="red razmak" style={{ fontSize: '1rem' }}>
                  <span>{naziv}</span>
                  <span className="sporedno tablicni" style={{ flex: 'none' }}><strong style={{ fontWeight: 600, color: tjedno ? 'var(--text)' : undefined }}>{br(Math.round(tjedno * 2) / 2)}</strong> · {ciljOd}–{ciljDo}</span>
                </div>
                <div className="traka"><span style={{ width: `${Math.min(100, (tjedno / ciljDo) * 100)}%`, background: BOJA_VOLUMENA[stanje] }} /></div>
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}

const PRIMJER: Record<string, string> = { noge: prevedi('squats or goblet squats'), kuk: prevedi('deadlifts or Romanian deadlifts'), potisak: prevedi('bench or dumbbell press'), iznad: prevedi('overhead press'), vuca: prevedi('pull-ups or rows'), trup: prevedi('a plank') };

function Snaga() {
  const { pr } = useStanje();
  const u = pr.ukupno;
  // Back from an exercise opened in the details they stand open again, without the show. A reload starts with the page itself.
  const navigate = useNavigate();
  const { state } = useLocation();
  const [vracen] = useState(() => !!(state as { rang?: boolean } | null)?.rang);
  useEffect(() => { if (vracen) navigate('/napredak', { replace: true, state: null }); }, [vracen, navigate]);
  // A tap lifts the crest out of the page into the full-screen show; it flies back here when the details close.
  const [detalji, setDetalji] = useState<false | 'dodir' | 'povratak'>(vracen && 'povratak');
  const grb = useRef<HTMLSpanElement>(null);
  return (
    <>
      {detalji && u && <RangIzbliza u={u} odmah={detalji === 'povratak'} izvor={() => grb.current?.getBoundingClientRect() ?? null} onZatvori={() => setDetalji(false)} />}
      {u ? (
        <button type="button" className="rang-hero" style={{ '--rang': BOJA_RANGA[u.rang], '--liga': ISPUNA_RANGA[u.rang] } as CSSProperties}
          aria-label={prevedi('{0}: show your overall rank up close', u.naziv)} onClick={() => setDetalji('dodir')}>
          <span ref={grb} className={`grb-udarac${detalji ? ' skriven' : ''}`}><RankIcon rang={u.rang} size={166} stupanj={u.stupanj} /></span>
          <span className="liga-hero-naziv">{prevedi('Rank {0} of {1}', RANGOVI.indexOf(u.rang) + 1, RANGOVI.length)}</span>
          <span className="rang-hero-ime">{u.naziv}<Otvara /></span>
          <span className="rang-traka-okvir">
            <span className="rang-traka"><span style={{ width: `${u.napredak * 100}%` }} /></span>
            <span className="red razmak rang-traka-tekst"><strong>{Math.floor(u.napredak * 100)}%</strong><span>{sljedeciNaziv(u) ? prevedi('Next: {0}', sljedeciNaziv(u)) : prevedi('The top')}</span></span>
          </span>
        </button>
      ) : (
        <div className="rang-glavni">
          <span style={{ color: 'var(--muted)' }}><Ikona ime="rang" velicina={64} /></span>
          <span className="stup">
            <span className="sporedno">{prevedi('Strength rank')}</span>
            <span className="broj" style={{ color: 'var(--text2)' }}>{prevedi('No rank yet')}</span>
            <span className="sporedno">{pr.kilaza ? prevedi('Needs results in three groups.') : prevedi('Enter your bodyweight on the Body tab.')}</span>
          </span>
        </div>
      )}

      {/* Without an overall rank there is nothing to tap yet, so what each group needs stands here. */}
      {!u && <SkupineRanga />}

      <GrafRanga />
      <RangPravila />
    </>
  );
}

/** A rank for every group from its best exercise, how far its next step is and the day it drops; without one, what to do for it. */
function SkupineRanga({ prijeVjezbe }: { prijeVjezbe?: () => void }) {
  const { p, pr } = useStanje();
  const padovi = useMemo(() => padoviRanga(serijeGotovih(p), p.vjezbe, p.profil, pr.kilaza), [p, pr.kilaza]);
  return (
    <ul className="popis">
      {RANG_KATEGORIJE.map((k) => {
        const r = pr.kategorije[k];
        const pad = padovi.find((x) => x.kategorija === k);
        return (
          <li key={k}>
            {r ? (
              <Link to={`/vjezba/${r.vjezbaId}?dio=rekordi`} className="skupina-ranga" onClick={prijeVjezbe}>
                <RankIcon rang={r.info.rang} size={24} />
                <span>{KATEGORIJE_NAZIVI[k]}</span>
                <span className="traka"><span style={{ width: `${r.info.napredak * 100}%`, background: ISPUNA_RANGA[r.info.rang] }} /></span>
                <span className="skupina-stanje">
                  <strong style={{ color: BOJA_RANGA[r.info.rang] }}>{r.info.naziv}</strong>
                  {pad && <strong className="mali" style={{ color: 'var(--danger)' }}>{prevedi('Drops {0}', kratkiDatum(pad.dan))}</strong>}
                </span>
                <span className="strelica-reda"><Ikona ime="strelica" velicina={16} /></span>
              </Link>
            ) : (
              <div className="skupina-ranga">
                <span className="bez-ranga" aria-hidden="true" />
                <span>{KATEGORIJE_NAZIVI[k]}</span>
                <span className="sporedno mali">{prevedi('Do {0}', PRIMJER[k])}</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The overall rank up close: how far the next step is, where it sits among the seven, and the groups it is made of. */
function RangIzbliza({ u, izvor, odmah, onZatvori }: { u: RangInfo; izvor: () => DOMRect | null; odmah: boolean; onZatvori: () => void }) {
  const { p, pr } = useStanje();
  const navigate = useNavigate();
  const zapamti = () => navigate('/napredak', { replace: true, state: { rang: true } });
  const slaba = pr.najslabija;
  const vSlaba = slaba ? p.vjezbe.get(slaba.vjezbaId) : undefined;
  const fali = slaba && vSlaba ? kolikoFali(slaba, vSlaba, p.profil, pr.kilaza) : null;
  const t = RANGOVI.indexOf(u.rang);
  const iduci = sljedeciNaziv(u);
  const posto = Math.floor(u.napredak * 100);
  return (
    <Prizor klasa=" rang-izbliza" oznaka={prevedi('Overall strength rank: {0}', u.naziv)} boja={SJAJ_RANGA[u.rang]} izvor={izvor} odmah={odmah} onZatvori={onZatvori} velicina={176}
      grb={(v, stoji) => <RankIcon rang={u.rang} size={v} stupanj={u.stupanj} ziv klik={stoji ? 'vrti' : undefined} />}
      naslov={<span className="rang-boja" style={{ '--rang': BOJA_RANGA[u.rang] } as CSSProperties}>{u.naziv}</span>} podnaslov={<>{prevedi('Overall strength rank · rank {0} of {1}', t + 1, RANGOVI.length)}</>}>
      {/* One way through all seven, as the league has through its divisions: how far you are is where the line ends. */}
      <section className="rd-dio">
        <div className="put-rangova" role="img" aria-label={prevedi('Rank {0} of {1}', t + 1, RANGOVI.length)}>
          <span className="put-crta"><span style={{ width: `${Math.min(100, (u.bodovi / (NAJVISE_BODOVA - 3)) * 100)}%`, background: `linear-gradient(90deg, ${BOJA_RANGA.bronze}, ${BOJA_RANGA[u.rang]})` }} /></span>
          <div className="ljestvica-rangova">
            {RANGOVI.map((r) => <RankIcon key={r} rang={r} size={32} odabran={r === u.rang} />)}
          </div>
        </div>
        <div className="red razmak">
          <strong>{!iduci ? prevedi('The top of the top.') : posto > 0 ? prevedi('{0}% of the way to {1}', posto, iduci) : prevedi('Next: {0}', iduci)}</strong>
          {iduci?.startsWith(RANG_NAZIVI[u.rang]) && t < RANGOVI.length - 1 && <span className="sporedno">{prevedi('then {0}', RANG_NAZIVI[RANGOVI[t + 1]])}</span>}
        </div>
      </section>

      <section className="rd-dio" style={{ gap: 4 }}>
        <span className="sporedno mali">{prevedi('Your overall rank is the average of these')}</span>
        <SkupineRanga prijeVjezbe={zapamti} />
      </section>

      {slaba && vSlaba && fali && (
        <section className="rd-dio" style={{ gap: 4 }}>
          <h3 className="rd-naslov rang-boja" style={{ '--rang': BOJA_RANGA[u.rang] } as CSSProperties}>{prevedi('Fastest way up')}</h3>
          <Link to={`/vjezba/${slaba.vjezbaId}?dio=rekordi`} className="popis-red" onClick={zapamti}>
            <span className="stup" style={{ gap: 0 }}>
              <span><ImeVjezbe v={vSlaba} /> <strong style={{ whiteSpace: 'nowrap' }}>{fali.serija}</strong></span>
              <span className="sporedno">{prevedi('{0} to {1}#rank', KATEGORIJE_NAZIVI[slaba.kategorija], fali.cilj)}</span>
            </span>
            <span className="strelica-reda"><Ikona ime="strelica" velicina={16} /></span>
          </Link>
        </section>
      )}
    </Prizor>
  );
}

const TESTOVI: TipTesta[] = ['milja', '5km', 'sklekovi'];
const KRATKI: Record<TipTesta, string> = { milja: prevedi('1 mile'), '5km': '5 km', sklekovi: prevedi('Push-ups') };
/** The steps shown before the first test: Rookie, Athlete and Elite. */
const RAZINE_TESTA = [1, 2, 3];

function Kondicija() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const [tip, setTip] = useState<TipTesta>('5km');
  const [vrijednost, setVrijednost] = useState('');
  const [sprema, setSprema] = useState(false);
  const k = pr.kondicija;
  const broj = tip === 'sklekovi' ? parseBroj(vrijednost) : parseVrijeme(vrijednost);
  const greska = provjeriTest(tip, broj);
  const zadnjih5 = [...p.testovi].reverse().slice(0, 5);
  const prikaz = (t: Pick<Test, 'tip' | 'vrijednost'>) => (t.tip === 'sklekovi' ? String(t.vrijednost) : formatVrijeme(t.vrijednost));
  const granica = (t: TipTesta, rang: number) => granicaTesta(t, p.profil.spol, pr.dob, rang);
  const zadnji = p.testovi.at(-1);
  const info = zadnji && rangIzBodova(bodoviTesta(zadnji.tip, zadnji.vrijednost, p.profil.spol, pr.dob));
  const iduci = info && RANGOVI[RANGOVI.indexOf(info.rang) + 1];
  return (
    <>
      {/* One number large on top, as on Body: the last result, and dashes until there is one. A time to aim at here would look like one's own. */}
      <section className="kartica kardio-vrh">
        {zadnji && info ? (<>
          <span className="sporedno">{KRATKI[zadnji.tip]} · {formatDatum(new Date(zadnji.datum))}</span>
          <span className="heroj-broj">{prikaz(zadnji)}</span>
          <span className="red" style={{ gap: 8, flexWrap: 'wrap' }}>
            <RankIcon rang={info.rang} size={30} />
            <strong style={{ fontSize: '1.25rem', color: BOJA_RANGA[info.rang] }}>{info.naziv}</strong>
            {iduci && <span className="sporedno">{prevedi('{0} from {1}#threshold', RANG_NAZIVI[iduci], prikaz({ tip: zadnji.tip, vrijednost: granica(zadnji.tip, RANGOVI.indexOf(iduci)) }))}</span>}
          </span>
        </>) : (<>
          <span className="sporedno">{prevedi('5 km · no test yet')}</span>
          <span className="heroj-broj cilj" aria-hidden="true">--:--</span>
          <span style={{ fontSize: '1.25rem' }}>{prevedi('Your first test puts a time and a rank here.')}</span>
        </>)}
      </section>
      <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>{prevedi('Add test')}</button>
      {zadnji ? (
        <section className="kartica" style={{ gap: 0 }}>
          <div className="red razmak"><h2>{prevedi('All tests')}</h2>{k.ukupno && <span style={{ fontWeight: 600, fontSize: '.875rem', color: BOJA_RANGA[k.ukupno.rang] }}>{prevedi('{0} overall', k.ukupno.naziv)}</span>}</div>
          <ul className="popis">
            {TESTOVI.map((t) => {
              const r = k.testovi[t];
              return (
                <li key={t} className="kardio-red">
                  <strong>{KRATKI[t]}</strong>
                  {r ? <span className="tablicni">{prikaz({ tip: t, vrijednost: r.vrijednost })}</span> : <span className="sporedno" aria-label={prevedi('No test yet')}>{t === 'sklekovi' ? '--' : '--:--'}</span>}
                  {r ? <span className="red" style={{ gap: 8, fontWeight: 600, color: BOJA_RANGA[r.info.rang] }}><RankIcon rang={r.info.rang} size={26} />{r.info.naziv}</span> : <span className="sporedno mali">{RANG_NAZIVI[RANGOVI[1]]}: {prikaz({ tip: t, vrijednost: granica(t, 1) })}</span>}
                </li>
              );
            })}
          </ul>
          <span className="sporedno mali" style={{ paddingTop: 8 }}>{prevedi('Best of the last {0} weeks. Test every 6 to 8.', PROZOR_DANA / 7)}</span>
        </section>
      ) : (
        <section className="kartica">
          <h2>{prevedi('What a rank takes')}</h2>
          <table className="trofej granice">
            <thead><tr><th scope="col"><span className="sr">{prevedi('Test')}</span></th>{RAZINE_TESTA.map((r) => <th key={r} scope="col" style={{ color: BOJA_RANGA[RANGOVI[r]] }}>{RANG_NAZIVI[RANGOVI[r]]}</th>)}</tr></thead>
            <tbody>
              {TESTOVI.map((t) => (
                <tr key={t}>
                  <td><strong>{KRATKI[t]}</strong></td>
                  {RAZINE_TESTA.map((r) => <td key={r}>{prikaz({ tip: t, vrijednost: granica(t, r) })}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {zadnjih5.length > 0 && (
        <section className="kartica" style={{ gap: 0 }}>
          <h2>{prevedi('Recent tests')}</h2>
          <ul className="popis">
            {zadnjih5.map((t) => (
              <li key={t.id} className="red razmak" style={{ minHeight: 48 }}>
                <span>{TEST_NAZIVI[t.tip]}</span>
                <span className="red" style={{ gap: 4 }}>
                  <span className="sporedno">{prikaz(t)} · {formatDatum(new Date(t.datum))}</span>
                  <button type="button" className="ikona-gumb tihi" aria-label={prevedi('Delete test {0} from {1}', TEST_NAZIVI[t.tip], formatDatum(new Date(t.datum)))} onClick={async () => { if (await pitaj({ naslov: prevedi('Delete this test?'), da: prevedi('Delete'), opasno: true })) await obrisiTest(t); }}><Ikona ime="kanta" velicina={18} /></button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {otvoreno && (
        <Sheet naslov={prevedi('Add test')} onZatvori={() => setOtvoreno(false)}>
          <div className="segmenti" role="tablist">
            {TESTOVI.map((t) => <button key={t} type="button" role="tab" aria-selected={tip === t} onClick={() => { setTip(t); setVrijednost(''); }}>{t === 'milja' ? prevedi('Mile') : t === '5km' ? '5 km' : prevedi('Push-ups')}</button>)}
          </div>
          <p className="sporedno">{tip === 'sklekovi' ? prevedi('Full push-ups, chest down to a fist from the floor, no rest. Count how many you do.') : prevedi('Minutes and seconds (25:40), or just minutes (25).')}</p>
          <label className="unos"><span>{tip === 'sklekovi' ? prevedi('Reps') : prevedi('Time')}</span>
            <input autoComplete="off" inputMode={tip === 'sklekovi' ? 'numeric' : 'text'} value={vrijednost} onChange={(e) => setVrijednost(e.target.value.replace(tip === 'sklekovi' ? /\D/g : /[^0-9:]/g, '').slice(0, 8))} placeholder={tip === 'sklekovi' ? '30' : tip === 'milja' ? '7:30' : '25:40'} />
          </label>
          {vrijednost && greska && <p role="alert" style={{ color: 'var(--danger)', fontSize: '.875rem' }}>{greska}</p>}
          <button type="button" className="gumb glavni" disabled={!!greska || sprema} onClick={async () => {
            setSprema(true);
            await dodajTest({ datum: new Date().toISOString(), tip, vrijednost: broj! });
            setSprema(false);
            setOtvoreno(false);
            setVrijednost('');
          }}>{prevedi('Save test')}</button>
        </Sheet>
      )}
    </>
  );
}

/** Measurement fields with the range a real value falls in (bodyweight in kilos); anything outside is a typo. */
const POLJA = [
  ['kg', prevedi('Bodyweight'), 30, 250],
  ['struk', prevedi('Waist (cm)'), 40, 200],
  ['vrat', prevedi('Neck (cm)'), 20, 70],
  ['bokovi', prevedi('Hips (cm)'), 50, 200]
] as const;
type Polje = (typeof POLJA)[number][0];
const PRAZNA_POLJA: Record<Polje, string> = { kg: '', struk: '', vrat: '', bokovi: '' };

function Tijelo() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const [f, setF] = useState(PRAZNA_POLJA);
  const [sprema, setSprema] = useState(false);
  const sakrij = p.profil.sakrijKilazu;
  // One point per day: the average of that day's weigh-ins.
  const poDanu = new Map<string, number[]>();
  for (const m of p.mjerenja) if (m.kg) poDanu.set(new Date(m.datum).toDateString(), [...(poDanu.get(new Date(m.datum).toDateString()) ?? []), m.kg]);
  const tezine = [...poDanu].map(([dan, kg]) => ({ datum: new Date(dan), vrijednost: kg.reduce((a, b) => a + b, 0) / kg.length }));
  // Compared with the last weigh-in from at least four weeks ago, with its date, since that can be months back.
  const prijeMjesec = p.mjerenja.filter((m) => m.kg && new Date(m.datum).getTime() < Date.now() - 28 * 864e5).at(-1);
  const struk = zadnjaVrijednost(p.mjerenja, 'struk');
  const prviStruk = prvaVrijednost(p.mjerenja, 'struk');
  const vrat = zadnjaVrijednost(p.mjerenja, 'vrat');
  const bokovi = zadnjaVrijednost(p.mjerenja, 'bokovi');
  const omjer = struk ? omjerStrukVisina(struk, p.profil.visina) : null;
  const mast = struk && vrat ? mastNavy(p.profil.spol, p.profil.visina, struk, vrat, bokovi ?? undefined) : null;
  const promjena = pr.kilaza && prijeMjesec ? pr.kilaza - prijeMjesec.kg! : null;
  const jed = jedinicaZa();
  const polja = POLJA.filter(([k]) => k !== 'bokovi' || p.profil.spol === 'z')
    .map(([k, naziv, min, max]) => (k === 'kg' ? [k, `${naziv} (${jed})`, Math.round(izKg(min, jed)), Math.round(izKg(max, jed))] : [k, naziv, min, max]) as [Polje, string, number, number]);
  const krivo = polja.find(([k, , min, max]) => f[k] && !((parseBroj(f[k]) ?? 0) >= min && (parseBroj(f[k]) ?? 0) <= max));
  const zadnja = [...p.mjerenja].reverse().slice(0, 5);
  const opisMjerenja = (m: Mjerenje) => [m.kg && (sakrij ? `••• ${jed}` : tezina(m.kg, null, 1)), m.struk && prevedi('waist {0}', br(m.struk)), m.vrat && prevedi('neck {0}', br(m.vrat)), m.bokovi && prevedi('hips {0}', br(m.bokovi))].filter(Boolean).join(' · ');

  return (
    <>
      <section className="kartica">
        <span className="sporedno mali">{prevedi('Bodyweight{0}', tezine.length > 1 ? prevedi(' · 7-day average') : '')}</span>
        <div className="stup" style={{ gap: 4 }}>
          <span className="heroj-broj">{pr.kilaza && !sakrij ? <SJedinicom tekst={tezina(pr.kilaza, null, 1)} /> : sakrij ? '•••' : '–'}</span>
          {promjena !== null && Math.abs(promjena) >= 0.05 && !sakrij && <span className="sporedno">{prevedi('{0}{1} since {2}', promjena < 0 ? '−' : '+', tezina(Math.abs(promjena), null, 1), formatDatum(new Date(prijeMjesec!.datum)))}</span>}
        </div>
        {tezine.length > 1 && !sakrij && <Graf tocke={tezine.map((t) => ({ ...t, vrijednost: izKg(t.vrijednost, jed) }))} jedinica={jed} oznaka={prevedi('Bodyweight over time')} />}
        {/* One dot isn't a chart yet: it shows where the line will go from. */}
        {tezine.length === 1 && !sakrij && (<>
          <svg className="prva-tocka" viewBox="0 0 350 84" aria-hidden="true">
            <path d="M8 14 C90 20 150 46 220 52 S320 66 345 68" />
            <circle cx="8" cy="14" r="7" />
          </svg>
          <span className="sporedno">{prevedi('Weigh in once a week and your line starts here.')}</span>
        </>)}
      </section>
      {/* Nothing measured yet: one thing to do instead of three cards of dashes. */}
      {!struk && !vrat ? (
        <section className="kartica">
          <ul className="popis mjere">
            <li><strong>{prevedi('Waist')}</strong><span className="sporedno">{prevedi('Goal: under {0} cm, half your height', br(p.profil.visina / 2, 0))}</span></li>
            <li><strong>{prevedi('Neck')}</strong><span className="sporedno">{prevedi('With the waist, gives your body fat')}</span></li>
          </ul>
          <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>{prevedi('Add measurement')}</button>
        </section>
      ) : (<>
      <div className="mreza2">
        <section className="kartica uska">
          <span className="sporedno mali">{prevedi('Waist')}</span>
          <span className="broj" style={{ fontSize: '1.25rem' }}>{struk ? `${br(struk)} cm` : '–'}</span>
          <span className="sporedno mali">{struk && prviStruk && prviStruk !== struk ? prevedi('{0}{1} cm since your first measurement', prviStruk > struk ? '−' : '+', br(Math.abs(prviStruk - struk))) : prevedi('Measure once a week')}</span>
        </section>
        <section className="kartica uska">
          <span className="sporedno mali">{prevedi('Waist / height')}</span>
          <span className="broj" style={{ fontSize: '1.25rem', color: omjer === null ? undefined : omjer < 0.5 ? 'var(--emerald)' : 'var(--reward)' }}>{omjer ? br(omjer, 2) : '–'}</span>
          <span className="sporedno mali">{omjer ? opisOmjera(omjer) : prevedi('Goal: under 0.50')}</span>
        </section>
      </div>
      <section className="kartica">
        <span className="sporedno mali">{prevedi('Body fat estimate from waist, neck and height{0}', p.profil.spol === 'z' ? prevedi(' (and hips)') : '')}</span>
        <span className="broj" style={{ fontSize: '1.25rem' }}>{mast ? `${br(mast, 0)}%` : '–'}</span>
        {!mast && <span className="sporedno mali">{prevedi('Enter waist and neck{0} for a rough estimate.', p.profil.spol === 'z' ? prevedi(' and hips') : '')}</span>}
      </section>
      <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>{prevedi('Add measurement')}</button>
      </>)}
      {zadnja.length > 0 && (
        <section className="kartica" style={{ gap: 4 }}>
          <h2>{prevedi('Recent measurements')}</h2>
          <ul className="popis">
            {zadnja.map((m) => (
              <li key={m.id} className="red razmak" style={{ minHeight: 48 }}>
                <span className="stup" style={{ gap: 0 }}><span>{opisMjerenja(m)}</span><span className="sporedno mali">{formatDatum(new Date(m.datum))}</span></span>
                <button type="button" className="ikona-gumb tihi" aria-label={prevedi('Delete measurement from {0}', formatDatum(new Date(m.datum)))} onClick={async () => { if (await pitaj({ naslov: prevedi('Delete this measurement?'), da: prevedi('Delete'), opasno: true })) await obrisiMjerenje(m); }}><Ikona ime="kanta" velicina={18} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {otvoreno && (
        <Sheet naslov={prevedi('New measurement')} onZatvori={() => setOtvoreno(false)}>
          <p className="sporedno">{prevedi('Waist: halfway between your lowest rib and the top of your hip bone. Weight: in the morning.')}</p>
          <div className="mreza2">
            {polja.map(([k, naziv]) => (
              <label key={k} className="unos"><span>{naziv}</span><input autoComplete="off" inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5) })} /></label>
            ))}
          </div>
          {krivo && <p role="alert" style={{ color: 'var(--danger)', fontSize: '.875rem' }}>{prevedi('Check: {0} must be between {1} and {2}', malim(krivo[1]), krivo[2], krivo[3])}.</p>}
          <button type="button" className="gumb glavni" disabled={!!krivo || sprema || polja.every(([k]) => !f[k])} onClick={async () => {
            setSprema(true);
            await dodajMjerenje({ datum: new Date().toISOString(), kg: procitajTezinu(parseBroj(f.kg), jed), struk: parseBroj(f.struk), vrat: parseBroj(f.vrat), bokovi: parseBroj(f.bokovi) });
            setSprema(false);
            setF(PRAZNA_POLJA);
            setOtvoreno(false);
          }}>{prevedi('Save')}</button>
        </Sheet>
      )}
    </>
  );
}

/** Before the first workout there is no rank to show, only when it comes. */
const RangCeka = ({ children }: { children?: ReactNode }) => (
  <Zakljucano grb={<RankIcon rang="bronze" size={166} />} od={1} imam={0} naslov={prevedi('Your rank comes after your first workout')}
    tekst={prevedi('Lift, type what you lifted, and the app works out how strong you are.')}>{children}</Zakljucano>
);

export function Napredak() {
  const { p } = useStanje();
  const { rang } = useOtvoreno();
  const [kartica, setKartica] = useState<'snaga' | 'misici' | 'kondicija' | 'tijelo'>('snaga');
  // The bodyweight from the first questions is there from the start; anything more means this screen is already in use.
  const [trazeno, setTrazeno] = useState(p.mjerenja.length > 1 || p.testovi.length > 0);
  if (!rang && !trazeno) return (
    <main className="ekran">
      <h1>{prevedi('Progress')}</h1>
      <RangCeka><button type="button" className="tekst-gumb" onClick={() => { setTrazeno(true); setKartica('tijelo'); }}>{prevedi('Log your weight')}</button></RangCeka>
    </main>
  );
  return (
    <main className="ekran">
      <h1>{prevedi('Progress')}</h1>
      <div className="segmenti" role="tablist" aria-label={prevedi('Progress type')}>
        <button type="button" role="tab" aria-selected={kartica === 'snaga'} onClick={() => setKartica('snaga')}>{prevedi('Strength')}</button>
        <button type="button" role="tab" aria-selected={kartica === 'misici'} onClick={() => setKartica('misici')}>{prevedi('Muscles')}</button>
        <button type="button" role="tab" aria-selected={kartica === 'kondicija'} onClick={() => setKartica('kondicija')}>{prevedi('Cardio')}</button>
        <button type="button" role="tab" aria-selected={kartica === 'tijelo'} onClick={() => setKartica('tijelo')}>{prevedi('Body')}</button>
      </div>
      {kartica === 'snaga' && (rang ? <Snaga /> : <RangCeka />)}
      {kartica === 'misici' && <Misici />}
      {kartica === 'kondicija' && <Kondicija />}
      {kartica === 'tijelo' && <Tijelo />}
    </main>
  );
}
