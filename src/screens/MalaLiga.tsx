import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Ikona } from '../components/Ikona';
import { Avatar, GrbLige, Mjesto, Podij, redni, RedLige, stanjeUMaloj, type Natjecatelj } from '../components/LigaPrikaz';
import { Natrag } from '../components/Natrag';
import { RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { RANG_NAZIVI, RANGOVI, STUPNJEVI } from '../lib/rang';
import {
  izbaciIzMaleLige, objaviRang, linkPozivnice, malaLiga, napustiMaluLigu, obrisiMaluLigu, podijeliPozivnicu, preimenujMaluLigu, type ClanMale, type MalaLiga as Liga
} from '../lib/liga';
import { uskladiZaLigu } from '../lib/oblak';
import { useRacun } from '../lib/racun';
import { prevedi } from '../lib/jezik';

/** One friend league: places or strength, the invite link, and renaming, leaving, removing or deleting. */
export default function MalaLiga() {
  const { id } = useParams();
  const racun = useRacun();
  const nova = !!(useLocation().state as { nova?: boolean } | null)?.nova;
  const navigate = useNavigate();
  const [liga, setLiga] = useState<Liga | null | undefined>(undefined);
  const [greska, setGreska] = useState<string | null>(null);
  const [verzija, setVerzija] = useState(0);
  const [prikaz, setPrikaz] = useState<'liga' | 'dots' | 'stat'>('liga');
  const [potvrda, setPotvrda] = useState<number | 'izlaz' | null>(null);
  const [radi, setRadi] = useState(false);
  const [preimenuj, setPreimenuj] = useState(false);

  useEffect(() => {
    if (!id) return;
    let ziv = true;
    // Your own XP is counted fresh first, so your row matches what the phone shows.
    uskladiZaLigu().then(objaviRang).catch(() => undefined).then(() => malaLiga(id)).then(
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
        <div className="red zaglavlje"><Natrag /><h1>{prevedi('League')}</h1></div>
        <section className="kartica uska"><span style={{ fontSize: '1rem' }}>{prevedi('This league is gone, or you\'re no longer in it.')}</span></section>
      </main>
    );
  }

  const clanovi = liga ? (prikaz === 'liga' ? liga.clanovi : [...liga.clanovi].sort((a, b) => (b.dots ?? -1) - (a.dots ?? -1))) : [];
  const lista: Natjecatelj[] = clanovi.map((c) => ({
    ime: c.vlasnik ? `${c.ime} ★` : c.ime, ja: c.ja, podnaslov: c.rang,
    vrijednost: prikaz === 'liga' ? c.bodovi : Number(c.dots ?? 0),
    tekst: prikaz === 'liga' ? <Mjesto liga={c.liga} divizija={c.divizija} velicina={6} /> : c.dots === null ? '–' : String(Math.round(Number(c.dots)))
  }));
  const ja = liga?.clanovi.find((c) => c.ja);
  const mojeMjesto = (liga?.clanovi ?? []).findIndex((c) => c.ja) + 1;
  const odPodija = lista.length >= 3 ? 3 : 0;

  return (
    <main className="ekran">
      <div className="red" style={{ gap: 12 }}>
        <Natrag />
        <h1 className="jedan-red" style={{ minWidth: 0 }}>{liga?.ime ?? prevedi('League')}</h1>
        {liga?.vlasnik && (
          <button type="button" className="ikona-gumb" aria-label={prevedi('Rename league')} onClick={() => setPreimenuj(true)} style={{ flexShrink: 0 }}>
            <Ikona ime="olovka" velicina={18} />
          </button>
        )}
      </div>
      {preimenuj && liga && (
        <Preimenuj ime={liga.ime} onZatvori={() => setPreimenuj(false)}
          onSpremi={async (ime) => { const novo = await preimenujMaluLigu(liga.id, ime); setLiga({ ...liga, ime: novo }); setPreimenuj(false); }} />
      )}
      {greska && (
        <section className="kartica uska" role="alert" style={{ gap: 8 }}>
          <span style={{ fontSize: '1rem' }}>{greska}</span>
          <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={() => { setGreska(null); setVerzija((v) => v + 1); }}>{prevedi('Try again')}</button>
        </section>
      )}
      {!liga && !greska && <span className="sporedno">{prevedi('Loading…')}</span>}
      {liga && (
        <>
          {liga.clanovi.length > 1 && (
            <section className="liga-hero" style={{ '--liga': 'var(--silver-fill)', gap: 12 } as CSSProperties}>
              <div className="hrpa" aria-hidden="true">{liga.clanovi.slice(0, 5).map((c, i) => <Avatar key={i} ime={c.ime} velicina={44} ja={c.ja} />)}</div>
              <span className="liga-hero-mjesto">{redni(mojeMjesto)} <small>{prevedi('of {0}', liga.clanovi.length)}</small></span>
              <div className="liga-hero-stat">
                {ja && <span className="red" style={{ gap: 8 }}><GrbLige liga={ja.liga} velicina={20} /><strong><Mjesto liga={ja.liga} divizija={ja.divizija} velicina={7} /></strong></span>}
                <span>{stanjeUMaloj(liga.clanovi)}</span>
              </div>
            </section>
          )}
          {(nova || liga.clanovi.length === 1) && <Poziv liga={liga} nova />}
          <div className="segmenti" role="tablist" aria-label={prevedi('Compare by')}>
            <button type="button" role="tab" aria-selected={prikaz === 'liga'} onClick={() => setPrikaz('liga')}>{prevedi('League')}</button>
            <button type="button" role="tab" aria-selected={prikaz === 'dots'} onClick={() => setPrikaz('dots')}>{prevedi('Strength')}</button>
            <button type="button" role="tab" aria-selected={prikaz === 'stat'} onClick={() => setPrikaz('stat')}>{prevedi('Stats')}</button>
          </div>
          {prikaz === 'stat' ? <Statistika clanovi={liga.clanovi} /> : (
          <section className="kartica" style={{ gap: 8 }}>
            {prikaz !== 'liga' && <span className="sporedno mali">{prevedi('DOTS: strength for bodyweight.')}</span>}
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
                  <button type="button" className="gumb opasan" style={{ flex: 1 }} disabled={radi} onClick={() => void radnja(() => izbaciIzMaleLige(liga.id, potvrda))}>{prevedi('Remove {0}', c.ime)}</button>
                  <button type="button" className="gumb" style={{ flex: 1 }} disabled={radi} onClick={() => setPotvrda(null)}>{prevedi('Cancel')}</button>
                </div>
              );
            })()}
          </section>
          )}
          {!(nova || liga.clanovi.length === 1) && <Poziv liga={liga} nova={false} />}
          {potvrda === 'izlaz' ? (
            <div className="stup" style={{ gap: 8 }}>
              <span className="sporedno" style={{ fontSize: '.875rem' }}>{liga.vlasnik ? prevedi('Delete this league for everyone? Their workouts stay; only the league goes.') : prevedi('Leave this league? You can join again with the link.')}</span>
              <div className="red" style={{ gap: 8 }}>
                <button type="button" className="gumb opasan" style={{ flex: 1 }} disabled={radi}
                  onClick={() => void radnja(() => (liga.vlasnik ? obrisiMaluLigu(liga.id) : napustiMaluLigu(liga.id)), () => navigate('/liga', { replace: true }))}>
                  {liga.vlasnik ? prevedi('Delete league') : prevedi('Leave league')}
                </button>
                <button type="button" className="gumb" style={{ flex: 1 }} disabled={radi} onClick={() => setPotvrda(null)}>{prevedi('Cancel')}</button>
              </div>
            </div>
          ) : (
            <button type="button" className="tekst-gumb" style={{ alignSelf: 'center', color: 'var(--danger)' }} onClick={() => setPotvrda('izlaz')}>
              {liga.vlasnik ? prevedi('Delete league') : prevedi('Leave league')}
            </button>
          )}
        </>
      )}
    </main>
  );
}

