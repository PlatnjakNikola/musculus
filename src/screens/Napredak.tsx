import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { dodajMjerenje, dodajTest, obrisiMjerenje, obrisiTest } from '../akcije';
import { pitaj } from '../components/Potvrda';
import { Graf } from '../components/Graf';
import { GrafRanga } from '../components/GrafRanga';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon, SJAJ_RANGA } from '../components/RankIcon';
import { Izlog } from '../components/Izlog';
import { Sheet } from '../components/Sheet';
import { BOJA_VOLUMENA, kartaVolumena, TijeloKarta } from '../components/TijeloKarta';
import { KATEGORIJE_NAZIVI, NAZIV_MISICA, SKUPINE_MISICA } from '../data/vjezbe';
import { rangoviMisica, vjezbaZaRang } from '../lib/misicniRang';
import { NAJVISE_BODOVA, RANG_NAZIVI, RANGOVI, rangIzBodova, type RangInfo } from '../lib/rang';
import type { Misic } from '../types';
import { serijeGotovih } from '../stanje';
import { doprinosiMisicu, preporukaSerija, serijePoMisicu, stanjeVolumena } from '../lib/volumen';
import { useStanje } from '../kontekst';
import { kolikoFali, RANG_KATEGORIJE } from '../lib/analiza';
import { padoviRanga } from '../lib/rangCilj';
import { br, formatVrijeme, mn, opisSerije, parseBroj } from '../lib/format';
import { izKg, jedinicaZa, procitajTezinu, tezina } from '../lib/jedinice';
import { parseVrijeme, provjeriTest, TEST_NAZIVI } from '../lib/kondicija';
import { mastNavy, omjerStrukVisina, opisOmjera, prvaVrijednost, zadnjaVrijednost } from '../lib/tijelo';
import { godinaTrofeja, OPIS_ZVJEZDICA, TROFEJ_NAZIVI, TROFEJ_VJEZBE, trofej } from '../lib/trofej';
import { danasKljuc, dodajDane, formatDatum, kratkiDatum, pocetakTjedna } from '../lib/vrijeme';
import type { Mjerenje, Test, TipTesta } from '../types';

/** The muscles tab: a rank for every muscle, or the sets each one got. */
function Misici() {
  const [nacin, setNacin] = useState<'rang' | 'serije'>('rang');
  return (
    <>
      <div className="cipovi" role="group" aria-label="Show" style={{ flexWrap: 'nowrap' }}>
        <button type="button" className="cip" aria-pressed={nacin === 'rang'} onClick={() => setNacin('rang')}>Rank per muscle</button>
        <button type="button" className="cip" aria-pressed={nacin === 'serije'} onClick={() => setNacin('serije')}>Sets per muscle</button>
      </div>
      {nacin === 'rang' ? <RangoviMisica /> : <SerijeMisica />}
    </>
  );
}

