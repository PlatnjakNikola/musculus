import { imeIOprema, mn, opisSerije, tisuce } from '../lib/format';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useStanje } from '../kontekst';
import { najboljePoVjezbi } from '../lib/analiza';
import type { RangServer, RedRanga } from '../lib/liga';
import {
  BROJ_LEGENDI, KAZNA, ligaNakonReseta, POCETAK_RANGA, PR_ZA_BOSSA, TRENINGA_ZA_BOSSA, VELICINA_DIVIZIJE, ZADNJA_LIGA, type Boss, type StanjeRanga
} from '../lib/rangLiga';
import type { TipXp } from '../types';
import { serijeGotovih } from '../stanje';
import { KARDIO_UMJESTO_TRENINGA, posteniBodovi } from '../lib/rad';
import { LIGA_VIDJENA } from '../lib/otvoreno';
import { RAD, XP } from '../lib/xp';
import { formatDatum } from '../lib/vrijeme';
import { ImeVjezbe } from './ImeVjezbe';
import { Ikona } from './Ikona';
import { CrticeTreninga, Pecati, stoTreba, TrakaLige } from './LigaBoss';
import { LIGE } from './LigaDijelovi';
import { Avatar, bojaLige, GrbLige, Mjesto, Podij, PutLiga, redni, Svjetla } from './LigaPrikaz';
import { ISKRE, Prizor } from './Prizor';
import { ProsleSezone } from './ProsleSezone';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

/** The same place in words, for labels read out loud. */
export const mjestoRanga = (liga: number, divizija: number) => prevedi('{0}, division {1} of 3', LIGE[liga][0], divizija + 1);
const daniDo = (d: Date) => Math.max(0, Math.ceil((d.getTime() - Date.now()) / 864e5));
/**
 * What you last saw of the ladder, kept on this phone: a league higher than that plays the promotion once, a boss you
 * haven't met yet wakes up in front of you, a new season says where the reset put you.
 */
function useNovo(r: StanjeRanga): { promaknut: boolean; novaSezona: boolean; budi: boolean } {
  const boss = r.boss?.liga;
  const [prije] = useState<{ sezona: number; liga: number; boss?: number } | null>(() => {
    try { return JSON.parse(localStorage.getItem(LIGA_VIDJENA) ?? 'null'); } catch { return null; }
  });
  useEffect(() => {
    try { localStorage.setItem(LIGA_VIDJENA, JSON.stringify({ sezona: r.sezona.broj, liga: r.liga, boss })); } catch { /* private mode */ }
  }, [r.sezona.broj, r.liga, boss]);
  if (!prije) return { promaknut: false, novaSezona: false, budi: false };
  return { promaknut: prije.sezona === r.sezona.broj && r.liga > prije.liga, novaSezona: prije.sezona < r.sezona.broj, budi: !!boss && prije.boss !== boss };
}

/**
 * Your league on a card in its own colour, the way up under it. The next league stays out of sight until your third light: then its
 * boss sits on the card's edge in shadow, and a full bar wakes it. Tap the crest for the details.
 */
