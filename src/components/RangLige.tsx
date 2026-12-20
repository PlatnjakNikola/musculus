import { useEffect, useState, type CSSProperties } from 'react';
import { useStanje } from '../kontekst';
import { najboljePoVjezbi } from '../lib/analiza';
import type { RangServer, RedRanga } from '../lib/liga';
import {
  BROJ_LEGENDI, DIVIZIJE, KAZNA, PR_ZA_BOSSA, TRENINGA_ZA_BOSSA, VELICINA_DIVIZIJE, ZADNJA_LIGA, type StanjeRanga
} from '../lib/rangLiga';
import { serijeGotovih } from '../stanje';
import { formatDatum } from '../lib/vrijeme';
import { Ikona } from './Ikona';
import { LIGE } from './LigaDijelovi';
import { Avatar, bojaLige, GrbLige, PutLiga, redni } from './LigaPrikaz';
import { Sheet } from './Sheet';

/** "Wolf II" */
export const mjestoRanga = (liga: number, divizija: number) => `${LIGE[liga][0]} ${DIVIZIJE[divizija]}`;
const tisuce = (n: number) => n.toLocaleString('en');
const daniDo = (d: Date) => Math.max(0, Math.ceil((d.getTime() - Date.now()) / 864e5));
const ISKRE = ['var(--gold)', 'var(--primary)', 'var(--emerald)', 'var(--diamond)', 'var(--platinum)', 'var(--mythic)'];

/**
 * What you last saw of the ladder, kept on this phone: a league higher than that plays the promotion once, a new season
 * says where the reset put you.
 */
function useNovo(r: StanjeRanga): { promaknut: boolean; novaSezona: boolean } {
  const kljuc = 'rang-vidjen';
  const [prije] = useState<{ sezona: number; liga: number } | null>(() => {
    try { return JSON.parse(localStorage.getItem(kljuc) ?? 'null'); } catch { return null; }
  });
  useEffect(() => {
    try { localStorage.setItem(kljuc, JSON.stringify({ sezona: r.sezona.broj, liga: r.liga })); } catch { /* private mode */ }
  }, [r.sezona.broj, r.liga]);
  if (!prije) return { promaknut: false, novaSezona: false };
  return { promaknut: prije.sezona === r.sezona.broj && r.liga > prije.liga, novaSezona: prije.sezona < r.sezona.broj };
}

