import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon } from '../components/RankIcon';
import { ZnackaIkona } from '../components/ZnackaIkona';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useJosUcitava, useStanje } from '../kontekst';
import { kolikoFali, rangoviKategorija, rekordiUTreningu, ukupniRang } from '../lib/analiza';
import { br, mn, opisSerije, trajanje } from '../lib/format';
import type { PodaciKartice } from '../lib/kartica';
import type { RangInfo } from '../lib/rang';
import { ZNACKE } from '../lib/znacke';
import type { RangKategorija } from '../types';

const OPIS_XP: Record<string, string> = {
  trening: 'Trening iz plana', dodatni: 'Dodatni trening', zagrijavanje: 'Zagrijavanje i zglobovi', trup: 'Trup blok',
  rekord: 'Novi rekord', tjedni_cilj: 'Tjedni cilj ispunjen'
};

interface Pomak { naziv: string; prije: RangInfo | null; poslije: RangInfo; kategorija?: RangKategorija }

export function Kraj() {
  const { id } = useParams();
  const { p, pr } = useStanje();
  const josUcitava = useJosUcitava();
  const t = p.treninzi.find((x) => x.id === Number(id));
  const kljuc = `rang-prikazan-${id}`;
  const [overlay, setOverlay] = useState(() => sessionStorage.getItem(kljuc) !== '1');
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
    const ukupniPomak = uPoslije && (!uPrije || Math.floor(uPoslije.bodovi) > Math.floor(uPrije.bodovi)) ? ({ naziv: 'Ukupni rang', prije: uPrije, poslije: uPoslije } as Pomak) : null;
    return {
      rekordi: rekordiUTreningu(t.id!, p.serije, p.vjezbe, pr.kilaza),
      pomaci,
      ukupniPomak,
      kPoslije,
      xp: p.xp.filter((x) => x.treningId === t.id),
      znacke: p.znacke.filter((z) => z.treningId === t.id),
      serije: p.serije.filter((s) => s.treningId === t.id && !s.zagrijavanje).length,
      minuta: (kraj.getTime() - pocetak.getTime()) / 60000
    };
  }, [t, p, pr.kilaza]);

  if (!t || !izracun) return josUcitava ? null : <Navigate to="/" replace />;
  const { rekordi, pomaci, ukupniPomak, xp, znacke, serije, minuta, kPoslije } = izracun;
  const ukupnoXp = xp.reduce((a, x) => a + x.xp, 0);
  const glavniPomak = ukupniPomak ?? [...pomaci].sort((a, b) => b.poslije.bodovi - a.poslije.bodovi)[0];
  const prviRekord = rekordi[0];
  const vRekorda = prviRekord ? p.vjezbe.get(prviRekord.vjezbaId) : undefined;

  const kartica: PodaciKartice | null = glavniPomak
    ? { rang: glavniPomak.poslije.rang, naslov: glavniPomak.poslije.naziv, podnaslov: glavniPomak.naziv, detalj: vRekorda ? `${vRekorda.naziv} ${opisSerije(prviRekord.serija, vRekorda)}` : t.danNaziv }
    : prviRekord && vRekorda
      ? { naslov: opisSerije(prviRekord.serija, vRekorda), podnaslov: vRekorda.naziv, detalj: vRekorda.tip === 'kg' ? `procijenjeni 1RM ${br(prviRekord.novo)} kg` : 'novi osobni rekord' }
      : null;

  async function podijeli(k: PodaciKartice) {
    setGreskaDijeljenja(false);
    try {
      // The share card pulls in react-dom/server, so it loads only when someone taps Podijeli.
      await (await import('../lib/kartica')).podijeli(k);
    } catch {
      setGreskaDijeljenja(true);
    }
  }

  function zatvoriOverlay() {
    sessionStorage.setItem(kljuc, '1');
    setOverlay(false);
  }

  if (overlay && glavniPomak) {
    const sljedeciKat = glavniPomak.kategorija ? kPoslije[glavniPomak.kategorija] : undefined;
    const vKat = sljedeciKat ? p.vjezbe.get(sljedeciKat.vjezbaId) : undefined;
    const fali = sljedeciKat && vKat ? kolikoFali(sljedeciKat, vKat, p.profil, pr.kilaza) : null;
    const iskrice = [[-118, -92, 'var(--gold-fill)', 18], [110, -104, 'var(--primary)', 14], [128, 18, 'var(--gold-fill)', 16], [-126, 34, 'var(--primary)', 12], [-70, 118, 'var(--reward)', 14], [80, 112, 'var(--gold-fill)', 18]] as const;
    return (
      <main className="ekran bez-nav" style={{ alignItems: 'center', gap: 20 }}>
        <div style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="ikona-gumb" aria-label="Zatvori" onClick={zatvoriOverlay}><Ikona ime="zatvori" velicina={18} /></button>
        </div>
        <div style={{ position: 'relative', width: 280, height: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ position: 'absolute', width: 220, height: 220, borderRadius: '50%', background: `color-mix(in srgb, ${ISPUNA_RANGA[glavniPomak.poslije.rang]} 18%, transparent)` }} />
          <span style={{ position: 'absolute', width: 170, height: 170, borderRadius: '50%', border: `2px solid ${ISPUNA_RANGA[glavniPomak.poslije.rang]}`, animation: 'rankRing 1.8s ease-out .5s infinite' }} />
          <span style={{ position: 'absolute', width: 170, height: 170, borderRadius: '50%', border: '2px solid var(--primary)', animation: 'rankRing 1.8s ease-out 1.4s infinite' }} />
          {iskrice.map(([dx, dy, boja, vel], i) => (
            <svg key={i} width={vel} height={vel} viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', color: boja, ['--dx' as string]: `${dx}px`, ['--dy' as string]: `${dy}px`, animation: `rankSpark .9s ease-out ${0.45 + i * 0.03}s both` }}>
              <path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="currentColor" />
            </svg>
          ))}
          <div style={{ position: 'relative', animation: 'rankFly .9s cubic-bezier(.2,.8,.25,1.1) both' }}>
            <RankIcon rang={glavniPomak.poslije.rang} size={148} />
          </div>
        </div>
        <div className="stup" style={{ alignItems: 'center', textAlign: 'center', gap: 6, animation: 'rankRise .5s ease-out .7s both' }}>
          <span className="oznaka nagrada" style={{ letterSpacing: '0.12em' }}>Novi rang</span>
          <h1 style={{ fontSize: 44, color: BOJA_RANGA[glavniPomak.poslije.rang] }}>{glavniPomak.poslije.naziv}</h1>
          <span style={{ fontWeight: 600, fontSize: 16 }}>{glavniPomak.naziv}</span>
          {glavniPomak.prije && <span className="sporedno">Prije: {glavniPomak.prije.naziv}</span>}
          {fali && <span className="sporedno" style={{ marginTop: 8, maxWidth: 320 }}>Sljedeći: <strong>{fali.cilj}</strong>. {fali.tekst}</span>}
        </div>
        <div className="dno">
          <button type="button" className="gumb glavni" onClick={zatvoriOverlay}>Nastavi</button>
          {kartica && <button type="button" className="tekst-gumb" onClick={() => podijeli(kartica)}>Podijeli</button>}
          {greskaDijeljenja && <span role="alert" className="sporedno" style={{ textAlign: 'center' }}>Dijeljenje nije uspjelo. Pokušaj ponovo.</span>}
        </div>
      </main>
    );
  }

  return (
    <main className="ekran bez-nav" style={{ gap: 12 }}>
      <div className="stup" style={{ gap: 4, marginBottom: 4 }}>
        <h1 style={{ fontSize: 32 }}>Trening gotov</h1>
        <span className="sporedno" style={{ fontSize: 14 }}>{t.danNaziv} · {trajanje(minuta)} · {mn(serije, 'serija', 'serije', 'serija')}</span>
      </div>

      <section className="kartica" style={{ padding: 20, gap: 12 }}>
        <span className="broj" style={{ fontSize: 44, lineHeight: 1, color: 'var(--reward)' }}>+{ukupnoXp} XP</span>
        {xp.length ? (
          <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, fontSize: 14 }}>
            {xp.map((x) => <li key={x.id} className="red razmak"><span className="sporedno" style={{ fontSize: 14 }}>{x.tip === 'rekord' && rekordi.length > 1 ? `Novi rekordi (${Math.min(3, rekordi.length)})` : OPIS_XP[x.tip] ?? x.tip}</span><span className="tablicni">+{x.xp}</span></li>)}
          </ul>
        ) : <p className="sporedno">{serije === 0 ? 'Bez bodova: nema nijedne radne serije.' : 'Bez bodova: trening je kraći od 15 minuta ili je dnevni maksimum već dosegnut.'}</p>}
        <Link to="/liga" className="red" style={{ borderTop: '1px solid var(--border)', paddingTop: 12, minHeight: 44, fontSize: 14 }}>
          <span style={{ color: 'var(--primary)' }}><Ikona ime="gore" velicina={20} debljina={2} /></span>
          Ovaj tjedan {pr.xpOvajTjedan} XP · {pr.ovajTjedan} od {p.profil.daniTjedno} treninga
        </Link>
      </section>

      {rekordi.length > 0 && (
        <section className="kartica">
          <span className="oznaka nagrada">{rekordi.length === 1 ? 'Novi rekord' : `Novi rekordi (${rekordi.length})`}</span>
          {rekordi.slice(0, 4).map((r) => {
            const v = p.vjezbe.get(r.vjezbaId)!;
            return (
              <div key={r.vjezbaId} className="stup" style={{ gap: 0 }}>
                <span style={{ fontWeight: 600, fontSize: 16 }}>{v.naziv} {opisSerije(r.serija, v)}</span>
                {v.tip === 'kg' && <span className="sporedno">Procjena 1RM {br(r.novo)} kg, prije {br(r.staro)} kg</span>}
              </div>
            );
          })}
        </section>
      )}

      {(pomaci.length > 0 || ukupniPomak) && (
        <section className="kartica">
          <span className="oznaka">Rang</span>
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

      {znacke.map((z) => {
        const d = ZNACKE.find((x) => x.id === z.id);
        if (!d) return null;
        return (
          <section key={z.id} className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <span className="znacka-ikona pop" style={{ width: 44, height: 44 }}><ZnackaIkona z={d} /></span>
            <div className="stup" style={{ gap: 0 }}>
              <span className="sporedno mali">Nova značka</span>
              <strong>{d.naziv}</strong>
              <span className="sporedno">{d.opis}</span>
            </div>
          </section>
        );
      })}

      {greskaDijeljenja && <p role="alert" className="sporedno">Dijeljenje nije uspjelo. Pokušaj ponovo.</p>}
      <div className="dno" style={{ flexDirection: 'row' }}>
        {kartica && <button type="button" className="gumb" style={{ flex: 1 }} onClick={() => podijeli(kartica)}><Ikona ime="podijeli" velicina={18} />Podijeli</button>}
        <Link to="/" className="gumb glavni" style={{ flex: 2 }}>Gotovo</Link>
      </div>
    </main>
  );
}
