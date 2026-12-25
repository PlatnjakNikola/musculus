import { opisSerije, tisuce } from '../lib/format';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useStanje } from '../kontekst';
import { najboljePoVjezbi } from '../lib/analiza';
import type { RangServer, RedRanga } from '../lib/liga';
import {
  BROJ_LEGENDI, KAZNA, ligaNakonReseta, POCETAK_RANGA, PR_ZA_BOSSA, TRENINGA_ZA_BOSSA, VELICINA_DIVIZIJE, ZADNJA_LIGA, type StanjeRanga
} from '../lib/rangLiga';
import type { TipXp } from '../types';
import { serijeGotovih } from '../stanje';
import { KARDIO_UMJESTO_TRENINGA, posteniBodovi } from '../lib/rad';
import { RAD, XP } from '../lib/xp';
import { KONTAKT } from '../lib/pristanak';
import { formatDatum } from '../lib/vrijeme';
import { Ikona } from './Ikona';
import { RankIcon } from './RankIcon';
import { LIGE } from './LigaDijelovi';
import { Avatar, bojaLige, GrbLige, Mjesto, Podij, PutLiga, redni, Svjetla } from './LigaPrikaz';
import { ISKRE, Prizor } from './Prizor';
import { Sheet } from './Sheet';

/** The same place in words, for labels read out loud. */
export const mjestoRanga = (liga: number, divizija: number) => `${LIGE[liga][0]}, division ${divizija + 1} of 3`;
const daniDo = (d: Date) => Math.max(0, Math.ceil((d.getTime() - Date.now()) / 864e5));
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

