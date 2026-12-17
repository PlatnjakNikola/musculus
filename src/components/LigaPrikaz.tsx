import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useStanje } from '../kontekst';
import { dodajDane, pocetakTjedna } from '../lib/vrijeme';
import { Ikona, type ImeIkone } from './Ikona';
import { ZVIJERI_PUTEVI } from '../data/zivotinje';
import { LIGE } from './LigaDijelovi';

/** Light, base and dark metal for each league crest, lowest first. */
const PALETA: [string, string, string][] = [
  ['#F4CDA8', '#CD8550', '#6E3D1E'],
  ['#F4F7FA', '#AEB9C7', '#4F5B6B'],
  ['#FFF3B8', '#F2C230', '#7F5700'],
  ['#DDFAFB', '#5CC8D2', '#0B5D64'],
  ['#B8F5D6', '#2DBE7E', '#08573A'],
  ['#E8E3FF', '#8B79FF', '#33238F']
];

export const redni = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

/** One line on where you stand in a friend league. */
export function stanjeUMaloj(clanovi: { ime: string; xp: number; ja: boolean }[]): string {
  const i = clanovi.findIndex((c) => c.ja);
  if (clanovi.length <= 1 || i < 0) return 'Send the link to bring your friends in';
  if (i === 0) {
    const razlika = clanovi[0].xp - clanovi[1].xp;
    return razlika > 0 ? `Leading by ${razlika} XP` : `Level with ${clanovi[1].ime}`;
  }
  return `+${clanovi[i - 1].xp - clanovi[i].xp + 1} XP passes ${clanovi[i - 1].ime}`;
}

export const bojaLige = (liga: number) => PALETA[Math.max(0, Math.min(5, liga))][1];

/**
 * A league's crest: a metal shield with its animal as a black shape. Higher leagues grow wings, then a crown and gems, so the six
 * differ in shape as well as colour.
 */
export function GrbLige({ liga, velicina = 96, zakljucan = false, sjaj = false }: { liga: number; velicina?: number; zakljucan?: boolean; sjaj?: boolean }) {
  const id = useId().replace(/:/g, '');
  const [svijetla, osnovna, tamna] = PALETA[liga];
  const krila = liga >= 2;
  const velikaKrila = liga >= 3;
  const kruna = liga >= 4;
  const dragulji = liga >= 5;
  return (
    <svg width={velicina} height={velicina} viewBox="0 0 120 120" aria-hidden="true" className={sjaj ? 'grb sjaj' : 'grb'}
      style={{ flex: 'none', display: 'block', filter: zakljucan ? 'grayscale(1) opacity(.45)' : undefined, '--grb': osnovna } as CSSProperties}>
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={svijetla} />
          <stop offset=".45" stopColor={osnovna} />
          <stop offset="1" stopColor={tamna} />
        </linearGradient>
        <linearGradient id={`${id}u`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tamna} />
          <stop offset="1" stopColor={osnovna} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}c`}><path d="M60 14 92 26v26c0 22-14 38-32 46-18-8-32-24-32-46V26z" /></clipPath>
      </defs>
      {krila && (
        <g fill={`url(#${id}m)`} stroke={tamna} strokeWidth="2" strokeLinejoin="round">
          <path d={velikaKrila ? 'M30 34C14 30 4 40 3 56c6-5 12-6 19-5-8 4-12 10-12 18 6-5 12-6 18-5-5 4-7 9-6 15 5-4 10-6 15-6z' : 'M30 38C18 36 10 44 9 56c5-4 10-5 16-4-6 4-8 9-8 15 5-4 10-5 15-4z'} />
          <path d={velikaKrila ? 'M90 34c16-4 26 6 27 22-6-5-12-6-19-5 8 4 12 10 12 18-6-5-12-6-18-5 5 4 7 9 6 15-5-4-10-6-15-6z' : 'M90 38c12-2 20 6 21 18-5-4-10-5-16-4 6 4 8 9 8 15-5-4-10-5-15-4z'} />
        </g>
      )}
      {kruna && (
        <path d="M40 22 36 6l12 8 12-12 12 12 12-8-4 16z" fill={dragulji ? '#F2C230' : `url(#${id}m)`} stroke={dragulji ? '#7F5700' : tamna} strokeWidth="2" strokeLinejoin="round" />
      )}
      {dragulji && (
        <>
          <circle cx="60" cy="7" r="3.2" fill="#FF6B7D" stroke="#7F5700" strokeWidth="1.2" />
          <circle cx="37" cy="9" r="2.4" fill="#5CC8D2" stroke="#7F5700" strokeWidth="1.2" />
          <circle cx="83" cy="9" r="2.4" fill="#5CC8D2" stroke="#7F5700" strokeWidth="1.2" />
        </>
      )}
      <path d="M60 10 96 23v29c0 25-16 43-36 52-20-9-36-27-36-52V23z" fill={`url(#${id}u)`} stroke={tamna} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M60 14 92 26v26c0 22-14 38-32 46-18-8-32-24-32-46V26z" fill={`url(#${id}m)`} />
      <path d="M60 14 28 26v26c0 22 14 38 32 46z" fill="#fff" fillOpacity=".16" />
      {liga >= 1 && <path d="M60 22 84 31v21c0 17-10 29-24 36-14-7-24-19-24-36V31z" fill="none" stroke={tamna} strokeOpacity=".45" strokeWidth="1.5" />}
      <g clipPath={`url(#${id}c)`}>
        <rect className="grb-odsjaj" x="-40" y="0" width="34" height="120" fill={`url(#${id}s)`} transform="skewX(-18)" />
      </g>
      {/* The animal as a plain black shape, pressed into the metal: a faint light edge under a dark fill. */}
      <g transform="translate(34 33) scale(.1016)">
        <path d={ZVIJERI_PUTEVI[liga]} fill="#fff" fillOpacity=".35" transform="translate(0 14)" />
        <path d={ZVIJERI_PUTEVI[liga]} fill="#14100C" fillOpacity=".9" />
      </g>
    </svg>
  );
}

