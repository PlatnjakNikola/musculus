import { ImeVjezbe } from '../components/ImeVjezbe';
import { RangNakonTreninga } from '../components/RangLige';
import { rangLige } from '../lib/rangLiga';
import { ulazRanga } from '../stanje';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { kratkiDatum } from '../lib/vrijeme';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { OtkrivanjeLige, OtkrivanjeRanga } from '../components/OtkrivanjeRanga';
import { PrijelazLige } from '../components/PrijelazLige';
import { Medalja } from '../components/Medalja';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { SJedinicom } from '../components/SJedinicom';
import { DodajSliku, SlikaTreninga } from '../components/SlikaTreninga';
import { OtkrivanjeZnacke } from '../components/OtkrivanjeZnacke';
import { Ucitavanje } from '../components/Ucitavanje';
import { LigaCeka } from '../components/Zakljucano';
import { KATEGORIJE_NAZIVI, NAZIV_MISICA } from '../data/vjezbe';
import { useJosUcitava, useOtvoreno, useStanje } from '../kontekst';
import { kolikoFali, rangoviKategorija, rekordiUTreningu, ukupniRang, type Rekord } from '../lib/analiza';
import { br, imeIOprema, mn, opisSerije, trajanje } from '../lib/format';
import { tezina } from '../lib/jedinice';
import type { PodaciKartice } from '../lib/kartica';
import { rangoviMisica } from '../lib/misicniRang';
import { LIGA_VIDJENA, ligaVidjena, TRENINGA_ZA_LIGU } from '../lib/otvoreno';
import { posteniBodovi, radZa } from '../lib/rad';
import type { RangInfo } from '../lib/rang';
import { nadjiZnacku, razinaZnacke, zaBrojTreninga, type Znacka } from '../lib/znacke';
import { pripremiZvuk, zvukXp } from '../lib/zvuk';
import { useSlika } from '../lib/slike';
import { useRacun } from '../lib/racun';
import { RAD, XP } from '../lib/xp';
import type { Misic, RangKategorija, Vjezba } from '../types';
import { prevedi, rijec } from '../lib/jezik';

const OPIS_XP: Record<string, string> = {
  trening: prevedi('Plan workout'), dodatni: prevedi('Extra workout'), zagrijavanje: prevedi('Warm-up and joints'), trup: prevedi('Core block'), oporavak: prevedi('Recovery'),
  rekord: prevedi('New PR'), tjedni_cilj: prevedi('Weekly goal reached'), rad: prevedi('Work')
};

interface Pomak { naziv: string; prije: RangInfo | null; poslije: RangInfo; kategorija?: RangKategorija }
interface Korak { naziv: string; gotovo: boolean; detalj?: string }

/**
 * The rank the full-screen reveal shows: overall first, then the best category, then a muscle that reached a new rank
 * (a first rank for a muscle doesn't count, it comes with almost every new exercise).
 */
function glavni(z: { ukupniPomak: Pomak | null; pomaci: Pomak[]; misici: Pomak[] }): Pomak | undefined {
  const najbolji = (l: Pomak[]) => [...l].sort((a, b) => b.poslije.bodovi - a.poslije.bodovi)[0];
  return z.ukupniPomak ?? najbolji(z.pomaci) ?? najbolji(z.misici.filter((m) => m.prije));
}

const RED_RAZINA = ['bronca', 'srebro', 'zlato', 'dijamant'];

/** Seconds between two steps of the checklist ticking off. */
const KORAK_S = 0.1;

/** Counts up to the target from a third of it (a zero would read as nothing earned), after a delay. */
function useBrojac(cilj: number, kasni: number, trajanje: number): number {
  const [vrijednost, setVrijednost] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setVrijednost(cilj); return; }
    let okvir = 0;
    const pocetak = performance.now() + kasni;
    const korak = (sad: number) => {
      const t = Math.min(1, Math.max(0, (sad - pocetak) / trajanje));
      setVrijednost(Math.round(cilj * (1 - 0.65 * Math.pow(1 - t, 3))));
      if (t < 1) okvir = requestAnimationFrame(korak);
    };
    okvir = requestAnimationFrame(korak);
    return () => cancelAnimationFrame(okvir);
  }, [cilj, kasni, trajanje]);
  return vrijednost || Math.round(cilj * 0.35);
}

