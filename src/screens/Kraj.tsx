import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon, SJAJ_RANGA } from '../components/RankIcon';
import { Medalja } from '../components/Medalja';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { OtkrivanjeZnacke } from '../components/OtkrivanjeZnacke';
import { Ucitavanje } from '../components/Ucitavanje';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useJosUcitava, useStanje } from '../kontekst';
import { kolikoFali, rangoviKategorija, rekordiUTreningu, ukupniRang } from '../lib/analiza';
import { br, mn, opisSerije, trajanje } from '../lib/format';
import type { PodaciKartice } from '../lib/kartica';
import type { RangInfo } from '../lib/rang';
import { NAZIV_RAZINE, razinaZnacke, ZNACKE } from '../lib/znacke';
import { pripremiZvuk, zvukXp } from '../lib/zvuk';
import { useRacun } from '../lib/racun';
import type { RangKategorija } from '../types';

const OPIS_XP: Record<string, string> = {
  trening: 'Plan workout', dodatni: 'Extra workout', zagrijavanje: 'Warm-up and joints', trup: 'Core block',
  rekord: 'New PR', tjedni_cilj: 'Weekly goal reached'
};

interface Pomak { naziv: string; prije: RangInfo | null; poslije: RangInfo; kategorija?: RangKategorija }
interface Korak { naziv: string; gotovo: boolean; detalj?: string }

/** Seconds between two steps of the checklist ticking off. */
const KORAK_S = 0.22;

/** Counts from 0 up to the target with an ease-out, starting after a delay; true once it has landed. */
function useBrojac(cilj: number, kasni: number, trajanje = 1200): [number, boolean] {
  const [vrijednost, setVrijednost] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setVrijednost(cilj); return; }
    let okvir = 0;
    const pocetak = performance.now() + kasni;
    const korak = (sad: number) => {
      const t = Math.min(1, Math.max(0, (sad - pocetak) / trajanje));
      setVrijednost(Math.round(cilj * (1 - Math.pow(1 - t, 3))));
      if (t < 1) okvir = requestAnimationFrame(korak);
    };
    okvir = requestAnimationFrame(korak);
    return () => cancelAnimationFrame(okvir);
  }, [cilj, kasni, trajanje]);
  return [vrijednost, vrijednost === cilj];
}

/** Gold dots that float up off the total as it lands. */
const CESTICE = [-30, -12, 6, 22, 40, 58, 76].map((dx, i) => ({ dx, kasni: 1.3 + i * 0.06 }));