/** When this week's league closes: Monday 00:00. */
export const krajTjedna = (sada = new Date()) => dodajDane(pocetakTjedna(sada), 7);

/** Time left in the week, ticking: days and hours, then hours and minutes, then minutes and seconds. */
export function Odbrojavanje({ prefiks = 'Ends in' }: { prefiks?: string }) {
  const [sada, setSada] = useState(() => Date.now());
  const ostalo = Math.max(0, krajTjedna(new Date(sada)).getTime() - sada);
  const sekunde = Math.floor(ostalo / 1000);
  useEffect(() => {
    const t = setInterval(() => setSada(Date.now()), sekunde < 3600 ? 1000 : 30000);
    return () => clearInterval(t);
  }, [sekunde < 3600]);
  const d = Math.floor(sekunde / 86400);
  const h = Math.floor((sekunde % 86400) / 3600);
  const m = Math.floor((sekunde % 3600) / 60);
  const s = sekunde % 60;
  const tekst = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m ${String(s).padStart(2, '0')}s`;
  return (
    <span className={`odbrojavanje${d === 0 ? ' hitno' : ''}`}>
      <Ikona ime="sat" velicina={14} />{prefiks} <strong>{tekst}</strong>
    </span>
  );
}

const pocetna = (ime: string) => ime.split(/\s+/).filter(Boolean).slice(0, 2).map((r) => r[0]).join('').toUpperCase() || '?';
const nijansa = (ime: string) => [...ime].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/** A circle with someone's initials, in a colour that stays the same for the same name. */
export function Avatar({ ime, velicina = 36, ja = false }: { ime: string; velicina?: number; ja?: boolean }) {
  return (
    <span className={`avatar${ja ? ' ja' : ''}`} aria-hidden="true"
      style={{ width: velicina, height: velicina, fontSize: velicina * 0.38, background: ja ? 'var(--primary)' : `hsl(${nijansa(ime)} 42% 46%)` }}>
      {pocetna(ime)}
    </span>
  );
}

export interface Natjecatelj { ime: string; vrijednost: number; tekst: string; ja: boolean; podnaslov?: string | null }

/** The top three on steps: first in the middle and highest. */
export function Podij({ prva }: { prva: Natjecatelj[] }) {
  const redoslijed = [prva[1], prva[0], prva[2]];
  return (
    <div className="podij" role="list" aria-label="Top three">
      {redoslijed.map((c, i) => {
        if (!c) return <span key={i} />;
        const mjesto = i === 1 ? 1 : i === 0 ? 2 : 3;
        return (
          <div key={i} role="listitem" className={`podij-stup m${mjesto}${c.ja ? ' ja' : ''}`} aria-current={c.ja ? 'true' : undefined}>
            {mjesto === 1 && <span className="kruna" aria-hidden="true">👑</span>}
            <Avatar ime={c.ime} velicina={mjesto === 1 ? 58 : 46} ja={c.ja} />
            <span className="podij-ime">{c.ime}</span>
            <span className="podij-xp">{c.tekst}</span>
            <span className="podij-stepenica"><span><span className="sr">Place </span>{mjesto}</span></span>
          </div>
        );
      })}
    </div>
  );
}

export type Zona = 'gore' | 'dolje' | null;

export const tekstGore = (n: number, liga: string) => (n === 1 ? `1st place goes up to ${liga}` : `Top ${n} go up to ${liga}`);
export const tekstDolje = (n: number, liga: string) => (n === 1 ? `Last place drops to ${liga}` : `Bottom ${n} drop to ${liga}`);

/** One row of a league table: place, face, name, a bar against the leader, and the score. */
export function RedLige({ mjesto, c, najvise, zona, dodatak }: { mjesto: number; c: Natjecatelj; najvise: number; zona?: Zona; dodatak?: ReactNode }) {
  return (
    <li className={`red-lige${c.ja ? ' ja' : ''}${zona ? ` zona-${zona}` : ''}`} aria-current={c.ja ? 'true' : undefined}>
      <span className="red-lige-mjesto">{mjesto}</span>
      <Avatar ime={c.ime} velicina={34} ja={c.ja} />
      <span className="stup" style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <span className="red-lige-ime">{c.ime}{c.ja && <span className="sporedno" style={{ fontWeight: 500 }}> · you</span>}</span>
        <span className="red-lige-traka" aria-hidden="true"><span style={{ width: `${najvise > 0 ? Math.max(3, (c.vrijednost / najvise) * 100) : 3}%` }} /></span>
        {c.podnaslov && <span className="sporedno mali">{c.podnaslov}</span>}
      </span>
      <span className="broj" style={{ fontSize: 15 }}>{c.tekst}</span>
      {dodatak}
    </li>
  );
}

export function ZonaOznaka({ zona, tekst }: { zona: 'gore' | 'dolje'; tekst: string }) {
  return (
    <li aria-hidden="true" className={`zona-oznaka ${zona}`}>
      <Ikona ime={zona === 'gore' ? 'gore' : 'dolje'} velicina={14} />{tekst}
    </li>
  );
}

/** XP a workout usually brings, from the last two months of workouts on this phone (100 before the first). */
export function useXpPoTreningu(): number {
  const { p } = useStanje();
  const od = dodajDane(new Date(), -56).toISOString();
  const poTreningu = new Map<number, number>();
  for (const x of p.xp) if (x.treningId !== undefined && x.datum >= od) poTreningu.set(x.treningId, (poTreningu.get(x.treningId) ?? 0) + x.xp);
  const zbrojevi = [...poTreningu.values()];
  return zbrojevi.length ? Math.round(zbrojevi.reduce((a, b) => a + b, 0) / zbrojevi.length) : 100;
}

const treninga = (xp: number, poTreningu: number) => {
  const n = Math.max(1, Math.ceil(xp / Math.max(1, poTreningu)));
  return n === 1 ? 'about one workout' : `about ${n} workouts`;
};

/**
 * What it takes from here: the next person to pass, and the line to cross (into promotion, out of the drop).
 * The numbers come from the table, so they are exact for this moment.
 */
export function Motivacija({ lista, gore = 0, dolje = 0, gdjeGore, gdjeDolje }: {
  lista: Natjecatelj[]; gore?: number; dolje?: number; gdjeGore?: string; gdjeDolje?: string;
}) {
  const poTreningu = useXpPoTreningu();
  const i = lista.findIndex((c) => c.ja);
  if (i < 0) return null;
  const ja = lista[i];
  const n = lista.length;
  const ciljevi: { ikona: ImeIkone; naslov: string; tekst: string; jak?: boolean }[] = [];
  if (n === 1) {
    ciljevi.push({ ikona: 'plus', naslov: 'Just you so far', tekst: 'Others join as they train this week. Keep your lead.' });
  } else if (i === 0) {
    const iza = lista[1];
    const razlika = ja.vrijednost - iza.vrijednost;
    ciljevi.push({ ikona: 'kruna', naslov: razlika > 0 ? `You lead by ${razlika} XP` : `Level with ${iza.ime}`, tekst: `${iza.ime} is right behind you. ${treninga(razlika + 1, poTreningu)} keeps first place safe.`, jak: true });
  } else {
    const ispred = lista[i - 1];
    const treba = ispred.vrijednost - ja.vrijednost + 1;
    ciljevi.push({ ikona: 'gore', naslov: `+${treba} XP passes ${ispred.ime}`, tekst: `That's ${treninga(treba, poTreningu)}. You'd be ${redni(i)}.`, jak: true });
  }
  if (gore > 0 && n > 1) {
    if (i < gore) {
      const prvi = lista[gore];
      if (prvi) {
        const prednost = ja.vrijednost - prvi.vrijednost;
        ciljevi.push({ ikona: 'stit', naslov: 'In the promotion zone', tekst: `${prednost > 0 ? `${prednost} XP` : 'Nothing'} ahead of ${prvi.ime}, the first one outside it. Hold on to go up${gdjeGore ? ` to ${gdjeGore}` : ''}.` });
      }
    } else {
      const zadnji = lista[gore - 1];
      const treba = zadnji.vrijednost - ja.vrijednost + 1;
      ciljevi.push({ ikona: 'zastava', naslov: `+${treba} XP to go up`, tekst: `${gdjeGore ? tekstGore(gore, gdjeGore) : `The top ${gore} go up`} on Monday. That's ${treninga(treba, poTreningu)}.` });
    }
  }
  if (dolje > 0 && n > 1 && i >= n - dolje) {
    const sigurni = lista[n - dolje - 1];
    const treba = sigurni ? sigurni.vrijednost - ja.vrijednost + 1 : 0;
    ciljevi.push({ ikona: 'dolje', naslov: `In the drop zone`, tekst: `+${treba} XP gets you out before the week ends${gdjeDolje ? `, or you drop to ${gdjeDolje}` : ''}.` });
  }
  return (
    <section className="kartica motivacija">
      <ul className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 12 }}>
        {ciljevi.map((c, k) => (
          <li key={k} className="red" style={{ gap: 12, alignItems: 'flex-start' }}>
            <span className={`motivacija-ikona${c.jak ? ' jak' : ''}`}><Ikona ime={c.ikona} velicina={18} /></span>
            <span className="stup" style={{ gap: 2 }}>
              <strong style={{ fontSize: c.jak ? 17 : 15 }}>{c.naslov}</strong>
              <span className="sporedno" style={{ fontSize: 14 }}>{c.tekst}</span>
            </span>
          </li>
        ))}
      </ul>
      <Link to="/" className="gumb glavni"><Ikona ime="plamen" velicina={18} />Train now</Link>
    </section>
  );
}