export function RangHero({ r, mjesto }: { r: StanjeRanga; mjesto?: { mjesto: number; od: number } | null }) {
  const { promaknut, novaSezona, budi } = useNovo(r);
  // A tap lifts the crest out of the hero into the full-screen reveal; it flies back here when the details close.
  const [detalji, setDetalji] = useState(false);
  const grb = useRef<HTMLSpanElement>(null);
  const otvori = () => setDetalji(true);
  const [naziv] = LIGE[r.liga];
  const vrh = r.liga === ZADNJA_LIGA && r.divizija === 2;
  const sljedece = r.divizija < 2 ? mjestoRanga(r.liga, r.divizija + 1) : prevedi('the {0} boss', LIGE[Math.min(ZADNJA_LIGA, r.liga + 1)][0]);
  const uSjeni = !r.boss && r.divizija === 2 && r.liga < ZADNJA_LIGA;
  const straza = r.boss?.liga ?? r.liga + 1;
  return (
    <>
      {novaSezona && (
        <div className="red" style={{ gap: 12, padding: '12px 12px', borderRadius: 12, background: 'var(--reward-soft)' }} role="status">
          <Ikona ime="kalendar" velicina={18} />
          <span style={{ fontSize: '.875rem' }}>{prevediRedak('{0} The reset put you at half your league: {1}, first light.', <strong>{prevedi('Season {0} has begun.', r.sezona.broj)}</strong>, LIGE[r.pocetnaLiga][0])}</span>
        </div>
      )}
      <div className={`liga-sve${r.boss ? ' budan' : ''}${budi ? ' budi' : ''}`} style={{ '--boss': bojaLige(straza) } as CSSProperties}>
        {r.boss && <i className="boss-boja" aria-hidden="true" />}
        <section className={`liga-hero${promaknut ? ' slavi' : ''}${r.boss || uSjeni ? ' na-rubu' : ''}`} style={{ '--liga': bojaLige(r.liga) } as CSSProperties} role={promaknut ? 'status' : undefined}>
          {promaknut && <span className="or-zatamni" aria-hidden="true" />}
          {promaknut && ISKRE.concat(ISKRE, ISKRE).map((c, i) => {
            const kut = (i / 18) * Math.PI * 2;
            return <span key={i} className="iskra-lige" aria-hidden="true" style={{ '--dx': `${Math.cos(kut) * (100 + (i % 3) * 34)}px`, '--dy': `${Math.sin(kut) * (80 + (i % 4) * 20)}px`, '--c': c, '--d': `${1.05 + (i % 5) * 0.06}s` } as CSSProperties} />;
          })}
          <button type="button" className="grb-gumb" onClick={otvori} aria-label={prevedi('{0}: league details', mjestoRanga(r.liga, r.divizija))}>
            <span ref={grb} className={`grb-udarac${detalji ? ' skriven' : ''}`}><GrbLige liga={r.liga} divizija={r.divizija} velicina={150} sjaj /></span>
          </button>
          {promaknut && <span className="or-bljesak" aria-hidden="true" />}
          {promaknut ? <span className="oznaka-promaknut">{prevedi('Promoted')}</span> : <span className="liga-hero-naziv">{prevedi('League {0} of {1}', r.liga + 1, LIGE.length)}</span>}
          <button type="button" className="liga-hero-mjesto liga-hero-gumb" onClick={otvori} tabIndex={-1} aria-hidden="true">
            {naziv}
          </button>
        </section>
        {r.boss ? (
          <section className="liga-dolje boss-dio" aria-label={prevedi('The {0} boss', LIGE[straza][0])}>
            <span className="boss-grb"><GrbLige liga={straza} velicina={116} sjaj /></span>
            <h2>{prevedi('Beat the {0}', LIGE[straza][0])}</h2>
            <span>{stoTreba(r.boss)}</span>
            <Pecati od={r.boss.potrebno} imam={r.boss.pr.length} />
            <CrticeTreninga od={r.boss.rok} ostalo={r.boss.rok - r.boss.treninga} />
          </section>
        ) : (
          <div className={`liga-dolje${uSjeni ? ' sjena' : ''}`} role="group" aria-label={vrh ? prevedi('{0} XP in Dragon I', tisuce(r.xp)) : prevedi('{0} of {1} XP to {2}', r.xp, r.velicina, sljedece)}>
            {uSjeni && <span className="boss-grb"><GrbLige liga={straza} velicina={100} /></span>}
            <TrakaLige r={r} />
            <span className="sporedno">{uSjeni ? prevedi('Fill the bar to wake the {0}', LIGE[straza][0]) : prevedi('Season {0} · {1} left', r.sezona.broj, mn(daniDo(r.sezona.do), 'day'))}</span>
            {(r.najbolje.liga !== r.liga || r.najbolje.divizija !== r.divizija) && <span className="sporedno">{prevedi('Best this season:')}{' '}<strong><Mjesto liga={r.najbolje.liga} divizija={r.najbolje.divizija} velicina={7} /></strong></span>}
            {r.stit && <span className="red" style={{ gap: 8, color: 'var(--danger)' }}><Ikona ime="stit" velicina={16} />{prevedi('Shield until {0}', formatDatum(new Date(`${r.stit}T12:00:00`), true))}</span>}
          </div>
        )}
      </div>
      {detalji && <RangDetalji r={r} mjesto={mjesto ?? null} izvor={() => grb.current?.getBoundingClientRect() ?? null} onZatvori={() => setDetalji(false)} />}
      {r.boss && <BossMete b={r.boss} />}
      {r.stit && !r.boss && (
        <section className="kartica uska" style={{ gap: 4 }}>
          <strong>{prevedi('Your shield is up')}</strong>
          <span className="sporedno" style={{ fontSize: '.875rem' }}>
            {prevedi('You\'re at 0 with one light. Train before the shield ends, or the next missed workout drops you to')}{' '}{r.liga > 0 ? <Mjesto liga={r.liga - 1} divizija={2} velicina={7} /> : prevedi('nowhere: Mouse is the floor')}.
          </span>
        </section>
      )}
    </>
  );
}