/** Your league, division and bar; the boss when it's waiting; the shield; the season. */
export function RangHero({ r }: { r: StanjeRanga }) {
  const { promaknut, novaSezona } = useNovo(r);
  const [naziv] = LIGE[r.liga];
  const vrh = r.liga === ZADNJA_LIGA && r.divizija === 2;
  const posto = vrh ? 100 : Math.min(100, (r.xp / r.velicina) * 100);
  const sljedece = r.divizija < 2 ? mjestoRanga(r.liga, r.divizija + 1) : r.liga < ZADNJA_LIGA ? `${LIGE[r.liga + 1][0]} League` : null;
  const najbolje = mjestoRanga(r.najbolje.liga, r.najbolje.divizija);
  return (
    <>
      {novaSezona && (
        <div className="red" style={{ gap: 10, padding: '10px 12px', borderRadius: 12, background: 'var(--reward-soft)' }} role="status">
          <Ikona ime="zastava" velicina={18} />
          <span style={{ fontSize: 14 }}><strong>Season {r.sezona.broj} has begun.</strong> The reset put you at half your league: {LIGE[r.pocetnaLiga][0]} III. Climb back.</span>
        </div>
      )}
      <section className={`liga-hero rang-hero${promaknut ? ' slavi' : ''}`} style={{ '--liga': bojaLige(r.liga) } as CSSProperties} role={promaknut ? 'status' : undefined}>
        {promaknut && <span className="or-zatamni" aria-hidden="true" />}
        {promaknut && ISKRE.concat(ISKRE, ISKRE).map((c, i) => {
          const kut = (i / 18) * Math.PI * 2;
          return <span key={i} className="iskra-lige" aria-hidden="true" style={{ '--dx': `${Math.cos(kut) * (100 + (i % 3) * 34)}px`, '--dy': `${Math.sin(kut) * (80 + (i % 4) * 20)}px`, '--c': c, '--d': `${1.05 + (i % 5) * 0.06}s` } as CSSProperties} />;
        })}
        <GrbLige liga={r.liga} velicina={132} sjaj />
        {promaknut && <span className="or-bljesak" aria-hidden="true" />}
        {promaknut && <span className="oznaka-promaknut"><Ikona ime="gore" velicina={14} />Promoted</span>}
        {promaknut ? <h2 className="liga-hero-dobrodoslica">Welcome to {naziv} League</h2> : <span className="liga-hero-naziv">League {r.liga + 1} of {LIGE.length}</span>}
        <span className="liga-hero-mjesto">{naziv} <span className="rang-divizija">{DIVIZIJE[r.divizija]}</span></span>
        {r.boss ? <BossTraka r={r} /> : (
          <div className="rang-traka-okvir" aria-label={vrh ? `${tisuce(r.xp)} XP in Dragon I` : `${r.xp} of ${r.velicina} XP to ${sljedece}`}>
            <div className="rang-traka"><span style={{ width: `${posto}%` }} /></div>
            <div className="red razmak rang-traka-tekst">
              <span><strong>{tisuce(r.xp)}</strong>{vrh ? ' XP · no top here' : ` / ${tisuce(r.velicina)} XP`}</span>
              {sljedece && (
                <span className="red" style={{ gap: 6 }}>
                  {r.divizija === 2 && <GrbLige liga={r.liga + 1} velicina={22} zakljucan />}
                  {r.divizija < 2 ? sljedece : `Boss: ${LIGE[r.liga + 1][0]}`}
                </span>
              )}
            </div>
          </div>
        )}
        <div className="liga-hero-stat">
          <span>Season {r.sezona.broj} · {daniDo(r.sezona.do)} days left</span>
          {(r.najbolje.liga !== r.liga || r.najbolje.divizija !== r.divizija) && <span>Best: <strong>{najbolje}</strong></span>}
          {r.stit && <span className="dolje"><Ikona ime="stit" velicina={14} />Shield until {formatDatum(new Date(`${r.stit}T12:00:00`), true)}</span>}
        </div>
      </section>
      {r.boss && <BossKartica r={r} />}
      {r.stit && !r.boss && (
        <section className="kartica uska" style={{ gap: 4 }}>
          <strong>Your shield is up</strong>
          <span className="sporedno" style={{ fontSize: 14 }}>
            You're at 0 in division III. Train before the shield ends, or the next missed workout drops you to {r.liga > 0 ? `${LIGE[r.liga - 1][0]} I` : 'nowhere: Mouse is the floor'}.
          </span>
        </section>
      )}
    </>
  );
}

/** The boss in the hero: its crest, the PRs it still needs, the workouts it waits for. */
function BossTraka({ r }: { r: StanjeRanga }) {
  const b = r.boss!;
  const ostalo = TRENINGA_ZA_BOSSA - b.treninga;
  return (
    <div className="boss-traka">
      <span className="boss-oznaka">Boss</span>
      <div className="red" style={{ gap: 12, justifyContent: 'center' }}>
        <GrbLige liga={b.liga} velicina={56} />
        <span className="stup" style={{ gap: 4, alignItems: 'flex-start', textAlign: 'left' }}>
          <strong>{LIGE[b.liga][0]} guards the gate</strong>
          <span className="boss-zivot" aria-label={`${b.pr.length} of ${b.potrebno} PRs`}>
            {Array.from({ length: b.potrebno }, (_, i) => <span key={i} className={i < b.pr.length ? 'pogoden' : ''} />)}
          </span>
          <span className="sporedno mali">{ostalo === 1 ? 'Last workout' : `${ostalo} workouts left`}</span>
        </span>
      </div>
    </div>
  );
}

