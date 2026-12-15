import { useEffect, useState, type CSSProperties } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { Avatar, Motivacija, Odbrojavanje, Podij, redni, RedLige, type Natjecatelj } from '../components/LigaPrikaz';
import { Natrag } from '../components/Natrag';
import {
  azurirajLigu, izbaciIzMaleLige, linkPozivnice, malaLiga, napustiMaluLigu, obrisiMaluLigu, type ClanMale, type MalaLiga as Liga
} from '../lib/liga';
import { useRacun } from '../lib/racun';

/** One friend league: this week's XP or strength, the invite link, and leaving, removing or deleting. */
export default function MalaLiga() {
  const { id } = useParams();
  const racun = useRacun();
  const nova = !!(useLocation().state as { nova?: boolean } | null)?.nova;
  const navigate = useNavigate();
  const [liga, setLiga] = useState<Liga | null | undefined>(undefined);
  const [greska, setGreska] = useState<string | null>(null);
  const [verzija, setVerzija] = useState(0);
  const [prikaz, setPrikaz] = useState<'xp' | 'dots'>('xp');
  const [potvrda, setPotvrda] = useState<number | 'izlaz' | null>(null);
  const [radi, setRadi] = useState(false);

  useEffect(() => {
    if (!id) return;
    let ziv = true;
    // Your own XP is counted fresh first, so your row matches what the phone shows.
    azurirajLigu().catch(() => undefined).then(() => malaLiga(id)).then(
      (l) => { if (ziv) { setLiga(l); setGreska(null); } },
      (e: Error) => { if (ziv) setGreska(e.message); }
    );
    return () => { ziv = false; };
  }, [id, verzija]);

  if (!racun.email) return <Navigate to="/liga" replace />;

  const radnja = async (f: () => Promise<unknown>, poslije?: () => void) => {
    setRadi(true);
    try {
      await f();
      setPotvrda(null);
      if (poslije) poslije();
      else setVerzija((v) => v + 1);
    } catch (e) {
      setGreska((e as Error).message);
    } finally {
      setRadi(false);
    }
  };

  if (liga === null) {
    return (
      <main className="ekran">
        <div className="red"><Natrag /></div>
        <section className="kartica uska"><span style={{ fontSize: 15 }}>This league is gone, or you're no longer in it.</span></section>
      </main>
    );
  }

  const clanovi = liga ? (prikaz === 'xp' ? liga.clanovi : [...liga.clanovi].sort((a, b) => (b.dots ?? -1) - (a.dots ?? -1))) : [];
  const lista: Natjecatelj[] = clanovi.map((c) => ({
    ime: c.vlasnik ? `${c.ime} ★` : c.ime, ja: c.ja, podnaslov: c.rang,
    vrijednost: prikaz === 'xp' ? c.xp : Number(c.dots ?? 0),
    tekst: prikaz === 'xp' ? `${c.xp} XP` : c.dots === null ? '–' : String(Math.round(Number(c.dots)))
  }));
  const poXp: Natjecatelj[] = (liga?.clanovi ?? []).map((c) => ({ ime: c.ime, ja: c.ja, vrijednost: c.xp, tekst: `${c.xp} XP` }));
  const mojeMjesto = (liga?.clanovi ?? []).findIndex((c) => c.ja) + 1;
  const odPodija = lista.length >= 3 ? 3 : 0;

  return (
    <main className="ekran">
      <div className="red" style={{ gap: 12 }}>
        <Natrag />
        <h1 style={{ fontSize: 26, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{liga?.ime ?? 'League'}</h1>
      </div>
      {greska && (
        <section className="kartica uska" role="alert" style={{ gap: 6 }}>
          <span style={{ fontSize: 15 }}>{greska}</span>
          <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={() => { setGreska(null); setVerzija((v) => v + 1); }}>Try again</button>
        </section>
      )}
      {!liga && !greska && <span className="sporedno">Loading…</span>}
      {liga && (
        <>
          {liga.clanovi.length > 1 && (
            <section className="liga-hero" style={{ '--liga': 'var(--primary)', gap: 10 } as CSSProperties}>
              <div className="hrpa" aria-hidden="true">{liga.clanovi.slice(0, 5).map((c, i) => <Avatar key={i} ime={c.ime} velicina={44} ja={c.ja} />)}</div>
              <span className="liga-hero-mjesto">{redni(mojeMjesto)} <small>of {liga.clanovi.length}</small></span>
              <div className="liga-hero-stat">
                <span><strong>{liga.clanovi.find((c) => c.ja)?.xp ?? 0}</strong> XP this week</span>
                <Odbrojavanje prefiks="Resets in" />
              </div>
            </section>
          )}
          {liga.clanovi.length > 1 && <Motivacija lista={poXp} />}
          {(nova || liga.clanovi.length === 1) && <Poziv liga={liga} nova />}
          <div className="segmenti" role="tablist" aria-label="Compare by">
            <button type="button" role="tab" aria-selected={prikaz === 'xp'} onClick={() => setPrikaz('xp')}>This week</button>
            <button type="button" role="tab" aria-selected={prikaz === 'dots'} onClick={() => setPrikaz('dots')}>Strength</button>
          </div>
          <section className="kartica" style={{ gap: 6 }}>
            <span className="sporedno mali">{prikaz === 'xp' ? 'XP this week. It starts over every Monday.' : 'DOTS: strength for bodyweight. People without bench, squat and deadlift results have none yet.'}</span>
            {odPodija > 0 && <Podij prva={lista.slice(0, 3)} />}
            <ol className="lista-lige">
              {clanovi.map((c, i) => (i < odPodija && !liga.vlasnik ? null : (
                <RedLige key={`${c.ime}-${i}`} mjesto={i + 1} c={lista[i]} najvise={Math.max(1, ...lista.map((x) => x.vrijednost))}
                  dodatak={liga.vlasnik && !c.ja && c.clan !== null ? <IzbaciGumb clan={c} aktivno={potvrda === c.clan} onPitaj={() => setPotvrda(c.clan)} /> : undefined} />
              )))}
            </ol>
            {typeof potvrda === 'number' && (() => {
              const c = liga.clanovi.find((x) => x.clan === potvrda);
              return c && (
                <div className="red" style={{ gap: 8, marginTop: 8 }}>
                  <button type="button" className="gumb opasan" style={{ flex: 1 }} disabled={radi} onClick={() => void radnja(() => izbaciIzMaleLige(liga.id, potvrda))}>Remove {c.ime}</button>
                  <button type="button" className="gumb" style={{ flex: 1 }} disabled={radi} onClick={() => setPotvrda(null)}>Cancel</button>
                </div>
              );
            })()}
          </section>
          {!(nova || liga.clanovi.length === 1) && <Poziv liga={liga} nova={false} />}
          {potvrda === 'izlaz' ? (
            <div className="stup" style={{ gap: 8 }}>
              <span className="sporedno" style={{ fontSize: 14 }}>{liga.vlasnik ? 'Delete this league for everyone? Their workouts stay; only the league goes.' : 'Leave this league? You can join again with the link.'}</span>
              <div className="red" style={{ gap: 8 }}>
                <button type="button" className="gumb opasan" style={{ flex: 1 }} disabled={radi}
                  onClick={() => void radnja(() => (liga.vlasnik ? obrisiMaluLigu(liga.id) : napustiMaluLigu(liga.id)), () => navigate('/liga', { replace: true }))}>
                  {liga.vlasnik ? 'Delete league' : 'Leave league'}
                </button>
                <button type="button" className="gumb" style={{ flex: 1 }} disabled={radi} onClick={() => setPotvrda(null)}>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" className="tekst-gumb" style={{ alignSelf: 'center', color: 'var(--danger)' }} onClick={() => setPotvrda('izlaz')}>
              {liga.vlasnik ? 'Delete league' : 'Leave league'}
            </button>
          )}
        </>
      )}
    </main>
  );
}

function IzbaciGumb({ clan, aktivno, onPitaj }: { clan: ClanMale; aktivno: boolean; onPitaj: () => void }) {
  return (
    <button type="button" className="ikona-gumb" aria-label={`Remove ${clan.ime}`} aria-pressed={aktivno} onClick={onPitaj}
      style={{ width: 36, height: 36, border: 0, background: aktivno ? 'var(--chip)' : 'transparent', color: 'var(--text2)' }}>
      <Ikona ime="zatvori" velicina={16} />
    </button>
  );
}

/** The invite link: shared through the phone's share sheet, or copied. */
function Poziv({ liga, nova }: { liga: Liga; nova: boolean }) {
  const [kopirano, setKopirano] = useState(false);
  const link = linkPozivnice(liga.kod);
  const podijeli = async () => {
    const tekst = `Join my league "${liga.ime}" on Musculus`;
    if (navigator.share) {
      try {
        await navigator.share({ title: liga.ime, text: tekst, url: link });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setKopirano(true);
    } catch {
      // Neither works (an old browser): the link is on screen to copy by hand.
      setKopirano(false);
    }
  };
  return (
    <section className="kartica" style={{ gap: 8, ...(nova ? { borderColor: 'var(--primary)' } : {}) }}>
      {nova && <strong>Now invite your friends</strong>}
      <span className="sporedno" style={{ fontSize: 14 }}>Anyone with this link can join, up to 50 people.</span>
      <span className="broj" style={{ fontSize: 13, color: 'var(--text2)', wordBreak: 'break-all', userSelect: 'all' }}>{link}</span>
      <button type="button" className={`gumb ${nova ? 'glavni' : ''}`} onClick={() => void podijeli()}>
        <Ikona ime="podijeli" velicina={18} />{kopirano ? 'Link copied' : 'Share invite link'}
      </button>
    </section>
  );
}