export function Kraj() {
  const { id } = useParams();
  const { p, pr } = useStanje();
  const josUcitava = useJosUcitava();
  const t = p.treninzi.find((x) => x.id === Number(id));
  const slika = useSlika(t);
  const kljuc = `rang-prikazan-${id}`;
  // One big reveal a workout, for the biggest thing that happened; everything else is on the summary under it.
  const [overlay, setOverlay] = useState(() => sessionStorage.getItem(kljuc) !== '1');
  const [greskaDijeljenja, setGreskaDijeljenja] = useState(false);

  // Where the ladder stood before this workout, to show what it did: only for the last one finished.
  const rangPrije = useMemo(() => (t && p.treninzi.filter((x) => !x.vrsta).at(-1)?.id === t.id ? rangLige(ulazRanga(p, new Date(), t.id)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t?.id, p.xp.length, p.treninzi.length]);
  const izracun = useMemo(() => {
    if (!t) return null;
    const pocetak = new Date(t.datum);
    const kraj = new Date(t.zavrseno!);
    const prije = p.serije.filter((s) => new Date(s.datum) < pocetak && s.treningId !== t.id);
    const poslije = p.serije.filter((s) => new Date(s.datum) <= kraj || s.treningId === t.id);
    const kPrije = rangoviKategorija(prije, p.vjezbe, p.profil, pr.kilaza, pocetak);
    const kPoslije = rangoviKategorija(poslije, p.vjezbe, p.profil, pr.kilaza, kraj);
    const pomaci: Pomak[] = [];
    for (const k of Object.keys(kPoslije) as RangKategorija[]) {
      const a = kPrije[k]?.info ?? null;
      const b = kPoslije[k]!.info;
      if (!a || Math.floor(b.bodovi) > Math.floor(a.bodovi)) pomaci.push({ naziv: KATEGORIJE_NAZIVI[k], prije: a, poslije: b, kategorija: k });
    }
    const uPrije = ukupniRang(kPrije);
    const uPoslije = ukupniRang(kPoslije);
    const ukupniPomak = uPoslije && (!uPrije || Math.floor(uPoslije.bodovi) > Math.floor(uPrije.bodovi)) ? ({ naziv: prevedi('Overall rank'), prije: uPrije, poslije: uPoslije } as Pomak) : null;
    // Muscles count a new rank (Silver to Gold), not every step inside one, or the list would fill after each workout.
    const mPrije = rangoviMisica(prije, p.vjezbe, p.profil, pr.kilaza, pocetak);
    const mPoslije = rangoviMisica(poslije, p.vjezbe, p.profil, pr.kilaza, kraj);
    const misici: Pomak[] = [];
    for (const m of Object.keys(mPoslije) as Misic[]) {
      const a = mPrije[m]?.info ?? null;
      const b = mPoslije[m]!.info;
      if (!a || b.rang !== a.rang && b.bodovi > a.bodovi) misici.push({ naziv: NAZIV_MISICA[m], prije: a, poslije: b });
    }
    misici.sort((x, y) => y.poslije.bodovi - x.poslije.bodovi);
    // The steps of the workout, ticked off one by one at the top of the summary.
    const radne = p.serije.filter((s) => s.treningId === t.id && !s.zagrijavanje);
    const odradjene = new Set(radne.map((s) => s.vjezbaId));
    const trup = !t.vrsta ? t.vjezbe.filter((x) => p.vjezbe.get(x.vjezbaId)?.kategorija === 'trup') : [];
    const koraci: Korak[] = t.vrsta === 'oporavak' ? [{ naziv: t.danNaziv, gotovo: radne.length > 0, detalj: mn(odradjene.size, 'exercise') }] : [
      { naziv: prevedi('Warm-up'), gotovo: t.zagrijavanje },
      { naziv: prevedi('Joint mobility'), gotovo: t.zglobovi },
      { naziv: t.vrsta === 'trup' ? prevedi('Core') : prevedi('Workout'), gotovo: radne.length > 0, detalj: `${mn(odradjene.size, 'exercise')} · ${mn(radne.length, 'set')}` },
      ...(trup.length ? [{ naziv: prevedi('Core'), gotovo: trup.some((x) => odradjene.has(x.vjezbaId)) }] : []),
      { naziv: prevedi('Stretching'), gotovo: t.istezanje }
    ];
    return {
      rekordi: rekordiUTreningu(t.id!, p.serije, p.vjezbe, pr.kilaza),
      rad: radZa(t, p.serije, p.vjezbe),
      pomaci,
      ukupniPomak,
      misici,
      kPoslije,
      xp: p.xp.filter((x) => x.treningId === t.id),
      znacke: p.znacke.filter((z) => z.treningId === t.id),
      serije: radne.length,
      odradjeno: odradjene.size,
      koraci,
      minuta: (kraj.getTime() - pocetak.getTime()) / 60000
    };
  }, [t, p, pr.kilaza]);

  const ukupnoXp = izracun?.xp.reduce((a, x) => a + x.xp, 0) ?? 0;
  /** When the points start counting, in ms: they land as the league's bar under them moves. */
  const pocetak = 300;
  // Hooks run on every render, so the counters start here and simply wait behind the overlays.
  const novaLiga = !!rangPrije && pr.rangLige.sezona.broj === rangPrije.sezona.broj && pr.rangLige.liga > rangPrije.liga;
  // The workout that opens the league: its first crest is the biggest thing of the day, and it happens once.
  const otvoreno = useOtvoreno();
  const otvaraLigu = !!rangPrije && otvoreno.treninga === TRENINGA_ZA_LIGU && !ligaVidjena();
  const noveZnacke = (izracun?.znacke ?? []).map((z) => nadjiZnacku(z.id)).filter((z) => !!z);
  const velika: 'liga' | 'otvorenje' | 'rang' | 'znacka' | null = novaLiga ? 'liga' : otvaraLigu ? 'otvorenje' : izracun && glavni(izracun) ? 'rang' : noveZnacke.length ? 'znacka' : null;
  const naSazetku = !overlay || !velika;
  const brojXp = useBrojac(naSazetku ? ukupnoXp : 0, pocetak, 800);
  useEffect(() => {
    if (!naSazetku || !izracun) return;
    // A tick for each thing that earned points, rising in pitch while the total counts up.
    const satovi = izracun.xp.map((_, i) => setTimeout(() => zvukXp(i), pocetak + 100 + i * 120));
    return () => satovi.forEach(clearTimeout);
  }, [naSazetku, izracun]);

  if (!t || !izracun) return josUcitava ? <Ucitavanje /> : <Navigate to="/" replace />;
  const { rekordi, pomaci, ukupniPomak, misici, xp, serije, odradjeno, koraci, minuta, kPoslije, rad } = izracun;
  const glavniPomak = glavni(izracun);
  const prviRekord = rekordi[0];
  const vRekorda = prviRekord ? p.vjezbe.get(prviRekord.vjezbaId) : undefined;
  const rekord = prviRekord && vRekorda && <RekordHeroj r={prviRekord} v={vRekorda} />;

  const kartica: PodaciKartice | null = glavniPomak
    ? { rang: glavniPomak.poslije.rang, naslov: glavniPomak.poslije.naziv, podnaslov: glavniPomak.naziv, detalj: vRekorda ? `${vRekorda.naziv} ${opisSerije(prviRekord.serija, vRekorda)}` : t.danNaziv }
    : prviRekord && vRekorda
      ? { naslov: opisSerije(prviRekord.serija, vRekorda), podnaslov: vRekorda.naziv, detalj: vRekorda.tip === 'kg' ? prevedi('estimated 1RM {0}', tezina(prviRekord.novo, vRekorda, 1)) : prevedi('new personal record') }
      : null;

  async function podijeli(k: PodaciKartice) {
    setGreskaDijeljenja(false);
    try {
      // The share card pulls in react-dom/server, so it loads only when someone taps Share.
      await (await import('../lib/kartica')).podijeli(k);
    } catch {
      setGreskaDijeljenja(true);
    }
  }

  function zatvoriOverlay() {
    pripremiZvuk();
    sessionStorage.setItem(kljuc, '1');
    setOverlay(false);
  }

  const opisNove = (z: Znacka) => (zaBrojTreninga(z.id) ? `${kratkiDatum(new Date(t.datum))}, ${t.danNaziv}` : z.opis);

  if (overlay && (velika === 'liga' || velika === 'otvorenje')) {
    // Seen here, so the League tab doesn't play its own promotion again.
    const zatvoriLigu = () => {
      try { localStorage.setItem(LIGA_VIDJENA, JSON.stringify({ sezona: pr.rangLige.sezona.broj, liga: pr.rangLige.liga })); } catch { /* private mode */ }
      zatvoriOverlay();
    };
    return velika === 'liga' ? <PrijelazLige prije={rangPrije!} poslije={pr.rangLige} onZatvori={zatvoriLigu} /> : <OtkrivanjeLige liga={pr.rangLige.liga} onZatvori={zatvoriLigu} />;
  }

  if (overlay && velika === 'rang' && glavniPomak) {
    const sljedeciKat = glavniPomak.kategorija ? kPoslije[glavniPomak.kategorija] : undefined;
    const vKat = sljedeciKat ? p.vjezbe.get(sljedeciKat.vjezbaId) : undefined;
    const fali = sljedeciKat && vKat ? kolikoFali(sljedeciKat, vKat, p.profil, pr.kilaza) : null;
    return (
      <OtkrivanjeRanga naziv={glavniPomak.naziv} prije={glavniPomak.prije} poslije={glavniPomak.poslije} fali={fali}
        onZatvori={zatvoriOverlay} onPodijeli={kartica ? () => podijeli(kartica) : undefined} greskaDijeljenja={greskaDijeljenja} />
    );
  }

  if (overlay && velika === 'znacka') {
    const najrjedja = [...noveZnacke].sort((a, b) => RED_RAZINA.indexOf(razinaZnacke(b.id)) - RED_RAZINA.indexOf(razinaZnacke(a.id)))[0];
    return <OtkrivanjeZnacke z={najrjedja} opis={opisNove(najrjedja)} onDalje={zatvoriOverlay} />;
  }

  const danZavrsetka = new Date(t.zavrseno!).toDateString();
  const xpTogDana = p.xp.filter((x) => x.treningId !== undefined && x.treningId !== t.id && x.tip !== 'tjedni_cilj' && new Date(x.datum).toDateString() === danZavrsetka).reduce((a, x) => a + x.xp, 0);
  const bezBodova = serije === 0 ? prevedi('No points: there are no working sets.')
    : !t.vrsta && minuta < XP.minMinuta ? prevedi('No points: under {0} minutes. The sets still count for ranks and PRs.', XP.minMinuta)
      : xpTogDana >= (posteniBodovi(t.datum) ? RAD : XP).dnevniMax ? prevedi('No points: the daily max was already reached.')
        : t.vrsta ? prevedi('No points: this earns them once a day.')
          : prevedi('No points: stretching and mobility don\'t earn any on their own.');
  return (
    <main className="ekran bez-nav">
      <div className="stup" style={{ gap: 4, marginBottom: 4 }}>
        <h1>{prevedi('Workout done')}</h1>
        <span className="sporedno">{t.danNaziv}</span>
      </div>

      {/* What you just did, first: the best record of the day when there is one, the time and the sets, what they earned, and the ticks last. */}
      {slika ? <SlikaTreninga t={t} slika={slika}>{rekord}</SlikaTreninga> : rekord}
      <dl className={`brojke${prviRekord ? ' male' : ''}`}>
        <div><dd>{trajanje(minuta)}</dd><dt>{prevedi('time')}</dt></div>
        <div><dd>{serije}</dd><dt>{serije === 1 ? prevedi('working set') : prevedi('working sets')}</dt></div>
        <div><dd>{odradjeno}</dd><dt>{rijec(odradjeno, 'exercise')}</dt></div>
      </dl>
      {slika === null && <DodajSliku t={t} okvir />}

      {rekordi.length > 1 && (
        <section className="kartica" style={{ gap: 0 }}>
          <h2>{rekordi.length === 2 ? prevedi('One more PR') : prevedi('{0} more PRs', rekordi.length - 1)}</h2>
          <ul className="popis jos-rekorda">
            {rekordi.slice(1, 5).map((r) => {
              const v = p.vjezbe.get(r.vjezbaId)!;
              return <li key={r.vjezbaId} className="red razmak"><span className="stup" style={{ gap: 0 }}><span><ImeVjezbe v={v} /></span>{imeIOprema(v)[1] && <span className="sporedno mali">{imeIOprema(v)[1]}</span>}</span><strong>{opisSerije(r.serija, v)}</strong></li>;
            })}
          </ul>
        </section>
      )}

      {(pomaci.length > 0 || ukupniPomak) && (
        <section className="kartica">
          <h2>{prevedi('Rank')}</h2>
          {[...(ukupniPomak ? [ukupniPomak] : []), ...pomaci].map((m) => (
            <div key={m.naziv} className="stup" style={{ gap: 4 }}>
              <span className="sporedno mali">{m.naziv}</span>
              <div className="red" style={{ gap: 8 }}>
                {m.prije && <span className="red sporedno" style={{ gap: 4 }}><span style={{ opacity: 0.55, display: 'flex' }}><RankIcon rang={m.prije.rang} size={22} /></span>{m.prije.naziv}</span>}
                {m.prije && <span style={{ color: 'var(--muted)' }}><Ikona ime="strelica" velicina={16} /></span>}
                <span className="red broj" style={{ gap: 8, color: BOJA_RANGA[m.poslije.rang] }}><span className="pop" style={{ display: 'flex' }}><RankIcon rang={m.poslije.rang} size={30} /></span>{m.poslije.naziv}</span>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="kartica" style={{ gap: 4 }}>
        {rangPrije ? (
          <Link to="/liga" className="poslije-xp bez-crte">{otvoreno.liga ? <RangNakonTreninga prije={rangPrije} poslije={pr.rangLige} xp={brojXp} /> : <LigaCeka treninga={otvoreno.treninga} xp={brojXp} />}</Link>
        ) : ukupnoXp > 0 && <strong className="rang-plus">+{brojXp} XP</strong>}
        {xp.length ? (
          <details className="raspis">
            <summary>{prevedi('How the points add up')}<Ikona ime="strelica" velicina={16} /></summary>
            <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, fontSize: '.875rem' }}>
              {xp.map((x) => (
                <li key={x.id} className="red razmak">
                  <span className="sporedno" style={{ fontSize: '.875rem' }}>{x.tip === 'rekord' && rekordi.length > 1 ? prevedi('New PRs ({0})', Math.round(x.xp / XP.rekord)) : x.tip === 'rad' ? prevedi('Work: {0} effective sets', br(rad.efektivne, 1)) : OPIS_XP[x.tip] ?? x.tip}</span>
                  <span className="tablicni" style={{ fontWeight: 600 }}>+{x.xp}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : <p className="sporedno">{bezBodova}</p>}
      </section>

      {misici.length > 0 && (
        <section className="kartica">
          <h2>{misici.length === 1 ? prevedi('Muscle ranked up') : prevedi('Muscles ranked up ({0})', misici.length)}</h2>
          {misici.slice(0, 6).map((m) => (
            <div key={m.naziv} className="red razmak" style={{ gap: 8 }}>
              <span style={{ fontWeight: 600 }}>{m.naziv}</span>
              <span className="red" style={{ gap: 8 }}>
                {m.prije && <span style={{ opacity: 0.55, display: 'flex' }}><RankIcon rang={m.prije.rang} size={22} /></span>}
                {m.prije && <span style={{ color: 'var(--muted)', display: 'flex' }}><Ikona ime="strelica" velicina={16} /></span>}
                <span className="red broj" style={{ gap: 8, color: BOJA_RANGA[m.poslije.rang] }}><span className="pop" style={{ display: 'flex' }}><RankIcon rang={m.poslije.rang} size={30} /></span>{m.poslije.naziv}</span>
              </span>
            </div>
          ))}
          {misici.length > 6 && <Link to="/napredak" className="tekst-gumb" style={{ alignSelf: 'flex-start' }}>{prevedi('All {0} on the muscle map', misici.length)}</Link>}
        </section>
      )}

      {noveZnacke.length > 0 && <NoveZnacke znacke={noveZnacke} opis={opisNove} />}

      <section className="kartica uska" style={{ gap: 0 }}>
        <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 0 }}>
          {koraci.map((k, i) => (
            <li key={k.naziv} className={`red kontrola-red${k.gotovo ? ' da' : ''}`} style={{ '--kasni': `${0.15 + i * KORAK_S}s`, gap: 12, minHeight: 42 } as CSSProperties}>
              <span className="kontrola-krug" aria-hidden="true">
                {k.gotovo && <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} /></svg>}
              </span>
              <span style={{ flex: 1, fontWeight: 600, color: k.gotovo ? undefined : 'var(--text2)' }}>{k.naziv}</span>
              <span className="sporedno mali">{k.gotovo ? k.detalj ?? prevedi('Done') : prevedi('Skipped')}</span>
            </li>
          ))}
        </ul>
      </section>

      <Link to={`/povijest/${t.id}/uredi`} className="tekst-gumb mali" style={{ alignSelf: 'center' }}>{prevedi('Typed something wrong? Fix a set')}</Link>
      <PonudaPrijave liga={otvoreno.liga} />

      {greskaDijeljenja && <p role="alert" className="sporedno">{prevedi('Sharing didn\'t work. Try again.')}</p>}
      <div className="dno" style={{ flexDirection: 'row' }}>
        {kartica && <button type="button" className="gumb" style={{ flex: 1 }} onClick={() => podijeli(kartica)}><Ikona ime="podijeli" velicina={18} />{prevedi('Share')}</button>}
        <Link to="/" replace className="gumb glavni" style={{ flex: 2 }}>{prevedi('Done')}</Link>
      </div>
    </main>
  );
}

/** The record of the day, as big as the screen lets it be, stamped as it was in the workout. */
function RekordHeroj({ r, v }: { r: Rekord; v: Vjezba }) {
  const serija = opisSerije(r.serija, v), oprema = imeIOprema(v)[1];
  const rast = v.tip === 'kg' && r.staro !== null ? tezina(r.novo - r.staro, v, 1) : null;
  return (
    <section className="rekord-heroj" aria-label={prevedi('New PR: {0}, {1}', v.naziv, serija)}>
      <strong><ImeVjezbe v={v} /></strong>
      <span className="heroj-broj" style={{ '--znakova': serija.replace(/ (kg|lbs)\b/, '.').length } as CSSProperties}><SJedinicom tekst={serija} /><span className="pr-pecat" aria-hidden="true">PR</span></span>
      {!rast && oprema && <span className="sporedno">{oprema}</span>}
      {rast && <span className="sporedno">{oprema && `${oprema} · `}{prevedi('Estimated 1RM {0}', tezina(r.novo, v, 1))}{!rast.startsWith('0 ') && <>, <b>{prevedi('up {0}', rast)}</b></>}</span>}
    </section>
  );
}

/** New badges side by side, the tapped one with its name under them. */
function NoveZnacke({ znacke, opis }: { znacke: Znacka[]; opis: (z: Znacka) => string }) {
  const [odabrana, setOdabrana] = useState(0);
  const z = znacke[odabrana] ?? znacke[0];
  return (
    <section className="kartica" style={{ gap: 12 }}>
      <h2>{znacke.length === 1 ? prevedi('New badge') : prevedi('{0} new badges', znacke.length)}</h2>
      <div className="nove-znacke">
        {znacke.map((d, i) => (
          <button key={d.id} type="button" aria-label={d.naziv} aria-pressed={d === z} disabled={znacke.length === 1} onClick={() => setOdabrana(i)}><span className="pop"><Medalja z={d} velicina={56} /></span></button>
        ))}
      </div>
      <div className="stup" style={{ gap: 0 }}><strong>{z.naziv}</strong><span className="sporedno mali">{opis(z)}</span></div>
    </section>
  );
}

const ODBIJENO = 'musculus-ponuda-prijave';

/**
 * Once there is a workout to lose: back it up and join the league. "Not now" is remembered, and sign-in stays in
 * Settings and on the League tab.
 */
function PonudaPrijave({ liga }: { liga: boolean }) {
  const racun = useRacun();
  const [odbijeno, setOdbijeno] = useState(() => {
    try {
      return !!localStorage.getItem(ODBIJENO);
    } catch {
      return true;
    }
  });
  if (racun.email || odbijeno) return null;
  return (
    <section className="kartica" style={{ gap: 12 }}>
      <strong>{prevedi('Your workouts are only on this phone')}</strong>
      <span className="sporedno" style={{ fontSize: '.875rem' }}>{liga ? prevedi('Sign in to back them up and join the standings.') : prevedi('Sign in to back them up.')}</span>
      <PrijavaGumb />
      <button type="button" className="tekst-gumb" style={{ alignSelf: 'center', color: 'var(--text2)' }} onClick={() => {
        try {
          localStorage.setItem(ODBIJENO, '1');
        } catch {
          // Shown again next time; harmless.
        }
        setOdbijeno(true);
      }}>{prevedi('Not now')}</button>
    </section>
  );
}