/** The six leagues as a path, yours lit up. */
export function PutLiga({ liga }: { liga: number }) {
  return (
    <div className="put-liga" role="img" aria-label={`Leagues from lowest: ${LIGE.map(([n]) => n).join(', ')}. You're in ${LIGE[liga][0]}.`}>
      {LIGE.map(([n], i) => (
        <div key={n} className={`put-liga-korak${i === liga ? ' tvoja' : ''}`}>
          <GrbLige liga={i} velicina={i === liga ? 48 : 34} zakljucan={i > liga} sjaj={i === liga} />
          <span>{n}</span>
        </div>
      ))}
    </div>
  );
}

/** The ladder of six leagues and how a week works. */
export function PravilaLige({ liga = 0, gost = false }: { liga?: number; gost?: boolean }) {
  return (
    <section className="kartica" style={{ gap: 12 }}>
      <h2 style={{ fontSize: 18 }}>Six leagues to climb</h2>
      <PutLiga liga={liga} />
      <p className="sporedno" style={{ fontSize: 14 }}>
        {gost ? 'Everyone starts in Mouse. ' : ''}Each week, Monday to Sunday, you're in a group of up to 20 people from your league. The top 5 by XP go up a league and the bottom 5 go down; in a smaller group, a quarter. XP has a daily max, so turning up wins, not whoever spends the most hours in the gym.
      </p>
    </section>
  );
}