/** Every muscle ranked Beginner to Titan from its best set, coloured on the body, with what earned it. */
function RangoviMisica() {
  const { p, pr } = useStanje();
  const rangovi = useMemo(() => rangoviMisica(serijeGotovih(p), p.vjezbe, p.profil, pr.kilaza), [p, pr.kilaza]);
  const legenda: [string, string][] = [...RANGOVI.map((r) => [ISPUNA_RANGA[r], RANG_NAZIVI[r]] as [string, string]), ['var(--track)', 'No result']];
  return (
    <>
      <section className="kartica" style={{ gap: 12 }}>
        <TijeloKarta
          boja={(m: Misic) => (rangovi[m] ? ISPUNA_RANGA[rangovi[m]!.info.rang] : 'var(--track)')}
          opis={(m: Misic) => `${NAZIV_MISICA[m]}: ${rangovi[m]?.info.naziv ?? 'no result yet'}`}
          legenda={legenda}
        />
        <span className="sporedno mali">
          {pr.kilaza ? 'Each muscle\'s best set of the last 12 weeks, against standards for your bodyweight, sex and age.' : 'Enter your bodyweight on the Body tab: most muscle ranks compare to it.'}
        </span>
      </section>
      {SKUPINE_MISICA.map((g) => (
        <section key={g.naziv} className="kartica" style={{ padding: '16px 20px 8px', gap: 0 }}>
          <h3>{g.naziv}</h3>
          <ul className="popis">
            {g.misici.map(([m, naziv]) => {
              const r = rangovi[m];
              const v = r ? p.vjezbe.get(r.vjezbaId) : vjezbaZaRang(m, p.vjezbe);
              return (
                <li key={m} style={{ display: 'grid', gridTemplateColumns: '30px 1fr auto', alignItems: 'center', gap: 12, minHeight: 54 }}>
                  {r ? <RankIcon rang={r.info.rang} size={30} /> : <span aria-hidden="true" style={{ width: 26, height: 26, margin: 2, borderRadius: '50%', border: '2px dashed var(--muted)' }} />}
                  <span className="stup" style={{ gap: 0, minWidth: 0 }}>
                    <span>{naziv}</span>
                    <span className="sporedno" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r && v ? v.naziv : v ? `Try ${v.naziv}` : 'No standard yet'}</span>
                  </span>
                  <span className="stup" style={{ gap: 0, alignItems: 'flex-end' }}>
                    <span className="broj" style={{ fontSize: 16, color: r ? BOJA_RANGA[r.info.rang] : 'var(--text2)' }}>{r?.info.naziv ?? 'No rank'}</span>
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

const RAZDOBLJA = { ovaj: 'This week', prosli: 'Last week', mjesec: 'Month' } as const;
type Razdoblje = keyof typeof RAZDOBLJA;
const U_RAZDOBLJU: Record<Razdoblje, string> = { ovaj: 'this week', prosli: 'last week', mjesec: 'in the last 30 days' };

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
        <div className="segmenti" role="group" aria-label="Period">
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
              <span className="sporedno mali tablicni">{br(Math.round((vrijednosti[odabran] ?? 0) * 2) / 2)} sets · target {preporukaSerija(odabran).join('–')}/week</span>
            </div>
            {doprinosi.length === 0
              ? <span className="sporedno mali">Nothing for this muscle {U_RAZDOBLJU[razdoblje]}.</span>
              : doprinosi.slice(0, 6).map((d) => (
                <div key={d.vjezba.id} className="red razmak" style={{ fontSize: 14 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.vjezba.naziv}</span>
                  <span className="sporedno tablicni" style={{ flex: 'none' }}>{br(d.serije)} {d.glavni ? '' : '(helping)'}</span>
                </div>
              ))}
          </div>
        ) : (
          <span className="sporedno mali">
            {ukupno ? `Tap a muscle to see what worked it. The main muscle counts 1 set, a helping muscle half.${dana === 30 ? ' Month is the last 30 days; colours show the weekly average.' : ''}` : razdoblje === 'ovaj' ? 'No working sets this week yet.' : `No working sets ${U_RAZDOBLJU[razdoblje]}.`}
            {razdoblje === 'ovaj' && ' The week starts again every Monday.'}
          </span>
        )}
      </section>
      {SKUPINE_MISICA.map((g) => (
        <section key={g.naziv} className="kartica" style={{ gap: 12 }}>
          <div className="red razmak">
            <h3>{g.naziv}</h3>
            <span className="sporedno">sets{dana === 7 ? '' : ' a week'} · target</span>
          </div>
          {g.misici.map(([m, naziv]) => {
            const n = vrijednosti[m] ?? 0;
            const tjedno = (n * 7) / dana;
            const [ciljOd, ciljDo] = preporukaSerija(m);
            const stanje = stanjeVolumena(m, tjedno);
            return (
              <div key={m} className="stup" style={{ gap: 4 }}>
                <div className="red razmak" style={{ fontSize: 16 }}>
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

const PRIMJER: Record<string, string> = { noge: 'squats or goblet squats', kuk: 'deadlifts or Romanian deadlifts', potisak: 'bench or dumbbell press', iznad: 'overhead press', vuca: 'pull-ups or rows', trup: 'a plank' };

function Snaga() {
  const { p, pr } = useStanje();
  const u = pr.ukupno;
  const slaba = pr.najslabija;
  const vSlaba = slaba ? p.vjezbe.get(slaba.vjezbaId) : undefined;
  const fali = slaba && vSlaba ? kolikoFali(slaba, vSlaba, p.profil, pr.kilaza) : null;
  const [izlog, setIzlog] = useState(false);
  const padovi = useMemo(() => padoviRanga(serijeGotovih(p), p.vjezbe, p.profil, pr.kilaza), [p, pr.kilaza]);
  return (
    <>
      {izlog && u && (
        <IzlogRanga u={u} onZatvori={() => setIzlog(false)}
          kategorije={RANG_KATEGORIJE.flatMap((k) => (pr.kategorije[k] ? [[KATEGORIJE_NAZIVI[k], pr.kategorije[k]!.info] as [string, RangInfo]] : []))}
          sljedece={fali ? `${KATEGORIJE_NAZIVI[slaba!.kategorija]} to ${fali.cilj}. ${fali.tekst}` : null} />
      )}
      <section className="kartica ploca red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {u ? (
          <button type="button" className="grb-gumb" aria-label={`${u.naziv}: show your overall rank up close`} onClick={() => setIzlog(true)}>
            <RankIcon rang={u.rang} size={60} stupanj={u.stupanj} />
          </button>
        ) : <span style={{ color: 'var(--muted)' }}><Ikona ime="rang" velicina={44} /></span>}
        <div className="stup" style={{ flex: 1, gap: 8 }}>
          <span className="sporedno mali">Strength rank: how strong you are</span>
          <span className="broj velik" style={{ color: u ? BOJA_RANGA[u.rang] : 'var(--text2)' }}>{u?.naziv ?? 'No rank yet'}</span>
          {u ? (
            <>
              <div className="traka"><span style={{ width: `${u.napredak * 100}%`, background: ISPUNA_RANGA[u.rang] }} /></div>
              <span className="sporedno mali">{sljedeciNaziv(u) ? `${sljedeciNaziv(u)} is next` : 'The top of the top'}</span>
            </>
          ) : <span className="sporedno mali">{pr.kilaza ? 'Your overall rank shows up once you have results in at least three groups.' : 'Enter your bodyweight on the Body tab.'}</span>}
        </div>
      </section>

      <section className="kartica" style={{ padding: '8px 20px' }}>
        <ul className="popis">
          {RANG_KATEGORIJE.map((k) => {
            const r = pr.kategorije[k];
            const najslabija = slaba?.kategorija === k;
            const pad = padovi.find((x) => x.kategorija === k);
            const red = { display: 'grid', gridTemplateColumns: 'clamp(66px, 23vw, 96px) minmax(16px, 1fr) 28px 92px', alignItems: 'center', gap: 'clamp(4px, 2vw, 8px)', minHeight: najslabija || pad ? 56 : 48 } as const;
            const naziv = (
              <span className="stup" style={{ gap: 0 }}>
                <span>{KATEGORIJE_NAZIVI[k]}</span>
                {najslabija && <span className="mali" style={{ fontWeight: 600, color: 'var(--reward)' }}>Weakest</span>}
              </span>
            );
            return (
              <li key={k}>
                {r ? (
                  <Link to={`/vjezba/${r.vjezbaId}`} style={red}>
                    {naziv}
                    <div className="traka"><span style={{ width: `${r.info.napredak * 100}%`, background: ISPUNA_RANGA[r.info.rang] }} /></div>
                    <RankIcon rang={r.info.rang} size={28} />
                    <span className="stup" style={{ gap: 0 }}>
                      <span style={{ fontWeight: 600, whiteSpace: 'nowrap', color: BOJA_RANGA[r.info.rang] }}>{r.info.naziv}</span>
                      {pad && <span className="mali" style={{ fontWeight: 600, color: 'var(--danger)' }}>Drops {kratkiDatum(pad.dan)}</span>}
                    </span>
                  </Link>
                ) : (
                  <div style={red}>
                    {naziv}
                    <span className="sporedno mali" style={{ gridColumn: 'span 3' }}>Do {PRIMJER[k]}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {fali && (
        <section className="kartica">
          <span className="oznaka">Fastest way up</span>
          <h2>{KATEGORIJE_NAZIVI[slaba!.kategorija]} to {fali.cilj}</h2>
          <p>{fali.tekst}</p>
        </section>
      )}
      <GrafRanga />
      <GodisnjiTrofej />
      <p className="sporedno mali">Rank uses your best result in the last 12 weeks, divided by your bodyweight{pr.dob > 40 ? ' and adjusted for age' : ''}. Warm-up sets and sets over 10 reps don't count.</p>
    </>
  );
}

function Zvijezde({ n }: { n: number }) {
  return (
    <span className="red" style={{ gap: 4, color: 'var(--gold-fill)' }} role="img" aria-label={`${n} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <svg key={i} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8z" fill={i < n ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={i < n ? 0 : 1.5} style={{ color: i < n ? undefined : 'var(--muted)' }} />
        </svg>
      ))}
    </span>
  );
}

/** This year of training against what's solid and brutal for it. When the year is over it becomes a badge for good. */
function GodisnjiTrofej() {
  const { p, pr } = useStanje();
  const godina = Math.floor(pr.staz / 12) + 1;
  const tr = trofej(godinaTrofeja(pr.staz), pr.kontekstZnacki.najbolje, pr.kilaza, p.profil.spol);
  const sakrij = p.profil.sakrijKilazu;
  return (
      <section className="kartica">
        <div className="red razmak">
          <span className="oznaka nagrada">Yearly trophy · year {godina}</span>
          <Zvijezde n={tr.zvjezdice} />
        </div>
        <span style={{ fontWeight: 600 }}>{tr.zvjezdice ? OPIS_ZVJEZDICA[tr.zvjezdice] : 'No stars yet'}</span>
        <table className="trofej">
          <thead><tr><th scope="col"><span className="sr">Lift</span></th><th scope="col">Now</th><th scope="col">Solid</th><th scope="col">Brutal</th></tr></thead>
          <tbody>
            {TROFEJ_VJEZBE.map((l) => {
              const v = pr.kontekstZnacki.najbolje[l];
              const [s, b] = tr.ciljevi[l];
              const zgib = l === 'pullups';
              // Targets are multiples of bodyweight: in kilos when it is known and not hidden, otherwise as the multiple.
              const jed = (n: number) => {
                if (zgib) return `${Math.round(n)}`;
                if (!pr.kilaza) return `${br(n, 2)}×`;
                return sakrij ? `${br(n / pr.kilaza, 2)}×` : tezina(n, null, 0);
              };
              const sol = tr.solidno.includes(l);
              const bru = tr.brutalno.includes(l);
              return (
                <tr key={l}>
                  <td>{TROFEJ_NAZIVI[l]}</td>
                  <td style={{ fontWeight: 600 }}>{v !== undefined ? (zgib ? Math.round(v) : tezina(v, null, 0)) : '–'}</td>
                  <td style={{ color: sol ? 'var(--text)' : 'var(--text2)', fontWeight: sol ? 700 : 400 }}>{sol && '✓ '}{jed(s)}</td>
                  <td style={{ color: bru ? 'var(--reward)' : 'var(--text2)', fontWeight: bru ? 600 : 400 }}>{bru && '✓ '}{jed(b)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <span className="sporedno mali">In {mn(Math.max(1, Math.ceil(12 * godina - pr.staz)), 'month')} of training it becomes your Year {godina} badge, with the stars you have then. It uses your best estimated 1RM so far, and pull-ups in reps.</span>
      </section>
  );
}

/** The step above this one, as in "Elite II"; null at the very top. */
function sljedeciNaziv(u: RangInfo): string | null {
  const korak = Math.floor(u.bodovi) + 1;
  return korak < NAJVISE_BODOVA ? rangIzBodova(korak).naziv : null;
}

/** The overall rank up close: how far the next step is, where it sits among the seven, and the groups it is made of. */
function IzlogRanga({ u, kategorije, sljedece, onZatvori }: {
  u: RangInfo; kategorije: [string, RangInfo][]; sljedece: string | null; onZatvori: () => void;
}) {
  const t = RANGOVI.indexOf(u.rang);
  const iduci = sljedeciNaziv(u);
  return (
    <Izlog sjaj={SJAJ_RANGA[u.rang]} oznaka={`Overall strength rank: ${u.naziv}`} onZatvori={onZatvori}
      grb={<RankIcon rang={u.rang} size={210} stupanj={u.stupanj} ziv klik="vrti" />}>
      <span className="stup" style={{ alignItems: 'center', gap: 4 }}>
        <h2 className="izlog-ime">{u.naziv}</h2>
        <span className="izlog-opis">Overall strength rank · rank {t + 1} of {RANGOVI.length}</span>
      </span>

      <div className="izlog-kartica">
        <div className="red razmak">
          <strong>{u.naziv}</strong>
          {iduci && <strong style={{ color: SJAJ_RANGA[RANGOVI[Math.floor((Math.floor(u.bodovi) + 1) / 3)]] }}>{iduci}</strong>}
        </div>
        <div className="traka"><span style={{ width: `${u.napredak * 100}%`, background: SJAJ_RANGA[u.rang] }} /></div>
        <span className="sporedno mali">{iduci ? 'Each rank has three steps, from III up to I.' : 'The top of the top.'}</span>
      </div>

      <div className="izlog-kartica">
        <div className="ljestvica-rangova">
          {RANGOVI.map((r) => <RankIcon key={r} rang={r} size={32} odabran={r === u.rang} />)}
        </div>
        <div className="traka" aria-label={`Rank ${t + 1} of ${RANGOVI.length}`}>
          <span style={{ width: `${(u.bodovi / NAJVISE_BODOVA) * 100}%`, background: `linear-gradient(90deg, ${SJAJ_RANGA.bronze}, ${SJAJ_RANGA[u.rang]})` }} />
        </div>
      </div>

      {kategorije.length > 0 && (
        <div className="izlog-kartica">
          <span className="sporedno mali">Your overall rank is the average of these</span>
          {kategorije.map(([naziv, info]) => (
            <div key={naziv} className="izlog-red">
              <RankIcon rang={info.rang} size={24} />
              <span>{naziv}</span>
              <span style={{ fontWeight: 600, color: SJAJ_RANGA[info.rang], whiteSpace: 'nowrap' }}>{info.naziv}</span>
            </div>
          ))}
        </div>
      )}

      {sljedece && (
        <div className="izlog-kartica">
          <span className="oznaka" style={{ color: 'var(--sjaj)' }}>Fastest way up</span>
          <span style={{ fontSize: 16 }}>{sljedece}</span>
        </div>
      )}
    </Izlog>
  );
}

function Kondicija() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const [tip, setTip] = useState<TipTesta>('5km');
  const [vrijednost, setVrijednost] = useState('');
  const [sprema, setSprema] = useState(false);
  const k = pr.kondicija;
  const broj = tip === 'sklekovi' ? parseBroj(vrijednost) : parseVrijeme(vrijednost);
  const greska = provjeriTest(tip, broj);
  const zadnji = [...p.testovi].reverse().slice(0, 5);
  const prikaz = (t: Pick<Test, 'tip' | 'vrijednost'>) => (t.tip === 'sklekovi' ? String(t.vrijednost) : formatVrijeme(t.vrijednost));
  const prazno = p.testovi.length === 0;
  return (
    <>
      {prazno ? (
        <section className="kartica poziv">
          <Ikona ime="trcanje" velicina={44} />
          <h2>How fit are you?</h2>
          <span className="sporedno">Run a mile or 5 km, or do as many push-ups as you can. Each result gets a rank, and a test earns 50 XP, at most once a week.</span>
          <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>Add test</button>
        </section>
      ) : (<>
      <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <span style={{ color: k.ukupno ? BOJA_RANGA[k.ukupno.rang] : 'var(--muted)', display: 'flex' }}><Ikona ime="trcanje" velicina={36} /></span>
        <div className="stup" style={{ gap: 4 }}>
          <span className="sporedno mali">Conditioning rank</span>
          <span className="broj" style={{ fontSize: 20, color: k.ukupno ? BOJA_RANGA[k.ukupno.rang] : 'var(--text2)' }}>{k.ukupno?.naziv ?? 'No test yet'}</span>
          <span className="sporedno mali">Test every 6 to 8 weeks. A test earns 50 XP, at most once a week.</span>
        </div>
      </section>
      <section className="kartica" style={{ padding: '8px 20px' }}>
        <ul className="popis">
          {(['milja', '5km', 'sklekovi'] as TipTesta[]).map((t) => {
            const r = k.testovi[t];
            return (
              <li key={t} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', alignItems: 'center', gap: 12, minHeight: 50 }}>
                <span>{TEST_NAZIVI[t]}</span>
                <span className="tablicni">{r ? prikaz({ tip: t, vrijednost: r.vrijednost }) : '–'}</span>
                {r ? <span className="red" style={{ justifyContent: 'flex-end', gap: 8, fontWeight: 600, color: BOJA_RANGA[r.info.rang] }}><RankIcon rang={r.info.rang} size={26} />{r.info.naziv}</span> : <span className="sporedno mali" style={{ textAlign: 'right' }}>not tested</span>}
              </li>
            );
          })}
        </ul>
      </section>
      <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>Add test</button>
      </>)}
      {zadnji.length > 0 && (
        <section className="kartica" style={{ gap: 0 }}>
          <span className="oznaka">Recent tests</span>
          <ul className="popis">
            {zadnji.map((t) => (
              <li key={t.id} className="red razmak" style={{ minHeight: 48 }}>
                <span>{TEST_NAZIVI[t.tip]}</span>
                <span className="red" style={{ gap: 4 }}>
                  <span className="sporedno">{prikaz(t)} · {formatDatum(new Date(t.datum))}</span>
                  <button type="button" className="ikona-gumb tihi" aria-label={`Delete test ${TEST_NAZIVI[t.tip]} from ${formatDatum(new Date(t.datum))}`} onClick={async () => { if (await pitaj({ naslov: 'Delete this test?', da: 'Delete', opasno: true })) await obrisiTest(t); }}><Ikona ime="kanta" velicina={18} /></button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {otvoreno && (
        <Sheet naslov="Add test" onZatvori={() => setOtvoreno(false)}>
          <div className="segmenti" role="tablist">
            {(['milja', '5km', 'sklekovi'] as TipTesta[]).map((t) => <button key={t} type="button" role="tab" aria-selected={tip === t} onClick={() => { setTip(t); setVrijednost(''); }}>{t === 'milja' ? 'Mile' : t === '5km' ? '5 km' : 'Push-ups'}</button>)}
          </div>
          <p className="sporedno">{tip === 'sklekovi' ? 'Full push-ups, chest down to a fist from the floor, no rest. Count how many you do.' : 'Enter the time from your watch, Strava or the treadmill: minutes:seconds (25:40) or just minutes (25).'}</p>
          <label className="unos"><span>{tip === 'sklekovi' ? 'Reps' : 'Time'}</span>
            <input autoComplete="off" inputMode={tip === 'sklekovi' ? 'numeric' : 'text'} value={vrijednost} onChange={(e) => setVrijednost(e.target.value.replace(tip === 'sklekovi' ? /\D/g : /[^0-9:]/g, '').slice(0, 8))} placeholder={tip === 'sklekovi' ? '30' : tip === 'milja' ? '7:30' : '25:40'} />
          </label>
          {vrijednost && greska && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{greska}</p>}
          <button type="button" className="gumb glavni" disabled={!!greska || sprema} onClick={async () => {
            setSprema(true);
            await dodajTest({ datum: new Date().toISOString(), tip, vrijednost: broj! });
            setSprema(false);
            setOtvoreno(false);
            setVrijednost('');
          }}>Save test</button>
        </Sheet>
      )}
    </>
  );
}

/** Measurement fields with the range a real value falls in (bodyweight in kilos); anything outside is a typo. */
const POLJA = [
  ['kg', 'Bodyweight', 30, 250],
  ['struk', 'Waist (cm)', 40, 200],
  ['vrat', 'Neck (cm)', 20, 70],
  ['bokovi', 'Hips (cm)', 50, 200]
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
  const opisMjerenja = (m: Mjerenje) => [m.kg && (sakrij ? `••• ${jed}` : tezina(m.kg, null, 1)), m.struk && `waist ${br(m.struk)}`, m.vrat && `neck ${br(m.vrat)}`, m.bokovi && `hips ${br(m.bokovi)}`].filter(Boolean).join(' · ');

  return (
    <>
      <section className="kartica">
        <span className="sporedno mali">Bodyweight · 7-day average</span>
        <div className="red" style={{ alignItems: 'baseline', gap: 12 }}>
          <span className="broj velik">{pr.kilaza ? (sakrij ? '•••' : tezina(pr.kilaza, null, 1)) : '–'}</span>
          {promjena !== null && Math.abs(promjena) >= 0.05 && !sakrij && <span className="sporedno">{promjena < 0 ? '−' : '+'}{tezina(Math.abs(promjena), null, 1)} since {formatDatum(new Date(prijeMjesec!.datum))}</span>}
        </div>
        {tezine.length > 1 && !sakrij && <Graf tocke={tezine.map((t) => ({ ...t, vrijednost: izKg(t.vrijednost, jed) }))} jedinica={jed} oznaka="Bodyweight over time" />}
      </section>
      {/* Nothing measured yet: one thing to do instead of three cards of dashes. */}
      {!struk && !vrat ? (
        <section className="kartica poziv">
          <Ikona ime="metar" velicina={44} />
          <h2>Measure your waist and neck</h2>
          <span className="sporedno">You get your waist to height ratio and a body fat estimate, and see them change.</span>
          <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>Add measurement</button>
        </section>
      ) : (<>
      <div className="mreza2">
        <section className="kartica uska">
          <span className="sporedno mali">Waist</span>
          <span className="broj" style={{ fontSize: 20 }}>{struk ? `${br(struk)} cm` : '–'}</span>
          <span className="sporedno mali">{struk && prviStruk && prviStruk !== struk ? `${prviStruk > struk ? '−' : '+'}${br(Math.abs(prviStruk - struk))} cm since your first measurement` : 'Measure once a week'}</span>
        </section>
        <section className="kartica uska">
          <span className="sporedno mali">Waist / height</span>
          <span className="broj" style={{ fontSize: 20, color: omjer === null ? undefined : omjer < 0.5 ? 'var(--emerald)' : 'var(--reward)' }}>{omjer ? br(omjer, 2) : '–'}</span>
          <span className="sporedno mali">{omjer ? opisOmjera(omjer) : 'Goal: under 0.50'}</span>
        </section>
      </div>
      <section className="kartica">
        <span className="sporedno mali">Body fat estimate from waist, neck and height{p.profil.spol === 'z' ? ' (and hips)' : ''}</span>
        <span className="broj" style={{ fontSize: 20 }}>{mast ? `${br(mast, 0)}%` : '–'}</span>
        {!mast && <span className="sporedno mali">Enter waist and neck{p.profil.spol === 'z' ? ' and hips' : ''} for an estimate. It's rough, but good for a trend.</span>}
      </section>
      <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>Add measurement</button>
      </>)}
      {zadnja.length > 0 && (
        <section className="kartica" style={{ gap: 0 }}>
          <span className="oznaka">Recent measurements</span>
          <ul className="popis">
            {zadnja.map((m) => (
              <li key={m.id} className="red razmak" style={{ minHeight: 48 }}>
                <span className="stup" style={{ gap: 0 }}><span>{opisMjerenja(m)}</span><span className="sporedno mali">{formatDatum(new Date(m.datum))}</span></span>
                <button type="button" className="ikona-gumb tihi" aria-label={`Delete measurement from ${formatDatum(new Date(m.datum))}`} onClick={async () => { if (await pitaj({ naslov: 'Delete this measurement?', da: 'Delete', opasno: true })) await obrisiMjerenje(m); }}><Ikona ime="kanta" velicina={18} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {otvoreno && (
        <Sheet naslov="New measurement" onZatvori={() => setOtvoreno(false)}>
          <p className="sporedno">Fill in what you have. Waist: halfway between your lowest rib and the top of your hip bone. Weight: in the morning, 2 to 3 times a week.</p>
          <div className="mreza2">
            {polja.map(([k, naziv]) => (
              <label key={k} className="unos"><span>{naziv}</span><input autoComplete="off" inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5) })} /></label>
            ))}
          </div>
          {krivo && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>Check: {krivo[1].toLowerCase()} must be between {krivo[2]} and {krivo[3]}.</p>}
          <button type="button" className="gumb glavni" disabled={!!krivo || sprema || polja.every(([k]) => !f[k])} onClick={async () => {
            setSprema(true);
            await dodajMjerenje({ datum: new Date().toISOString(), kg: procitajTezinu(parseBroj(f.kg), jed), struk: parseBroj(f.struk), vrat: parseBroj(f.vrat), bokovi: parseBroj(f.bokovi) });
            setSprema(false);
            setF(PRAZNA_POLJA);
            setOtvoreno(false);
          }}>Save</button>
        </Sheet>
      )}
    </>
  );
}

export function Napredak() {
  const [kartica, setKartica] = useState<'snaga' | 'misici' | 'kondicija' | 'tijelo'>('snaga');
  return (
    <main className="ekran">
      <h1>Progress</h1>
      <div className="segmenti" role="tablist" aria-label="Progress type">
        <button type="button" role="tab" aria-selected={kartica === 'snaga'} onClick={() => setKartica('snaga')}>Strength</button>
        <button type="button" role="tab" aria-selected={kartica === 'misici'} onClick={() => setKartica('misici')}>Muscles</button>
        <button type="button" role="tab" aria-selected={kartica === 'kondicija'} onClick={() => setKartica('kondicija')}>Cardio</button>
        <button type="button" role="tab" aria-selected={kartica === 'tijelo'} onClick={() => setKartica('tijelo')}>Body</button>
      </div>
      {kartica === 'snaga' && <Snaga />}
      {kartica === 'misici' && <Misici />}
      {kartica === 'kondicija' && <Kondicija />}
      {kartica === 'tijelo' && <Tijelo />}
    </main>
  );
}