/** How to beat the boss, with the best sets of your most trained lifts to aim at. */
function BossKartica({ r }: { r: StanjeRanga }) {
  const { p, pr } = useStanje();
  const b = r.boss!;
  const mete = (() => {
    const od = new Date(Date.now() - 28 * 864e5);
    const serije = serijeGotovih(p).filter((s) => !s.zagrijavanje && new Date(s.datum) >= od);
    const koliko = new Map<string, number>();
    for (const s of serije) if (p.vjezbe.get(s.vjezbaId)?.tip !== 'vrijeme') koliko.set(s.vjezbaId, (koliko.get(s.vjezbaId) ?? 0) + 1);
    const najbolje = najboljePoVjezbi(serijeGotovih(p), p.vjezbe, undefined, undefined, pr.kilaza);
    return [...koliko].sort((a, c) => c[1] - a[1]).map(([id]) => id).filter((id) => !b.pr.includes(id) && najbolje.get(id)).slice(0, 3)
      .map((id) => ({ v: p.vjezbe.get(id)!, s: najbolje.get(id)!.serija }));
  })();
  const treba = b.potrebno - b.pr.length;
  return (
    <section className="kartica" style={{ gap: 10 }}>
      <div className="stup" style={{ gap: 2 }}>
        <h2 style={{ fontSize: 18 }}>Beat the {LIGE[b.liga][0]}</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>
          {treba === 1 ? 'One more new PR' : `${treba} more new PRs, each on a different exercise,`} within {TRENINGA_ZA_BOSSA - b.treninga === 1 ? 'your next workout' : `${TRENINGA_ZA_BOSSA - b.treninga} workouts`} and you go up to {LIGE[b.liga][0]} League. Until then your bar waits, full.
        </span>
      </div>
      {mete.length > 0 && (
        <ul className="stup boss-mete" aria-label="PRs to aim at">
          {mete.map(({ v, s }) => (
            <li key={v.id} className="red razmak">
              <span style={{ fontWeight: 600, minWidth: 0 }}>{v.naziv}</span>
              <span className="sporedno mali" style={{ whiteSpace: 'nowrap' }}>best {s.kg ? `${s.kg} × ` : ''}{s.ponavljanja ?? s.sekunde}</span>
            </li>
          ))}
        </ul>
      )}
      <span className="sporedno mali">A PR is a new best estimated 1RM: more weight, or more reps at the same weight. The first time with an exercise doesn't count.</span>
    </section>
  );
}

/** The leagues as a path, then how the ladder works behind a question mark. */
export function PutIPravila({ liga }: { liga: number }) {
  const [otvoreno, setOtvoreno] = useState(false);
  return (
    <section className="kartica" style={{ gap: 12 }}>
      <div className="red razmak">
        <h2 style={{ fontSize: 18 }}>Eight leagues to climb</h2>
        <button type="button" className="info-gumb" aria-label="How leagues work" onClick={() => setOtvoreno(true)}>?</button>
      </div>
      <PutLiga liga={liga} />
      {otvoreno && (
        <Sheet naslov="How leagues work" onZatvori={() => setOtvoreno(false)}>
          <ul className="pravila-popis">
            <li>Every league has three divisions, III to I. Your XP fills the bar; a full bar takes you straight to the next division.</li>
            <li>Bars get longer as you climb: {VELICINA_DIVIZIJE[0]} XP a division in Mouse, {tisuce(VELICINA_DIVIZIJE[ZADNJA_LIGA])} in Dragon.</li>
            <li>At the top of division I the next league's boss waits: new PRs on {PR_ZA_BOSSA[1]} to {PR_ZA_BOSSA[ZADNJA_LIGA]} different exercises within {TRENINGA_ZA_BOSSA} workouts. Lose, and the bar drops to 75% for a rematch.</li>
            <li>A missed planned workout costs {KAZNA} XP off the bar. Rest weeks never do. At 0 in division III a 7-day shield holds before you drop a league.</li>
            <li>Seasons end on 1 January and 1 July. Everyone keeps half their league, rounded up: Dragon goes back to Eagle.</li>
            <li>Dragon I has no top. The {BROJ_LEGENDI} Dragons with the most XP are the Legends.</li>
            <li>Most XP comes from effective sets: hard sets close to failure count in full, a heavier load a little more, and past about 6 sets one muscle earns less and less.</li>
          </ul>
          <button type="button" className="gumb" onClick={() => setOtvoreno(false)}>Got it</button>
        </Sheet>
      )}
    </section>
  );
}