const IZVORI_XP: Record<TipXp, string> = {
  trening: prevedi('Planned workouts'), dodatni: prevedi('Extra workouts'), rad: prevedi('Hard sets'), zagrijavanje: prevedi('Warm-up and mobility'), trup: prevedi('Core work'),
  oporavak: prevedi('Recovery days'), rekord: prevedi('PRs'), tjedni_cilj: prevedi('Weekly goal'), mjerenje: prevedi('Measurements'), test: prevedi('Fitness tests')
};

function Plocica({ naslov, children }: { naslov: string; children: ReactNode }) {
  return (
    <div className="rd-plocica">
      <span className="sporedno mali">{naslov}</span>
      <strong>{children}</strong>
    </div>
  );
}

/** Everything about your place on the ladder: the way up, the season so far, where the XP came from, misses, the reset. */
function RangDetalji({ r, mjesto, izvor, onZatvori }: {
  r: StanjeRanga; mjesto: { mjesto: number; od: number } | null; izvor: () => DOMRect | null; onZatvori: () => void;
}) {
  const { p } = useStanje();
  const naziv = LIGE[r.liga][0];
  const vrh = r.liga === ZADNJA_LIGA && r.divizija === 2;
  const sezona = useMemo(() => {
    const od = Math.max(r.sezona.od.getTime(), POCETAK_RANGA.getTime());
    const doo = r.sezona.do.getTime();
    const u = p.xp.filter((x) => { const t = new Date(x.datum).getTime(); return t >= od && t < doo && x.xp > 0; });
    const poIzvoru = new Map<TipXp, number>();
    for (const x of u) poIzvoru.set(x.tip, (poIzvoru.get(x.tip) ?? 0) + x.xp);
    const treninzi = new Set(p.treninzi.filter((t) => t.zavrseno && !t.vrsta && t.id !== undefined && new Date(t.datum).getTime() >= od && new Date(t.datum).getTime() < doo).map((t) => t.id!));
    const izTreninga = u.filter((x) => x.treningId !== undefined && treninzi.has(x.treningId)).reduce((a, x) => a + x.xp, 0);
    return {
      izvori: [...poIzvoru].sort((a, b) => b[1] - a[1]),
      treninga: treninzi.size,
      prosjek: treninzi.size ? Math.round(izTreninga / treninzi.size) : 0
    };
  }, [p.xp, p.treninzi, r.sezona]);
  const najviseIzvor = sezona.izvori[0]?.[1] ?? 0;
  const fali = r.velicina - r.xp;
  const sljedece = r.divizija < 2 ? <Mjesto liga={r.liga} divizija={r.divizija + 1} /> : null;
  const kaznaUkupno = r.kazne.reduce((a, k) => a + k.xp, 0);
  const nakonReseta = ligaNakonReseta(r.liga);
  return (
    <Prizor oznaka={mjestoRanga(r.liga, r.divizija)} boja={bojaLige(r.liga)} izvor={izvor} onZatvori={onZatvori} velicina={104}
      grb={(v, stoji) => <GrbLige liga={r.liga} divizija={stoji ? r.divizija : undefined} velicina={v} sjaj vrti={stoji} />}
      naslov={<>{naziv} <Svjetla divizija={r.divizija} velicina={13} /></>}
      podnaslov={<>{prevedi('League {0} of {1} · division {2} of 3{3}', r.liga + 1, LIGE.length, r.divizija + 1, mjesto ? ` · ${prevedi('{0} of {1}#place', redni(mjesto.mjesto), tisuce(mjesto.od))}` : '')}</>}>
      <section className="rd-dio" aria-label={prevedi('The way through {0}', naziv)}>
        <ol className="rd-put">
          {[0, 1, 2].map((d) => (
            <li key={d} className={d < r.divizija ? 'prosla' : d === r.divizija ? 'sada' : ''}>
              <span className="rd-cvor">{d < r.divizija ? <Ikona ime="kvacica" velicina={14} debljina={2.6} /> : d + 1}</span>
              <span className="mali"><Svjetla divizija={d} velicina={6} /></span>
            </li>
          ))}
          {r.liga < ZADNJA_LIGA && (
            <li className={r.boss ? 'sada boss' : 'boss'}>
              <span className="rd-cvor"><GrbLige liga={r.liga + 1} velicina={26} zakljucan={!r.boss} /></span>
              <span className="mali">{prevedi('Boss')}</span>
            </li>
          )}
        </ol>
        <span style={{ fontSize: '1rem' }}>
          {r.boss
            ? <>{prevediRedak('The {0} boss: {1} PRs, {2} left.', LIGE[r.boss.liga][0], <strong>{prevedi('{0} of {1}', r.boss.pr.length, r.boss.potrebno)}</strong>, mn(r.boss.rok - r.boss.treninga, 'workout'))}</>
            : vrh ? <>{prevedi('Every XP now counts toward the Legends.')}</>
              : sljedece ? <>{prevediRedak('{0} to', <strong>{tisuce(fali)} XP</strong>)}{' '}{sljedece}</>
                : <>{prevediRedak('{0} to the {1} boss: then {2} within {3} workouts takes you up.', <strong>{tisuce(fali)} XP</strong>, LIGE[r.liga + 1][0], PR_ZA_BOSSA[r.liga + 1] === 1 ? prevedi('a new PR') : prevedi('{0} new PRs', PR_ZA_BOSSA[r.liga + 1]), TRENINGA_ZA_BOSSA[r.liga + 1])}</>}
        </span>
        {!r.boss && !vrh && sezona.prosjek > 0 && (
          <span className="sporedno mali">{prevedi('At your average, about {0}', mn(Math.max(1, Math.ceil(fali / sezona.prosjek)), 'workout'))}.</span>
        )}
      </section>

      <section className="rd-dio">
        <h3 className="rd-naslov">{prevedi('Season {0} so far', r.sezona.broj)}</h3>
        <div className="rd-plocice">
          <Plocica naslov={prevedi('XP this season')}>{tisuce(r.xpSezone)}</Plocica>
          <Plocica naslov={prevedi('Workouts')}>{sezona.treninga}</Plocica>
          <Plocica naslov={prevedi('Average a workout')}>{sezona.prosjek ? `${sezona.prosjek} XP` : '–'}</Plocica>
          <Plocica naslov={prevedi('Best this season')}><Mjesto liga={r.najbolje.liga} divizija={r.najbolje.divizija} /></Plocica>
        </div>
      </section>

      {sezona.izvori.length > 0 && (
        <section className="rd-dio">
          <h3 className="rd-naslov">{prevedi('Where your XP came from')}</h3>
          <ul className="rd-izvori">
            {sezona.izvori.map(([tip, xp]) => (
              <li key={tip}>
                <span className="red razmak"><span>{IZVORI_XP[tip]}</span><strong className="tablicni">{tisuce(xp)} XP</strong></span>
                <span className="rd-izvor-traka"><span style={{ width: `${Math.max(3, (xp / najviseIzvor) * 100)}%` }} /></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rd-dio">
        <h3 className="rd-naslov">{prevedi('Missed workouts')}</h3>
        {r.kazne.length === 0
          ? <span className="sporedno" style={{ fontSize: '.875rem' }}>{prevedi('None this season. Each one costs {0} XP.', KAZNA)}</span>
          : (
            <span className="sporedno" style={{ fontSize: '.875rem' }}>
              {kaznaUkupno > 0 ? <strong style={{ color: 'var(--danger)' }}>−{tisuce(kaznaUkupno)} XP</strong> : prevedi('Nothing lost, the bar was at 0,')}{' '}{prevedi('from {0}, the last on {1}', mn(r.kazne.length, 'day'), formatDatum(new Date(`${r.kazne.at(-1)!.dan}T12:00:00`), true))}.
            </span>
          )}
        {r.stit && <span className="sporedno" style={{ fontSize: '.875rem' }}><Ikona ime="stit" velicina={14} />{' '}{prevedi('Shield until {0}', formatDatum(new Date(`${r.stit}T12:00:00`), true))}.</span>}
      </section>

      <section className="rd-dio">
        <h3 className="rd-naslov">{prevedi('Season end')}</h3>
        <span className="sporedno" style={{ fontSize: '.875rem' }}>
          {prevediRedak('{0} {1}, in {2} days. If it ended today, season {3} would start you in {4}{5}', formatDatum(r.sezona.do), r.sezona.do.getFullYear(), daniDo(r.sezona.do), r.sezona.broj + 1, <strong style={{ color: 'var(--text)' }}>{LIGE[nakonReseta][0]}</strong>, nakonReseta === r.liga ? '' : prevedi(': everyone keeps half their league'))}.
        </span>
      </section>
    </Prizor>
  );
}

/** What to beat it with: the best sets of your most trained lifts, and what counts. */
function BossMete({ b }: { b: Boss }) {
  const { p, pr } = useStanje();
  const mete = (() => {
    const od = new Date(Date.now() - 28 * 864e5);
    const serije = serijeGotovih(p).filter((s) => !s.zagrijavanje && new Date(s.datum) >= od);
    const koliko = new Map<string, number>();
    for (const s of serije) if (p.vjezbe.get(s.vjezbaId)?.tip !== 'vrijeme') koliko.set(s.vjezbaId, (koliko.get(s.vjezbaId) ?? 0) + 1);
    const najbolje = najboljePoVjezbi(serijeGotovih(p), p.vjezbe, undefined, undefined, pr.kilaza);
    return [...koliko].sort((a, c) => c[1] - a[1]).map(([id]) => id).filter((id) => !b.pr.includes(id) && najbolje.get(id)).slice(0, 3)
      .map((id) => ({ v: p.vjezbe.get(id)!, s: najbolje.get(id)!.serija }));
  })();
  return (
    <section className="kartica">
      <h2>{mete.length ? prevedi('PRs to aim at') : prevedi('What counts as a PR')}</h2>
      {mete.length > 0 && (
        <ul className="boss-mete" aria-label={prevedi('PRs to aim at')}>
          {mete.map(({ v, s }) => (
            <li key={v.id}>
              <strong><ImeVjezbe v={v} /></strong>
              <span className="sporedno mali">{imeIOprema(v)[1] && `${imeIOprema(v)[1]} · `}{prevedi('best {0}', opisSerije(s, v, true))}</span>
            </li>
          ))}
        </ul>
      )}
      <span className="sporedno mali">{b.potrebno > 1 && prevedi('Each PR has to be on a different exercise. ')}{prevedi('A PR is a new best estimated 1RM: more weight, or more reps at the same weight. The first time with an exercise doesn\'t count.')}</span>
    </section>
  );
}

/** "1 PR within 4 workouts, 2 within 6 or 3 within 8": each pair once, from the numbers themselves. */
const ROKOVI_BOSSA = [...new Map(PR_ZA_BOSSA.slice(1).map((n, i) => [n, TRENINGA_ZA_BOSSA[i + 1]]))]
  .map(([n, t], i, svi) => `${i === 0 ? '' : i === svi.length - 1 ? ` ${prevedi('or')} ` : ', '}${i === 0 ? prevedi('{0} PR within {1} workouts', n, t) : prevedi('{0} within {1}', n, t)}`).join('');

/** What stands behind the ladder, each one tap away: the leagues with their rules, the seasons that are over, and the season's best Dragons. */
export function PutIPravila({ liga, legende }: { liga: number; legende?: RedRanga[] | null }) {
  const [otvoreno, setOtvoreno] = useState<'pravila' | 'legende' | null>(null);
  return (
    <ul className="popis kartica postavke-popis">
      <li>
        <button type="button" className="popis-red postavka" onClick={() => setOtvoreno('pravila')}>
          <GrbLige liga={liga} velicina={32} />
          <span className="postavka-naziv">{prevedi('Leagues and rules')}</span>
          <span className="sporedno postavka-sada">{prevedi('{0} of {1}', liga + 1, LIGE.length)}</span>
          <Ikona ime="strelica" velicina={16} />
        </button>
      </li>
      <ProsleSezone />
      {!!legende?.length && (
        <li>
          <button type="button" className="popis-red postavka" onClick={() => setOtvoreno('legende')}>
            {/* Its horns reach past the medal: a bit smaller, so they stay clear of the name and of the row above. */}
            <span style={{ width: 32, display: 'grid', placeItems: 'center' }}><GrbLige liga={ZADNJA_LIGA} velicina={26} /></span>
            <span className="postavka-naziv">{prevedi('Legends')}</span>
            <span className="sporedno postavka-sada">{prevedi('top {0} Dragons', BROJ_LEGENDI)}</span>
            <Ikona ime="strelica" velicina={16} />
          </button>
        </li>
      )}
      {otvoreno === 'legende' && (
        <Sheet naslov={prevedi('Legends')} onZatvori={() => setOtvoreno(null)}>
          <span className="sporedno">{prevedi('The {0} Dragons with the most XP this season.', BROJ_LEGENDI)}</span>
          <Redovi redovi={legende!} desno={(c) => <strong className="poredak-xp">{tisuce(c.xp)} XP</strong>} />
        </Sheet>
      )}
      {otvoreno === 'pravila' && (
        <Sheet naslov={prevedi('How leagues work')} onZatvori={() => setOtvoreno(null)}>
          <PutLiga liga={liga} />
          <ul className="pravila-popis">
            <li>{prevedi('A league shows how much you train: every hard set earns XP.')}</li>
            <li>{prevedi('Every league has three lights. A full bar of XP lights the next one.')}</li>
            <li>{prevedi('A bar takes {0} XP in Mouse and {1} in Dragon.', VELICINA_DIVIZIJE[0], tisuce(VELICINA_DIVIZIJE[ZADNJA_LIGA]))}</li>
            <li>{prevedi('Three lights and a full bar bring the boss: {0}, each on a different exercise. Lose, and the bar drops to 75%.', ROKOVI_BOSSA)}</li>
            <li>{prevedi('While the boss waits, only PRs count. XP starts again in the next league.')}</li>
            <li>{prevedi('A missed planned workout costs {0} XP, unless you do {1} minutes of cardio that day. Rest weeks are free. At 0 with one light, a 7-day shield holds before you drop a league.', KAZNA, KARDIO_UMJESTO_TRENINGA)}</li>
            <li>{prevedi('Seasons end on 1 January and 1 July, and everyone keeps half their league: Dragon goes back to Eagle.')}</li>
            <li>{prevedi('Dragon I has no top. The {0} Dragons with the most XP are the Legends.', BROJ_LEGENDI)}</li>
            {posteniBodovi() ? (
              <>
                <li>{prevedi('A hard set is {0} XP. Heavier and closer to failure counts more, and a warm-up adds {1}', RAD.poSeriji, RAD.zagrijavanje * 100)}%.</li>
                <li>{prevedi('One muscle earns in full for 20 sets a week, half up to 30, then hardly anything.')}</li>
                <li>{prevedi('Finishing your own plan is {0} XP a week, and up to {1} new PRs a week earn {2} each.', XP.tjedniCilj, RAD.rekordaTjedno, XP.rekord)}</li>
              </>
            ) : <li>{prevedi('XP comes from hard sets, close to failure. Past about 6 sets one muscle earns less and less.')}</li>}
          </ul>
          <button type="button" className="gumb" onClick={() => setOtvoreno(null)}>{prevedi('Got it')}</button>
        </Sheet>
      )}
    </ul>
  );
}

/** A season standings row: place, face ringed in their league's colour, name and strength rank, and their league's crest
 * with its lights. The name gets all the room there is. */
function RedPoretka({ c, i, desno }: { c: RedRanga; i: number; desno?: ReactNode }) {
  return (
    <li className={`poredak-red${c.ja ? ' ja' : ''}${c.mjesto <= 3 ? ` m${c.mjesto}` : ''}`} aria-current={c.ja ? 'true' : undefined}
      style={{ '--liga': bojaLige(c.liga), '--i': i } as CSSProperties}>
      <span className="poredak-mjesto">{c.mjesto}</span>
      <span className="poredak-lice"><Avatar ime={c.ime} velicina={38} ja={c.ja} /></span>
      <span className="poredak-sredina">
        <span className="poredak-ime"><span className="poredak-ime-tekst">{c.ime}</span>{c.ja && <span className="poredak-ti">{prevedi('You')}</span>}</span>
        {c.rang && <span className="sporedno mali">{c.rang}</span>}
      </span>
      {desno ?? (
        <span className="poredak-liga">
          <span className="sr">{`${LIGE[c.liga][0]} `}</span>
          <GrbLige liga={c.liga} velicina={32} />
          <Svjetla divizija={c.divizija} velicina={7} />
        </span>
      )}
    </li>
  );
}

/** Rows in place order, with a quiet gap where places are skipped. */
function Redovi({ redovi, desno }: { redovi: RedRanga[]; desno?: (c: RedRanga) => ReactNode }) {
  return (
    <ol className="poredak">
      {redovi.map((c, i) => (
        <RedOdvojen key={c.mjesto} razmak={i > 0 && c.mjesto > redovi[i - 1].mjesto + 1}>
          <RedPoretka c={c} i={i} desno={desno?.(c)} />
        </RedOdvojen>
      ))}
    </ol>
  );
}

function RedOdvojen({ razmak, children }: { razmak: boolean; children: ReactNode }) {
  return <>{razmak && <li className="poredak-razmak" aria-hidden="true"><span /><span /><span /></li>}{children}</>;
}

/** Everyone in these parts of the ladder once, in order. */
export function naLjestvici(dijelovi: (RedRanga[] | null)[]): RedRanga[] {
  const svi = new Map<number, RedRanga>();
  for (const c of dijelovi.flatMap((x) => x ?? [])) svi.set(c.mjesto, c);
  return [...svi.values()].sort((a, b) => a.mjesto - b.mjesto);
}

/** The season's standings: the top three on the podium, then everyone the server sent in order. */
export function Poredak({ s }: { s: RangServer }) {
  const redovi = useMemo(() => naLjestvici([s.vrh, s.oko]), [s]);
  const vrh3 = redovi.filter((c) => c.mjesto <= 3);
  const podij = vrh3.length >= 2 && vrh3[0].mjesto === 1;
  const ostali = podij ? redovi.filter((c) => c.mjesto > 3) : redovi;
  return (
    <>
      <section className="kartica" style={{ gap: 12 }}>
        <div className="red razmak" style={{ alignItems: 'center' }}>
          <h2>{prevedi('This season')}</h2>
          {s.mjesto && <span className="poredak-cip">{prevediRedak('{0} of {1}', <strong>{redni(s.mjesto)}</strong>, tisuce(s.od))}</span>}
        </div>
        {podij && (
          <Podij prva={vrh3.map((c) => ({
            ime: c.ime, vrijednost: c.bodovi, tekst: <span style={{ '--liga': bojaLige(c.liga) } as CSSProperties}><Svjetla divizija={c.divizija} velicina={6} /></span>, ja: c.ja,
            ikona: <><span className="sr">{`${LIGE[c.liga][0]} `}</span><GrbLige liga={c.liga} velicina={24} /></>
          }))} />
        )}
        {ostali.length > 0 && <Redovi redovi={ostali} />}
        {redovi.length === 0 && <span className="sporedno" style={{ fontSize: '.875rem' }}>{prevedi('Finish a workout and you\'re on the board.')}</span>}
      </section>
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
  const poruka: ReactNode = gore ? prevedi('Boss beaten: welcome to {0} League!', LIGE[poslije.liga][0])
    : bossPao ? prevedi('The boss won this time. Your bar is at 75%: fill it for a rematch.')
      : bossDosao ? prevedi('All three lights on! {0} guards the gate: {1} within {2} workouts.', LIGE[poslije.boss!.liga][0], poslije.boss!.potrebno === 1 ? prevedi('a new PR') : prevedi('{0} new PRs', poslije.boss!.potrebno), poslije.boss!.rok)
        : poslije.boss ? prevedi('Boss: {0} of {1} PRs, {2} left.', poslije.boss.pr.length, poslije.boss.potrebno, mn(poslije.boss.rok - poslije.boss.treninga, 'workout'))
          : novaDivizija ? <>{prevedi('Another light on:')}{' '}<Mjesto liga={poslije.liga} divizija={poslije.divizija} /></>
            : <>{prevedi('{0} XP to', tisuce(poslije.velicina - poslije.xp))}{' '}{poslije.divizija < 2 ? <Mjesto liga={poslije.liga} divizija={poslije.divizija + 1} /> : prevedi('the boss')}</>;
  return (
    <section className={`kartica rang-nakon${gore || novaDivizija ? ' slavi' : ''}`} style={{ gap: 8, '--liga': bojaLige(poslije.liga) } as CSSProperties}>
      <div className="red razmak">
        <span className="red" style={{ gap: 12 }}>
          <GrbLige liga={poslije.liga} velicina={40} sjaj={gore} />
          <span className="stup" style={{ gap: 0 }}>
            <span className="sporedno mali">{prevedi('League')}</span>
            <strong style={{ fontSize: '1.25rem' }}><Mjesto liga={poslije.liga} divizija={poslije.divizija} velicina={9} /></strong>
          </span>
        </span>
        <span className="red">{xp > 0 && !prije.boss && <strong className="rang-plus">+{xp} XP</strong>}<span className="strelica-reda"><Ikona ime="strelica" velicina={16} /></span></span>
      </div>
      <div className="rang-traka"><span style={{ width: `${puni ? do_ : od}%` }} /></div>
      <span style={{ fontSize: '.875rem' }}>{poruka}</span>
    </section>
  );
}