function IzbaciGumb({ clan, aktivno, onPitaj }: { clan: ClanMale; aktivno: boolean; onPitaj: () => void }) {
  return (
    <button type="button" className="ikona-gumb" aria-label={prevedi('Remove {0}', clan.ime)} aria-pressed={aktivno} onClick={onPitaj}
      style={{ width: 36, height: 36, border: 0, background: aktivno ? 'var(--chip)' : 'transparent', color: 'var(--text2)' }}>
      <Ikona ime="zatvori" velicina={16} />
    </button>
  );
}

/** The invite link: shared through the phone's share sheet, or copied. */
function Poziv({ liga, nova }: { liga: Liga; nova: boolean }) {
  const [kopirano, setKopirano] = useState(false);
  const link = linkPozivnice(liga.kod);
  // Neither sharing nor copying works in an old browser: the link is on screen to copy by hand.
  const podijeli = async () => setKopirano((await podijeliPozivnicu(liga.ime, liga.kod)) === 'kopirano');
  return (
    <section className="kartica" style={{ gap: 8, ...(nova ? { borderColor: 'var(--text)' } : {}) }}>
      {nova && <strong>{prevedi('Now invite your friends')}</strong>}
      <span className="sporedno" style={{ fontSize: '.875rem' }}>{prevedi('Anyone with this link can join, up to 50 people.')}</span>
      <span className="broj" style={{ fontSize: '.875rem', color: 'var(--text2)', wordBreak: 'break-all', userSelect: 'all' }}>{link}</span>
      <button type="button" className={`gumb ${nova ? 'glavni' : ''}`} onClick={() => void podijeli()}>
        <Ikona ime="podijeli" velicina={18} />{kopirano ? prevedi('Link copied') : prevedi('Share invite link')}
      </button>
    </section>
  );
}