function RedPoretka({ c }: { c: RedRanga }) {
  return (
    <li className={`red-lige${c.ja ? ' ja' : ''}`}>
      <span className="red-lige-mjesto">{c.mjesto}</span>
      <Avatar ime={c.ime} ja={c.ja} />
      <span className="stup" style={{ gap: 0, flex: 1, minWidth: 0 }}>
        <span className="red-lige-ime">{c.ime}{c.ja ? ' · you' : ''}</span>
        {c.rang && <span className="sporedno mali">{c.rang}</span>}
      </span>
      <span className="red" style={{ gap: 6, whiteSpace: 'nowrap', fontWeight: 600, fontSize: 14 }}>
        <GrbLige liga={c.liga} velicina={22} />{mjestoRanga(c.liga, c.divizija)}
      </span>
    </li>
  );
}

/** The season's standings: where you are among everyone, who's around you, the top and the Legends. */
export function Poredak({ s }: { s: RangServer }) {
  const oko = s.oko ?? [];
  const vrh = (s.vrh ?? []).filter((c) => !oko.some((o) => o.mjesto === c.mjesto));
  return (
    <>
      <section className="kartica" style={{ gap: 8 }}>
        <div className="red razmak" style={{ alignItems: 'flex-end' }}>
          <h2 style={{ fontSize: 18 }}>This season</h2>
          {s.mjesto && <span className="sporedno"><strong style={{ color: 'var(--text)' }}>{redni(s.mjesto)}</strong> of {tisuce(s.od)}</span>}
        </div>
        {vrh.length > 0 && (
          <>
            <span className="oznaka">At the top</span>
            <ol className="lista-lige">{vrh.map((c) => <RedPoretka key={c.mjesto} c={c} />)}</ol>
          </>
        )}
        {oko.length > 0 ? (
          <>
            {vrh.length > 0 && <span className="oznaka">Around you</span>}
            <ol className="lista-lige">{oko.map((c) => <RedPoretka key={c.mjesto} c={c} />)}</ol>
          </>
        ) : <span className="sporedno" style={{ fontSize: 14 }}>Finish a workout and you're on the board.</span>}
      </section>
      {s.legende && s.legende.length > 0 && (
        <section className="kartica legende" style={{ gap: 8 }}>
          <div className="red" style={{ gap: 10 }}>
            <GrbLige liga={ZADNJA_LIGA} velicina={34} sjaj />
            <span className="stup" style={{ gap: 0 }}>
              <h2 style={{ fontSize: 18 }}>Legends</h2>
              <span className="sporedno mali">The {BROJ_LEGENDI} Dragons with the most XP this season</span>
            </span>
          </div>
          <ol className="lista-lige">
            {s.legende.map((c) => (
              <li key={c.mjesto} className={`red-lige${c.ja ? ' ja' : ''}`}>
                <span className="red-lige-mjesto">{c.mjesto}</span>
                <Avatar ime={c.ime} ja={c.ja} />
                <span className="red-lige-ime" style={{ flex: 1 }}>{c.ime}{c.ja ? ' · you' : ''}</span>
                <span style={{ fontWeight: 700 }}>{tisuce(c.xp)} XP</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

/** The small league card on Today: crest, place and bar. */
export function RangKratko({ r }: { r: StanjeRanga }) {
  const vrh = r.liga === ZADNJA_LIGA && r.divizija === 2;
  return (
    <>
      <span className="sporedno mali">League · season {r.sezona.broj}</span>
      <span className="red broj" style={{ fontSize: 20, gap: 6 }}><GrbLige liga={r.liga} velicina={26} />{mjestoRanga(r.liga, r.divizija)}</span>
      <div className="traka"><span style={{ width: `${vrh ? 100 : Math.min(100, (r.xp / r.velicina) * 100)}%`, background: bojaLige(r.liga) }} /></div>
      <span className="sporedno mali">
        {r.boss ? `Boss: ${r.boss.pr.length} of ${r.boss.potrebno} PRs` : vrh ? `${tisuce(r.xp)} XP` : `${tisuce(r.xp)} / ${tisuce(r.velicina)} XP`}
      </span>
    </>
  );
}

/** After a workout: what it did on the ladder, the bar filling from where it was. */
export function RangNakonTreninga({ prije, poslije, xp }: { prije: StanjeRanga; poslije: StanjeRanga; xp: number }) {
  const [puni, setPuni] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setPuni(true), 300); return () => window.clearTimeout(t); }, []);
  const gore = poslije.liga > prije.liga;
  const novaDivizija = !gore && poslije.divizija > prije.divizija && poslije.liga === prije.liga;
  const bossDosao = !prije.boss && poslije.boss;
  const bossPao = prije.boss && !poslije.boss && !gore;
  const istaTraka = poslije.liga === prije.liga && poslije.divizija === prije.divizija;
  const od = istaTraka ? Math.min(100, (prije.xp / prije.velicina) * 100) : 0;
  const do_ = poslije.boss ? 100 : poslije.liga === ZADNJA_LIGA && poslije.divizija === 2 ? 100 : Math.min(100, (poslije.xp / poslije.velicina) * 100);
  const poruka = gore ? `Boss beaten: welcome to ${LIGE[poslije.liga][0]} League!`
    : bossPao ? 'The boss won this time. Your bar is at 75%: fill it for a rematch.'
      : bossDosao ? `Division I full! ${LIGE[poslije.boss!.liga][0]} guards the gate: ${poslije.boss!.potrebno === 1 ? 'a new PR' : `${poslije.boss!.potrebno} new PRs`} within ${TRENINGA_ZA_BOSSA} workouts.`
        : poslije.boss ? `Boss: ${poslije.boss.pr.length} of ${poslije.boss.potrebno} PRs, ${TRENINGA_ZA_BOSSA - poslije.boss.treninga} workouts left.`
          : novaDivizija ? `Up to ${mjestoRanga(poslije.liga, poslije.divizija)}!`
            : `${tisuce(poslije.velicina - poslije.xp)} XP to ${poslije.divizija < 2 ? mjestoRanga(poslije.liga, poslije.divizija + 1) : 'the boss'}.`;
  return (
    <section className={`kartica rang-nakon${gore || novaDivizija ? ' slavi' : ''}`} style={{ gap: 8, '--liga': bojaLige(poslije.liga) } as CSSProperties}>
      <div className="red razmak">
        <span className="red" style={{ gap: 10 }}>
          <GrbLige liga={poslije.liga} velicina={40} sjaj={gore} />
          <span className="stup" style={{ gap: 0 }}>
            <span className="sporedno mali">League</span>
            <strong style={{ fontSize: 18 }}>{mjestoRanga(poslije.liga, poslije.divizija)}</strong>
          </span>
        </span>
        {xp > 0 && !prije.boss && <strong className="rang-plus">+{xp} XP</strong>}
      </div>
      <div className="rang-traka"><span style={{ width: `${puni ? do_ : od}%` }} /></div>
      <span style={{ fontSize: 14 }}>{poruka}</span>
    </section>
  );
}