export function Kraj() {
  const { id } = useParams();
  const { p, pr } = useStanje();
  const josUcitava = useJosUcitava();
  const t = p.treninzi.find((x) => x.id === Number(id));
  const kljuc = `rang-prikazan-${id}`;
  const [overlay, setOverlay] = useState(() => sessionStorage.getItem(kljuc) !== '1');
  const kljucZnacki = `znacke-prikazane-${id}`;
  const [znackaRedni, setZnackaRedni] = useState(() => (sessionStorage.getItem(kljucZnacki) === '1' ? Infinity : 0));
  const [greskaDijeljenja, setGreskaDijeljenja] = useState(false);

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
    const ukupniPomak = uPoslije && (!uPrije || Math.floor(uPoslije.bodovi) > Math.floor(uPrije.bodovi)) ? ({ naziv: 'Overall rank', prije: uPrije, poslije: uPoslije } as Pomak) : null;
    // The steps of the workout, ticked off one by one at the top of the summary.
    const radne = p.serije.filter((s) => s.treningId === t.id && !s.zagrijavanje);
    const odradjene = new Set(radne.map((s) => s.vjezbaId));
    const trup = t.vrsta !== 'trup' ? t.vjezbe.filter((x) => p.vjezbe.get(x.vjezbaId)?.kategorija === 'trup') : [];
    const koraci: Korak[] = [
      { naziv: 'Warm-up', gotovo: t.zagrijavanje },
      { naziv: 'Joint mobility', gotovo: t.zglobovi },
      { naziv: t.vrsta === 'trup' ? 'Core' : 'Workout', gotovo: radne.length > 0, detalj: `${mn(odradjene.size, 'exercise')} · ${mn(radne.length, 'set')}` },
      ...(trup.length ? [{ naziv: 'Core', gotovo: trup.some((x) => odradjene.has(x.vjezbaId)) }] : []),
      { naziv: 'Stretching', gotovo: t.istezanje }
    ];
    return {
      rekordi: rekordiUTreningu(t.id!, p.serije, p.vjezbe, pr.kilaza),
      pomaci,
      ukupniPomak,
      kPoslije,
      xp: p.xp.filter((x) => x.treningId === t.id),
      znacke: p.znacke.filter((z) => z.treningId === t.id),
      serije: radne.length,
      koraci,
      minuta: (kraj.getTime() - pocetak.getTime()) / 60000
    };
  }, [t, p, pr.kilaza]);

  const ukupnoXp = izracun?.xp.reduce((a, x) => a + x.xp, 0) ?? 0;
  const pomak = 0.3 + (izracun?.koraci.length ?? 0) * KORAK_S;
  const brojGotovih = izracun?.koraci.filter((k) => k.gotovo).length ?? 0;
  // Hooks run on every render, so the counters start here and simply wait behind the overlays.
  const naSazetku = !overlay || !izracun || !(izracun.ukupniPomak || izracun.pomaci.length);
  const [brojXp, xpGotov] = useBrojac(naSazetku && znackaRedni >= (izracun?.znacke.length ?? 0) ? ukupnoXp : 0, pomak * 1000 + 250 + (izracun?.xp.length ?? 0) * 180);
  useEffect(() => {
    if (!naSazetku || !izracun || znackaRedni < izracun.znacke.length) return;
    // A tick as each step ticks off and each points line slides in, rising in pitch.
    const satovi = [
      ...izracun.koraci.map((k, i) => (k.gotovo ? setTimeout(() => zvukXp(izracun.koraci.slice(0, i).filter((x) => x.gotovo).length), (0.15 + i * KORAK_S + 0.3) * 1000) : 0)),
      ...izracun.xp.map((_, i) => setTimeout(() => zvukXp(brojGotovih + i), pomak * 1000 + 250 + i * 180))
    ];
    return () => satovi.forEach(clearTimeout);
  }, [naSazetku, znackaRedni, izracun, pomak, brojGotovih]);

  if (!t || !izracun) return josUcitava ? <Ucitavanje /> : <Navigate to="/" replace />;
  const { rekordi, pomaci, ukupniPomak, xp, znacke, serije, koraci, minuta, kPoslije } = izracun;
  const glavniPomak = ukupniPomak ?? [...pomaci].sort((a, b) => b.poslije.bodovi - a.poslije.bodovi)[0];
  const prviRekord = rekordi[0];
  const vRekorda = prviRekord ? p.vjezbe.get(prviRekord.vjezbaId) : undefined;

  const kartica: PodaciKartice | null = glavniPomak
    ? { rang: glavniPomak.poslije.rang, naslov: glavniPomak.poslije.naziv, podnaslov: glavniPomak.naziv, detalj: vRekorda ? `${vRekorda.naziv} ${opisSerije(prviRekord.serija, vRekorda)}` : t.danNaziv }
    : prviRekord && vRekorda
      ? { naslov: opisSerije(prviRekord.serija, vRekorda), podnaslov: vRekorda.naziv, detalj: vRekorda.tip === 'kg' ? `estimated 1RM ${br(prviRekord.novo)} kg` : 'new personal record' }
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

  const noveZnacke = znacke.map((z) => ZNACKE.find((x) => x.id === z.id)).filter((z) => !!z);

  if (overlay && glavniPomak) {
    const sljedeciKat = glavniPomak.kategorija ? kPoslije[glavniPomak.kategorija] : undefined;
    const vKat = sljedeciKat ? p.vjezbe.get(sljedeciKat.vjezbaId) : undefined;
    const fali = sljedeciKat && vKat ? kolikoFali(sljedeciKat, vKat, p.profil, pr.kilaza) : null;
    const sjaj = SJAJ_RANGA[glavniPomak.poslije.rang];
    const iskrice = [[-118, -92, sjaj, 18], [110, -104, 'var(--primary)', 14], [128, 18, sjaj, 16], [-126, 34, 'var(--primary)', 12], [-70, 118, '#fff', 14], [80, 112, sjaj, 18]] as const;
    // The reveal: the screen goes dark, the new emblem shows as a silhouette, energy gathers into it, a flash, and it
    // stands there in full colour with its name. Without motion it simply shows the result.
    return (
      <main className="ekran bez-nav otkrivanje-ranga" style={{ alignItems: 'center', gap: 20, '--sjaj': sjaj } as CSSProperties}>
        <span className="or-zatamni" aria-hidden="true" />
        <div style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="ikona-gumb" aria-label="Close" onClick={zatvoriOverlay}><Ikona ime="zatvori" velicina={18} /></button>
        </div>
        <div style={{ position: 'relative', width: 280, height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span className="zrake" style={{ '--zraka': `color-mix(in srgb, ${sjaj} 30%, transparent)`, animationDelay: '1.05s, 1.05s' } as CSSProperties} />
          <span className="otkrivanje-sjaj" style={{ animationDelay: '1.05s' }} />
          <span className="or-pozadina" style={{ position: 'absolute', width: 220, height: 220, borderRadius: '50%', background: `color-mix(in srgb, ${ISPUNA_RANGA[glavniPomak.poslije.rang]} 18%, transparent)` }} />
          <span className="or-krug" style={{ position: 'absolute', width: 170, height: 170, borderRadius: '50%', border: `2px solid ${sjaj}`, animation: 'rankRing 1.8s ease-out 1.1s infinite' }} />
          <span className="or-krug" style={{ position: 'absolute', width: 170, height: 170, borderRadius: '50%', border: '2px solid var(--primary)', animation: 'rankRing 1.8s ease-out 2s infinite' }} />
          {Array.from({ length: 12 }, (_, i) => {
            const kut = (i / 12) * Math.PI * 2;
            const d = 120 + (i % 3) * 18;
            return <span key={`e${i}`} className="or-energija" style={{ '--dx': `${(Math.cos(kut) * d).toFixed(1)}px`, '--dy': `${(Math.sin(kut) * d).toFixed(1)}px`, animationDelay: `${(0.25 + (i % 4) * 0.12).toFixed(2)}s` } as CSSProperties} />;
          })}
          {iskrice.map(([dx, dy, boja, vel], i) => (
            <svg key={i} width={vel} height={vel} viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', color: boja, ['--dx' as string]: `${dx}px`, ['--dy' as string]: `${dy}px`, animation: `rankSpark .9s ease-out ${1.05 + i * 0.03}s both` }}>
              <path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="currentColor" />
            </svg>
          ))}
          <div className="or-grb">
            <RankIcon rang={glavniPomak.poslije.rang} size={148} stupanj={glavniPomak.poslije.stupanj} ziv />
          </div>
          <span className="or-bljesak" aria-hidden="true" />
        </div>
        <div className="stup" style={{ alignItems: 'center', textAlign: 'center', gap: 6, position: 'relative', animation: 'rankRise .5s ease-out 1.3s both' }}>
          <span className="oznaka nagrada" style={{ letterSpacing: '0.12em' }}>New rank</span>
          <h1 className="or-ime" style={{ fontSize: 44, color: BOJA_RANGA[glavniPomak.poslije.rang] }}>{glavniPomak.poslije.naziv}</h1>
          <span style={{ fontWeight: 600, fontSize: 16 }}>{glavniPomak.naziv}</span>
          {glavniPomak.prije && <span className="sporedno">Before: {glavniPomak.prije.naziv}</span>}
          {fali && <span className="sporedno" style={{ marginTop: 8, maxWidth: 320 }}>Next: <strong>{fali.cilj}</strong>. {fali.tekst}</span>}
        </div>
        <div className="dno">
          <button type="button" className="gumb glavni" onClick={zatvoriOverlay}>Continue</button>
          {kartica && <button type="button" className="tekst-gumb" onClick={() => podijeli(kartica)}>Share</button>}
          {greskaDijeljenja && <span role="alert" className="sporedno" style={{ textAlign: 'center' }}>Sharing didn't work. Try again.</span>}
        </div>
      </main>
    );
  }

  if (znackaRedni < noveZnacke.length) {
    return (
      <OtkrivanjeZnacke key={noveZnacke[znackaRedni].id} z={noveZnacke[znackaRedni]} redni={znackaRedni + 1} ukupno={noveZnacke.length} onDalje={() => {
        pripremiZvuk();
        if (znackaRedni + 1 >= noveZnacke.length) sessionStorage.setItem(kljucZnacki, '1');
        setZnackaRedni(znackaRedni + 1);
      }} />
    );
  }

  const ciljTjedna = p.profil.daniTjedno * 140 + 150;
  return (
    <main className="ekran bez-nav" style={{ gap: 12 }}>
      <div className="stup" style={{ gap: 4, marginBottom: 4 }}>
        <h1 style={{ fontSize: 32 }}>Workout done</h1>
        <span className="sporedno" style={{ fontSize: 14 }}>{t.danNaziv} · {trajanje(minuta)}</span>
      </div>

      <section className="kartica uska" style={{ gap: 0 }}>
        <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 0 }}>
          {koraci.map((k, i) => (
            <li key={k.naziv} className={`red kontrola-red${k.gotovo ? ' gotovo' : ''}`} style={{ '--kasni': `${0.15 + i * KORAK_S}s`, gap: 12, minHeight: 42 } as CSSProperties}>
              <span className="kontrola-krug" aria-hidden="true">
                {k.gotovo && <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} /></svg>}
              </span>
              <span style={{ flex: 1, fontWeight: 600, color: k.gotovo ? undefined : 'var(--text2)' }}>{k.naziv}</span>
              <span className="sporedno mali">{k.gotovo ? k.detalj ?? 'Done' : 'Skipped'}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="kartica" style={{ padding: 20, gap: 12 }}>
        <span style={{ position: 'relative', alignSelf: 'flex-start' }}>
          <span className={`broj xp-ukupno${xpGotov && ukupnoXp > 0 ? ' gotovo' : ''}`} style={{ fontSize: 44, lineHeight: 1, color: 'var(--reward)' }} aria-label={`+${ukupnoXp} XP`}>+{brojXp} XP</span>
          {ukupnoXp > 0 && CESTICE.map((c, i) => <span key={i} className="xp-cestica" style={{ '--dx': `${c.dx}px`, left: '45%', animationDelay: `${pomak + c.kasni + xp.length * 0.18}s` } as CSSProperties} />)}
        </span>
        {xp.length ? (
          <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, fontSize: 14 }}>
            {xp.map((x, i) => (
              <li key={x.id} className="red razmak xp-red" style={{ animationDelay: `${pomak + 0.25 + i * 0.18}s` }}>
                <span className="sporedno" style={{ fontSize: 14 }}>{x.tip === 'rekord' && rekordi.length > 1 ? `New PRs (${Math.min(3, rekordi.length)})` : OPIS_XP[x.tip] ?? x.tip}</span>
                <span className="tablicni" style={{ color: 'var(--reward)', fontWeight: 600 }}>+{x.xp}</span>
              </li>
            ))}
          </ul>
        ) : <p className="sporedno">{serije === 0 ? 'No points: there are no working sets.' : 'No points: the workout was under 15 minutes or the daily max was already reached.'}</p>}
        <Link to="/liga" className="stup" style={{ borderTop: '1px solid var(--border)', paddingTop: 12, gap: 8, fontSize: 14 }}>
          <span className="red" style={{ gap: 6 }}>
            <span style={{ color: 'var(--primary)' }}><Ikona ime="gore" velicina={20} debljina={2} /></span>
            This week {pr.xpOvajTjedan - ukupnoXp + brojXp} XP · {pr.ovajTjedan} of {p.profil.daniTjedno} workouts
          </span>
          <div className="traka xp-traka"><span style={{ width: `${Math.min(100, ((pr.xpOvajTjedan - ukupnoXp + brojXp) / ciljTjedna) * 100)}%` }} /></div>
        </Link>
      </section>

      {rekordi.length > 0 && (
        <section className="kartica">
          <span className="oznaka nagrada">{rekordi.length === 1 ? 'New PR' : `New PRs (${rekordi.length})`}</span>
          {rekordi.slice(0, 4).map((r) => {
            const v = p.vjezbe.get(r.vjezbaId)!;
            return (
              <div key={r.vjezbaId} className="stup" style={{ gap: 0 }}>
                <span style={{ fontWeight: 600, fontSize: 16 }}>{v.naziv} {opisSerije(r.serija, v)}</span>
                {v.tip === 'kg' && <span className="sporedno">Estimated 1RM {br(r.novo)} kg, was {br(r.staro)} kg</span>}
              </div>
            );
          })}
        </section>
      )}

      {(pomaci.length > 0 || ukupniPomak) && (
        <section className="kartica">
          <span className="oznaka">Rank</span>
          {[...(ukupniPomak ? [ukupniPomak] : []), ...pomaci].map((m) => (
            <div key={m.naziv} className="stup" style={{ gap: 2 }}>
              <span className="sporedno mali">{m.naziv}</span>
              <div className="red" style={{ gap: 8 }}>
                {m.prije && <span className="red sporedno" style={{ gap: 4 }}><span style={{ opacity: 0.55, display: 'flex' }}><RankIcon rang={m.prije.rang} size={22} /></span>{m.prije.naziv}</span>}
                {m.prije && <span style={{ color: 'var(--muted)' }}><Ikona ime="strelica" velicina={16} /></span>}
                <span className="red broj" style={{ gap: 6, color: BOJA_RANGA[m.poslije.rang] }}><span className="pop" style={{ display: 'flex' }}><RankIcon rang={m.poslije.rang} size={30} /></span>{m.poslije.naziv}</span>
              </div>
            </div>
          ))}
        </section>
      )}

      {noveZnacke.map((d) => (
        <section key={d.id} className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <span className="pop"><Medalja z={d} velicina={52} /></span>
          <div className="stup" style={{ gap: 0 }}>
            <span className="sporedno mali">{NAZIV_RAZINE[razinaZnacke(d.id)]} badge</span>
            <strong>{d.naziv}</strong>
            <span className="sporedno">{d.opis}</span>
          </div>
        </section>
      ))}

      <PonudaPrijave />

      {greskaDijeljenja && <p role="alert" className="sporedno">Sharing didn't work. Try again.</p>}
      <div className="dno" style={{ flexDirection: 'row' }}>
        {kartica && <button type="button" className="gumb" style={{ flex: 1 }} onClick={() => podijeli(kartica)}><Ikona ime="podijeli" velicina={18} />Share</button>}
        <Link to="/" className="gumb glavni" style={{ flex: 2 }}>Done</Link>
      </div>
    </main>
  );
}

const ODBIJENO = 'musculus-ponuda-prijave';

/**
 * Once there is a workout to lose: back it up and join the league. "Not now" is remembered, and sign-in stays in
 * Settings and on the League tab.
 */
function PonudaPrijave() {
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
    <section className="kartica" style={{ gap: 10 }}>
      <strong>Keep your workouts safe and join the league</strong>
      <span className="sporedno" style={{ fontSize: 14 }}>Right now they're only on this phone. Sign in and they're backed up on their own, come back on any phone, and count in the weekly league.</span>
      <PrijavaGumb />
      <button type="button" className="tekst-gumb" style={{ alignSelf: 'center', color: 'var(--text2)' }} onClick={() => {
        try {
          localStorage.setItem(ODBIJENO, '1');
        } catch {
          // Shown again next time; harmless.
        }
        setOdbijeno(true);
      }}>Not now</button>
    </section>
  );
}