/** Your league, division and bar; the boss when it's waiting; the shield; the season. Tap the crest for the details. */
export function RangHero({ r, mjesto }: { r: StanjeRanga; mjesto?: { mjesto: number; od: number } | null }) {
  const { promaknut, novaSezona } = useNovo(r);
  // A tap lifts the crest out of the hero into the full-screen reveal; it flies back here when the details close.
  const [detalji, setDetalji] = useState(false);
  const grb = useRef<HTMLSpanElement>(null);
  const otvori = () => setDetalji(true);
  const [naziv] = LIGE[r.liga];
  const vrh = r.liga === ZADNJA_LIGA && r.divizija === 2;
  const posto = vrh ? 100 : Math.min(100, (r.xp / r.velicina) * 100);
  const sljedece = r.divizija < 2 ? mjestoRanga(r.liga, r.divizija + 1) : r.liga < ZADNJA_LIGA ? `${LIGE[r.liga + 1][0]} League` : null;
  const najbolje = <Mjesto liga={r.najbolje.liga} divizija={r.najbolje.divizija} velicina={7} />;
  return (
    <>
      {novaSezona && (
        <div className="red" style={{ gap: 12, padding: '12px 12px', borderRadius: 12, background: 'var(--reward-soft)' }} role="status">
          <Ikona ime="kalendar" velicina={18} />
          <span style={{ fontSize: 14 }}><strong>Season {r.sezona.broj} has begun.</strong> The reset put you at half your league: {LIGE[r.pocetnaLiga][0]}, first light.</span>
        </div>
      )}
      <section className={`liga-hero ploca rang-hero${promaknut ? ' slavi' : ''}`} style={{ '--liga': bojaLige(r.liga) } as CSSProperties} role={promaknut ? 'status' : undefined}>
        {promaknut && <span className="or-zatamni" aria-hidden="true" />}
        {promaknut && ISKRE.concat(ISKRE, ISKRE).map((c, i) => {
          const kut = (i / 18) * Math.PI * 2;
          return <span key={i} className="iskra-lige" aria-hidden="true" style={{ '--dx': `${Math.cos(kut) * (100 + (i % 3) * 34)}px`, '--dy': `${Math.sin(kut) * (80 + (i % 4) * 20)}px`, '--c': c, '--d': `${1.05 + (i % 5) * 0.06}s` } as CSSProperties} />;
        })}
        <button type="button" className="grb-gumb" onClick={otvori} aria-label={`${mjestoRanga(r.liga, r.divizija)}: league details`}>
          <span ref={grb} className={`grb-udarac${detalji ? ' skriven' : ''}`}><GrbLige liga={r.liga} divizija={r.divizija} velicina={150} sjaj /></span>
        </button>
        {promaknut && <span className="or-bljesak" aria-hidden="true" />}
        {promaknut && <span className="oznaka-promaknut"><Ikona ime="gore" velicina={14} />Promoted</span>}
        {promaknut ? <h2 className="liga-hero-dobrodoslica">Welcome to {naziv} League</h2> : <span className="liga-hero-naziv">League {r.liga + 1} of {LIGE.length}</span>}
        <button type="button" className="liga-hero-mjesto liga-hero-gumb" onClick={otvori} tabIndex={-1} aria-hidden="true">
          {naziv}
        </button>
        {r.boss ? <BossTraka r={r} /> : (
          <div className="rang-traka-okvir" role="group" aria-label={vrh ? `${tisuce(r.xp)} XP in Dragon I` : `${r.xp} of ${r.velicina} XP to ${sljedece}`}>
            <div className="rang-traka"><span style={{ width: `${posto}%` }} /></div>
            <div className="red razmak rang-traka-tekst">
              <span><strong>{tisuce(r.xp)}</strong>{vrh ? ' XP · no top here' : ` / ${tisuce(r.velicina)} XP`}</span>
              {sljedece && (
                <span className="red" style={{ gap: 8 }}>
                  {r.divizija === 2 && <GrbLige liga={r.liga + 1} velicina={22} zakljucan />}
                  {r.divizija < 2 ? <Mjesto liga={r.liga} divizija={r.divizija + 1} velicina={7} /> : `Boss: ${LIGE[r.liga + 1][0]}`}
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
      {detalji && <RangDetalji r={r} mjesto={mjesto ?? null} izvor={() => grb.current?.getBoundingClientRect() ?? null} onZatvori={() => setDetalji(false)} />}
      {r.boss && <BossKartica r={r} />}
      {r.stit && !r.boss && (
        <section className="kartica uska" style={{ gap: 4 }}>
          <strong>Your shield is up</strong>
          <span className="sporedno" style={{ fontSize: 14 }}>
            You're at 0 with one light. Train before the shield ends, or the next missed workout drops you to {r.liga > 0 ? <Mjesto liga={r.liga - 1} divizija={2} velicina={7} /> : 'nowhere: Mouse is the floor'}.
          </span>
        </section>
      )}
    </>
  );
}

const IZVORI_XP: Record<TipXp, string> = {
  trening: 'Planned workouts', dodatni: 'Extra workouts', rad: 'Hard sets', zagrijavanje: 'Warm-up and mobility', trup: 'Core work',
  oporavak: 'Recovery days', rekord: 'PRs', tjedni_cilj: 'Weekly goal', mjerenje: 'Measurements', test: 'Fitness tests'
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
      podnaslov={<>League {r.liga + 1} of {LIGE.length} · division {r.divizija + 1} of 3{mjesto ? ` · ${redni(mjesto.mjesto)} of ${tisuce(mjesto.od)}` : ''}</>}>
      <section className="rd-dio" aria-label={`The way through ${naziv}`}>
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
              <span className="mali">Boss</span>
            </li>
          )}
        </ol>
        <span style={{ fontSize: 16 }}>
          {r.boss
            ? <>The {LIGE[r.boss.liga][0]} boss: <strong>{r.boss.pr.length} of {r.boss.potrebno}</strong> PRs, {TRENINGA_ZA_BOSSA - r.boss.treninga} {TRENINGA_ZA_BOSSA - r.boss.treninga === 1 ? 'workout' : 'workouts'} left.</>
            : vrh ? <>Every XP now counts toward the Legends.</>
              : sljedece ? <><strong>{tisuce(fali)} XP</strong> to {sljedece}</>
                : <><strong>{tisuce(fali)} XP</strong> to the {LIGE[r.liga + 1][0]} boss: then {PR_ZA_BOSSA[r.liga + 1] === 1 ? 'a new PR' : `${PR_ZA_BOSSA[r.liga + 1]} new PRs`} within {TRENINGA_ZA_BOSSA} workouts takes you up.</>}
        </span>
        {!r.boss && !vrh && sezona.prosjek > 0 && (
          <span className="sporedno mali">At your average, about {Math.max(1, Math.ceil(fali / sezona.prosjek))} {Math.ceil(fali / sezona.prosjek) <= 1 ? 'workout' : 'workouts'}.</span>
        )}
      </section>

      <section className="rd-dio">
        <h3 className="rd-naslov">Season {r.sezona.broj} so far</h3>
        <div className="rd-plocice">
          <Plocica naslov="XP this season">{tisuce(r.xpSezone)}</Plocica>
          <Plocica naslov="Workouts">{sezona.treninga}</Plocica>
          <Plocica naslov="Average a workout">{sezona.prosjek ? `${sezona.prosjek} XP` : '–'}</Plocica>
          <Plocica naslov="Best this season"><Mjesto liga={r.najbolje.liga} divizija={r.najbolje.divizija} /></Plocica>
        </div>
      </section>

      {sezona.izvori.length > 0 && (
        <section className="rd-dio">
          <h3 className="rd-naslov">Where your XP came from</h3>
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
        <h3 className="rd-naslov">Missed workouts</h3>
        {r.kazne.length === 0
          ? <span className="sporedno" style={{ fontSize: 14 }}>None this season. Each one costs {KAZNA} XP.</span>
          : (
            <span className="sporedno" style={{ fontSize: 14 }}>
              {kaznaUkupno > 0 ? <strong style={{ color: 'var(--danger)' }}>−{tisuce(kaznaUkupno)} XP</strong> : 'Nothing lost, the bar was at 0,'} from {r.kazne.length} {r.kazne.length === 1 ? 'day' : 'days'}, the last on {formatDatum(new Date(`${r.kazne.at(-1)!.dan}T12:00:00`), true)}.
            </span>
          )}
        {r.stit && <span className="sporedno" style={{ fontSize: 14 }}><Ikona ime="stit" velicina={14} /> Shield until {formatDatum(new Date(`${r.stit}T12:00:00`), true)}.</span>}
      </section>

      <section className="rd-dio">
        <h3 className="rd-naslov">Season end</h3>
        <span className="sporedno" style={{ fontSize: 14 }}>
          {formatDatum(r.sezona.do)} {r.sezona.do.getFullYear()}, in {daniDo(r.sezona.do)} days. If it ended today, season {r.sezona.broj + 1} would start you in <strong style={{ color: 'var(--text)' }}>{LIGE[nakonReseta][0]}</strong>{nakonReseta === r.liga ? '' : ': everyone keeps half their league'}.
        </span>
      </section>
    </Prizor>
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
          <span className="boss-zivot" role="img" aria-label={`${b.pr.length} of ${b.potrebno} PRs`}>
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
    <section className="kartica" style={{ gap: 12 }}>
      <div className="stup" style={{ gap: 4 }}>
        <h2>Beat the {LIGE[b.liga][0]}</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>
          {treba === 1 ? 'One more new PR' : `${treba} more new PRs, each on a different exercise,`} within {TRENINGA_ZA_BOSSA - b.treninga === 1 ? 'your next workout' : `${TRENINGA_ZA_BOSSA - b.treninga} workouts`} and you go up to {LIGE[b.liga][0]} League. Until then your bar waits, full.
        </span>
      </div>
      {mete.length > 0 && (
        <ul className="stup boss-mete" aria-label="PRs to aim at">
          {mete.map(({ v, s }) => (
            <li key={v.id} className="red razmak">
              <span style={{ fontWeight: 600, minWidth: 0 }}>{v.naziv}</span>
              <span className="sporedno mali" style={{ whiteSpace: 'nowrap' }}>best {opisSerije(s, v, true)}</span>
            </li>
          ))}
        </ul>
      )}
      <span className="sporedno mali">A PR is a new best estimated 1RM: more weight, or more reps at the same weight. The first time with an exercise doesn't count.</span>
    </section>
  );
}

/** What stands behind the ladder, each one tap away: the leagues with their rules, and the season's best Dragons. */
export function PutIPravila({ liga, legende }: { liga: number; legende?: RedRanga[] | null }) {
  const { pr } = useStanje();
  const rang = pr.ukupno?.rang ?? 'gold';
  const [otvoreno, setOtvoreno] = useState<'pravila' | 'legende' | null>(null);
  return (
    <ul className="popis kartica postavke-popis">
      <li>
        <button type="button" className="popis-red postavka" onClick={() => setOtvoreno('pravila')}>
          <GrbLige liga={liga} velicina={32} />
          <span className="postavka-naziv">Leagues and rules</span>
          <span className="sporedno postavka-sada">{liga + 1} of {LIGE.length}</span>
          <Ikona ime="strelica" velicina={16} />
        </button>
      </li>
      {!!legende?.length && (
        <li>
          <button type="button" className="popis-red postavka" onClick={() => setOtvoreno('legende')}>
            <GrbLige liga={ZADNJA_LIGA} velicina={32} />
            <span className="postavka-naziv">Legends</span>
            <span className="sporedno postavka-sada">top {BROJ_LEGENDI} Dragons</span>
            <Ikona ime="strelica" velicina={16} />
          </button>
        </li>
      )}
      {otvoreno === 'legende' && (
        <Sheet naslov="Legends" onZatvori={() => setOtvoreno(null)}>
          <span className="sporedno">The {BROJ_LEGENDI} Dragons with the most XP this season.</span>
          <Redovi redovi={legende!} desno={(c) => <strong className="poredak-xp">{tisuce(c.xp)} XP</strong>} />
        </Sheet>
      )}
      {otvoreno === 'pravila' && (
        <Sheet naslov="How leagues work" onZatvori={() => setOtvoreno(null)}>
          {/* Each with its own crest, and the leagues under "League": two columns over eight crests read as four each. */}
          <ul className="rang-ili-liga">
            <li><RankIcon rang={rang} size={44} /><span><strong>Rank</strong>How strong you are: your best sets for your bodyweight.</span></li>
            <li><GrbLige liga={liga} velicina={44} /><span><strong>League</strong>How much you train: points for every hard set you do.</span></li>
          </ul>
          <PutLiga liga={liga} />
          <ul className="pravila-popis">
            <li>Every league has three lights. A full bar of XP lights the next one.</li>
            <li>A bar takes {VELICINA_DIVIZIJE[0]} XP in Mouse and {tisuce(VELICINA_DIVIZIJE[ZADNJA_LIGA])} in Dragon.</li>
            <li>Three lights and a full bar bring the boss: PRs on {PR_ZA_BOSSA[1]} to {PR_ZA_BOSSA[ZADNJA_LIGA]} exercises within {TRENINGA_ZA_BOSSA} workouts. Lose, and the bar drops to 75%.</li>
            <li>A missed planned workout costs {KAZNA} XP, unless you do {KARDIO_UMJESTO_TRENINGA} minutes of cardio that day. Rest weeks are free. At 0 with one light, a 7-day shield holds before you drop a league.</li>
            <li>Seasons end on 1 January and 1 July, and everyone keeps half their league: Dragon goes back to Eagle.</li>
            <li>Dragon I has no top. The {BROJ_LEGENDI} Dragons with the most XP are the Legends.</li>
            {posteniBodovi() ? (
              <>
                <li>A hard set is {RAD.poSeriji} XP. Heavier and closer to failure counts more, and a warm-up adds {RAD.zagrijavanje * 100}%.</li>
                <li>One muscle earns in full for 20 sets a week, half up to 30, then hardly anything.</li>
                <li>Finishing your own plan is {XP.tjedniCilj} XP a week, and up to {RAD.rekordaTjedno} new PRs a week earn {XP.rekord} each.</li>
              </>
            ) : <li>XP comes from hard sets, close to failure. Past about 6 sets one muscle earns less and less.</li>}
          </ul>
          <a className="sporedno mali red" style={{ minHeight: 44 }} href={`mailto:${KONTAKT}?subject=${encodeURIComponent('Musculus league report')}`}>Report a name or a result</a>
          <button type="button" className="gumb" onClick={() => setOtvoreno(null)}>Got it</button>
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
        <span className="poredak-ime"><span className="poredak-ime-tekst">{c.ime}</span>{c.ja && <span className="poredak-ti">You</span>}</span>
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

/** The season's standings: the top three on the podium, then everyone the server sent in order. */
export function Poredak({ s }: { s: RangServer }) {
  const redovi = useMemo(() => {
    const svi = new Map<number, RedRanga>();
    for (const c of [...(s.vrh ?? []), ...(s.oko ?? [])]) svi.set(c.mjesto, c);
    return [...svi.values()].sort((a, b) => a.mjesto - b.mjesto);
  }, [s]);
  const vrh3 = redovi.filter((c) => c.mjesto <= 3);
  const podij = vrh3.length >= 2 && vrh3[0].mjesto === 1;
  const ostali = podij ? redovi.filter((c) => c.mjesto > 3) : redovi;
  return (
    <>
      <section className="kartica" style={{ gap: 12 }}>
        <div className="red razmak" style={{ alignItems: 'center' }}>
          <h2>This season</h2>
          {s.mjesto && <span className="poredak-cip"><strong>{redni(s.mjesto)}</strong> of {tisuce(s.od)}</span>}
        </div>
        {podij && (
          <Podij prva={vrh3.map((c) => ({
            ime: c.ime, vrijednost: c.bodovi, tekst: <span style={{ '--liga': bojaLige(c.liga) } as CSSProperties}><Svjetla divizija={c.divizija} velicina={6} /></span>, ja: c.ja,
            ikona: <><span className="sr">{`${LIGE[c.liga][0]} `}</span><GrbLige liga={c.liga} velicina={24} /></>
          }))} />
        )}
        {ostali.length > 0 && <Redovi redovi={ostali} />}
        {redovi.length === 0 && <span className="sporedno" style={{ fontSize: 14 }}>Finish a workout and you're on the board.</span>}
      </section>
    </>
  );
}

/** The small league card on Today: crest, place and bar. */
export function RangKratko({ r }: { r: StanjeRanga }) {
  const vrh = r.liga === ZADNJA_LIGA && r.divizija === 2;
  return (
    <>
      <span className="sporedno mali red razmak">How much you train<span className="strelica-reda"><Ikona ime="strelica" velicina={16} /></span></span>
      <span className="red broj" style={{ fontSize: 'clamp(16px, 4.6vw, 20px)', whiteSpace: 'nowrap', gap: 8 }}><GrbLige liga={r.liga} velicina={28} /><Mjesto liga={r.liga} divizija={r.divizija} velicina={9} /></span>
      <div className="traka"><span style={{ width: `${vrh ? 100 : Math.min(100, (r.xp / r.velicina) * 100)}%`, background: bojaLige(r.liga) }} /></div>
      <span className="sporedno mali">
        {r.boss ? `Boss: ${r.boss.pr.length} of ${r.boss.potrebno} PRs` : vrh ? 'The top' : r.divizija < 2 ? <>Next: <Mjesto liga={r.liga} divizija={r.divizija + 1} velicina={7} /></> : `Next: ${LIGE[r.liga + 1][0]} boss`}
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
  const poruka: ReactNode = gore ? `Boss beaten: welcome to ${LIGE[poslije.liga][0]} League!`
    : bossPao ? 'The boss won this time. Your bar is at 75%: fill it for a rematch.'
      : bossDosao ? `All three lights on! ${LIGE[poslije.boss!.liga][0]} guards the gate: ${poslije.boss!.potrebno === 1 ? 'a new PR' : `${poslije.boss!.potrebno} new PRs`} within ${TRENINGA_ZA_BOSSA} workouts.`
        : poslije.boss ? `Boss: ${poslije.boss.pr.length} of ${poslije.boss.potrebno} PRs, ${TRENINGA_ZA_BOSSA - poslije.boss.treninga} workouts left.`
          : novaDivizija ? <>Another light on: <Mjesto liga={poslije.liga} divizija={poslije.divizija} /></>
            : <>{tisuce(poslije.velicina - poslije.xp)} XP to {poslije.divizija < 2 ? <Mjesto liga={poslije.liga} divizija={poslije.divizija + 1} /> : 'the boss'}</>;
  return (
    <section className={`kartica rang-nakon${gore || novaDivizija ? ' slavi' : ''}`} style={{ gap: 8, '--liga': bojaLige(poslije.liga) } as CSSProperties}>
      <div className="red razmak">
        <span className="red" style={{ gap: 12 }}>
          <GrbLige liga={poslije.liga} velicina={40} sjaj={gore} />
          <span className="stup" style={{ gap: 0 }}>
            <span className="sporedno mali">League</span>
            <strong style={{ fontSize: 20 }}><Mjesto liga={poslije.liga} divizija={poslije.divizija} velicina={9} /></strong>
          </span>
        </span>
        <span className="red">{xp > 0 && !prije.boss && <strong className="rang-plus">+{xp} XP</strong>}<span className="strelica-reda"><Ikona ime="strelica" velicina={16} /></span></span>
      </div>
      <div className="rang-traka"><span style={{ width: `${puni ? do_ : od}%` }} /></div>
      <span style={{ fontSize: 14 }}>{poruka}</span>
    </section>
  );
}