/** "Gold II" as a number to compare: rank first, then III to I. */
function vrijednostRanga(rang: string | null): number {
  if (!rang) return -1;
  const [ime, stupanj] = rang.split(' ');
  const i = RANGOVI.findIndex((r) => RANG_NAZIVI[r] === ime);
  return i < 0 ? -1 : i * 3 + Math.max(0, STUPNJEVI.findIndex((x) => x === stupanj));
}

/** Who is better at what: the leader in each category, then everyone side by side. */
function Statistika({ clanovi }: { clanovi: ClanMale[] }) {
  const najbolji = <T,>(f: (c: ClanMale) => T | null, veci: (a: T, b: T) => boolean) =>
    clanovi.reduce<ClanMale | null>((m, c) => (f(c) === null ? m : !m || veci(f(c) as T, f(m) as T) ? c : m), null);
  const xp = najbolji((c) => c.bodovi, (a, b) => a > b);
  const snaga = najbolji((c) => (c.dots === null ? null : Number(c.dots)), (a, b) => a > b);
  const rang = najbolji((c) => (vrijednostRanga(c.rang) < 0 ? null : vrijednostRanga(c.rang)), (a, b) => a > b);
  const vode: [string, ClanMale | null, ReactNode][] = [
    [prevedi('Top league'), xp, xp ? <Mjesto liga={xp.liga} divizija={xp.divizija} velicina={7} /> : ''],
    [prevedi('Strongest'), snaga, snaga?.dots != null ? `${Math.round(Number(snaga.dots))} DOTS` : ''],
    [prevedi('Top rank'), rang, rang?.rang ?? '']
  ];
  return (
    <>
      <div className="stat-vode">
        {vode.map(([naslov, c, vrijednost]) => (
          <section key={naslov} className={`kartica stat-vodi${c?.ja ? ' ja' : ''}`}>
            <span className="sporedno mali">{naslov}</span>
            {c ? (
              <>
                <Avatar ime={c.ime} velicina={40} ja={c.ja} />
                <strong style={{ fontSize: '.875rem' }}>{c.ja ? prevedi('You') : c.ime}</strong>
                <span className="broj" style={{ fontSize: '.875rem' }}>{vrijednost}</span>
              </>
            ) : <span className="sporedno mali">{prevedi('Nobody yet')}</span>}
          </section>
        ))}
      </div>
      <section className="kartica" style={{ gap: 4 }}>
        <table className="stat-tablica">
          <thead><tr><th scope="col">{prevedi('Name')}</th><th scope="col">{prevedi('League')}</th><th scope="col">{prevedi('Rank')}</th><th scope="col">DOTS</th></tr></thead>
          <tbody>
            {clanovi.map((c, i) => {
              const r = RANGOVI.find((x) => c.rang?.startsWith(RANG_NAZIVI[x]));
              return (
                <tr key={`${c.ime}-${i}`} className={c.ja ? 'ja' : undefined}>
                  <th scope="row"><span className="red" style={{ gap: 8 }}><Avatar ime={c.ime} velicina={28} ja={c.ja} /><span className="stat-ime">{c.ime}</span></span></th>
                  <td className={c === xp ? 'najbolje' : undefined}><Mjesto liga={c.liga} divizija={c.divizija} velicina={6} /></td>
                  <td className={c === rang ? 'najbolje' : undefined}>{r ? <span className="red" style={{ gap: 4, justifyContent: 'flex-end' }}><RankIcon rang={r} size={18} />{c.rang!.split(' ')[1]}</span> : '–'}</td>
                  <td className={c === snaga ? 'najbolje' : undefined}>{c.dots === null ? '–' : Math.round(Number(c.dots))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <span className="sporedno mali" style={{ paddingTop: 4 }}>{prevedi('Nobody sees anyone\'s weights.')}</span>
      </section>
    </>
  );
}

function Preimenuj({ ime: staro, onZatvori, onSpremi }: { ime: string; onZatvori: () => void; onSpremi: (ime: string) => Promise<void> }) {
  const [ime, setIme] = useState(staro);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);
  const isto = ime.trim().replace(/\s+/g, ' ') === staro;
  const spremi = async () => {
    if (!ime.trim() || isto || radi) return;
    setRadi(true);
    setGreska(null);
    try {
      await onSpremi(ime);
    } catch (e) {
      setGreska((e as Error).message);
      setRadi(false);
    }
  };
  return createPortal(
    <Sheet naslov={prevedi('Rename league')} onZatvori={onZatvori}>
      <label className="polje">
        <span>{prevedi('Name')}</span>
        <input autoComplete="off" value={ime} maxLength={40} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setIme(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void spremi(); }} />
      </label>
      <span className="sporedno mali">{prevedi('Everyone in the league sees the new name, and so does anyone who opens the invite link.')}</span>
      {greska && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{greska}</span>}
      <button type="button" className="gumb glavni" disabled={radi || !ime.trim() || isto} onClick={() => void spremi()}>{radi ? prevedi('Saving…') : prevedi('Save')}</button>
    </Sheet>,
    document.body
  );
}
