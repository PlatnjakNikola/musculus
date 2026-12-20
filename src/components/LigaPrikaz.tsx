import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useStanje } from '../kontekst';
import { dodajDane, pocetakTjedna } from '../lib/vrijeme';
import { Ikona, type ImeIkone } from './Ikona';
import { ZVIJERI_PUTEVI } from '../data/zivotinje';
import { LIGE } from './LigaDijelovi';
import { Grb, type Metal, type OpisGrba } from './Grb';
import { Iskre } from './RankIcon';
import { Sheet } from './Sheet';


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

export const bojaLige = (liga: number) => METALI_LIGA[Math.max(0, Math.min(NAJVISA, liga))].srednja;

/**
 * Each league's metal, lowest first: bronze, silver, gold, platinum, diamond, master, legend, mythic.
 * Highlight, body, shadow, glow and the dark of the recess.
 */
const METALI_LIGA: Metal[] = [
  { svijetla: '#F4CDA8', srednja: '#CD8550', tamna: '#6E3D1E', sjaj: '#FF8A3D', dubina: '#2A1408' },
  { svijetla: '#F8FAFC', srednja: '#AEB9C7', tamna: '#4F5B6B', sjaj: '#DCE8FF', dubina: '#141920' },
  { svijetla: '#FFF3B8', srednja: '#F2C230', tamna: '#7F5700', sjaj: '#FFC53D', dubina: '#241600' },
  { svijetla: '#EAFDFF', srednja: '#5ED1E8', tamna: '#0C5468', sjaj: '#3CCBFF', dubina: '#031C25' },
  { svijetla: '#E3ECFF', srednja: '#4C7BFF', tamna: '#13298A', sjaj: '#3C7BFF', dubina: '#050C30' },
  { svijetla: '#EEE8FF', srednja: '#8B79FF', tamna: '#33238F', sjaj: '#B04BFF', dubina: '#12032A' },
  { svijetla: '#FFF3C4', srednja: '#FFB01E', tamna: '#8A3000', sjaj: '#FF8A2A', dubina: '#260A00' },
  { svijetla: '#FFD6C4', srednja: '#FF4824', tamna: '#5C0905', sjaj: '#FF3B2A', dubina: '#160101' }
];
const NAJVISA = METALI_LIGA.length - 1;
export const sjajLige = (liga: number) => METALI_LIGA[Math.max(0, Math.min(NAJVISA, liga))].sjaj;

/**
 * Each league's crest has its own outline and grows more around it: Mouse (bronze) is a plain round-topped shield,
 * Snake (silver) a hexagon with blades, Wolf (gold) a crest with points, laurels and a gem, Eagle (platinum) a sharp
 * star with lightning, small wings and a ring of light, Bear (diamond) crystal shards, wings and rays, Gorilla (master)
 * double wings, a crown and two rings, Lion (legend) flames on top of that, and Dragon (mythic) everything at full:
 * horns, bat wings, a wall of fire, the crown, three rings and a crown of rays.
 */
const OPISI_LIGA: Omit<OpisGrba, 'zivotinja' | 'svijetloLice'>[] = [
  { oblik: 'M-46,-54 Q0,-74 46,-54 L46,8 C46,40 24,60 0,72 C-24,60 -46,40 -46,8 Z', mjerilo: 1.22 },
  { oblik: 'M0,-70 L54,-40 L54,30 L0,74 L-54,30 L-54,-40 Z', siljci: [5, 86, 74, 12], lovor: 3, mjerilo: 1.1 },
  { oblik: 'M-50,-50 L-30,-72 L-14,-54 L14,-54 L30,-72 L50,-50 L50,6 C50,40 26,62 0,76 C-26,62 -50,40 -50,6 Z', siljci: [7, 92, 78, 11], lovor: 4, mjerilo: 1.04 },
  { oblik: 'M0,-74 L22,-52 L56,-58 L46,-22 L58,10 L30,42 L0,78 L-30,42 L-58,10 L-46,-22 L-56,-58 L-22,-52 Z', siljci: [9, 98, 82, 9], perja: 3, krila: 0, munje: true, aureola: 1, mjerilo: 0.98 },
  { oblik: 'M-56,-50 L-36,-64 L0,-56 L36,-64 L56,-50 L50,-20 L56,8 C50,42 26,64 0,80 C-26,64 -50,42 -56,8 L-50,-20 Z', siljci: [9, 96, 82, 8], kristali: 7, perja: 4, krila: 1, aureola: 1, zrake: 12, mjerilo: 0.95 },
  { oblik: 'M0,-60 L16,-70 L30,-56 L54,-64 L48,-36 L60,-18 L50,0 L54,14 C48,46 26,66 0,84 C-26,66 -48,46 -54,14 L-50,0 L-60,-18 L-48,-36 L-54,-64 L-30,-56 L-16,-70 Z', siljci: [11, 100, 86, 7], perja: 5, krila: 2, kruna: true, aureola: 2, zrake: 16, jezgra: true, mjerilo: 0.92 },
  { oblik: 'M0,-66 L20,-58 L42,-64 L56,-54 L48,-32 L54,-6 C50,33 27,59 0,78 C-27,59 -50,33 -54,-6 L-48,-32 L-56,-54 L-42,-64 L-20,-58 Z', siljci: [13, 102, 88, 6], perja: 5, krila: 3, kruna: true, plamen: true, aureola: 2, zrake: 20, jezgra: true, mjerilo: 0.91 },
  { oblik: 'M0,-58 L14,-70 L26,-54 L48,-70 L45,-42 L62,-34 L49,-16 L55,4 C49,37 26,61 0,82 C-26,61 -49,37 -55,4 L-49,-16 L-62,-34 L-45,-42 L-48,-70 L-26,-54 L-14,-70 Z', siljci: [15, 104, 90, 6], perja: 5, krila: 3, sismis: true, kruna: true, plamen: 'jak', rogovi: true, aureola: 3, zrake: 24, jezgra: true, mjerilo: 0.86 }
];

/**
 * A league's crest: its own outline and metal, with the league's animal as a black shape on a bright face. From 40 px it
 * glows and catches the light; with `sjaj` it floats, embers rise, and big ones sway in 3D.
 */
export function GrbLige({ liga, velicina = 96, zakljucan = false, sjaj = false, vrti = false }: { liga: number; velicina?: number; zakljucan?: boolean; sjaj?: boolean; vrti?: boolean }) {
  const l = Math.max(0, Math.min(NAJVISA, liga));
  const m = METALI_LIGA[l];
  const opis: OpisGrba = { ...OPISI_LIGA[l], zivotinja: ZVIJERI_PUTEVI[l], svijetloLice: true, ...(l >= 2 ? { dragulj: l >= 5 ? { svijetla: '#FFD0C8', srednja: '#FF2A2A', tamna: '#6A0000' } : m } : {}) };
  const [okrece, setOkrece] = useState(false);
  return (
    <span aria-hidden="true" className={`grb rang-ikona${sjaj ? ' sjaj ziv' : ''}${sjaj && velicina >= 90 ? ' velika' : ''}${okrece ? ' vrti' : ''}${vrti ? ' klik' : ''}`}
      style={{ width: velicina, height: velicina, '--grb': m.srednja, '--sjaj': m.sjaj, '--vel': `${velicina}px`, filter: zakljucan ? 'grayscale(1) opacity(.45)' : undefined } as CSSProperties}
      onClick={vrti ? () => setOkrece(true) : undefined} onAnimationEnd={(e) => { if (e.animationName === 'riVrti') setOkrece(false); }}>
      <Grb opis={opis} m={m} detalji={velicina >= 40} />
      {sjaj && <Iskre razina={l + 1} />}
    </span>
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
    // Close or far behind reads differently: "right behind" only when one workout could pass you.
    const tekst = razlika <= 0 ? 'One workout puts you ahead.'
      : razlika < poTreningu ? `${iza.ime} is right behind you: one workout could pass you.`
        : `${iza.ime} is next and would need ${treninga(razlika + 1, poTreningu)} to pass you.`;
    ciljevi.push({ ikona: 'kruna', naslov: razlika > 0 ? `You lead by ${razlika} XP` : `Level with ${iza.ime}`, tekst, jak: true });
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
    </section>
  );
}

/** The leagues as a path, yours lit up. */
export function PutLiga({ liga }: { liga: number }) {
  return (
    <div className="put-liga" role="img" aria-label={`Leagues from lowest: ${LIGE.map(([n]) => n).join(', ')}. You're in ${LIGE[liga][0]}.`}>
      {LIGE.map(([n], i) => (
        <div key={n} className={`put-liga-korak${i === liga ? ' tvoja' : ''}`}>
          <GrbLige liga={i} velicina={i === liga ? 44 : 30} zakljucan={i > liga} sjaj={i === liga} />
          <span>{n}</span>
        </div>
      ))}
    </div>
  );
}

/** The ladder of leagues and how a week works. */
export function PravilaLige({ liga = 0, gost = false }: { liga?: number; gost?: boolean }) {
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
            {gost && <li>Everyone starts in Mouse.</li>}
            <li>Each week, Monday to Sunday, you're in a group of up to 20 people from your league.</li>
            <li>The top 5 by XP go up a league and the bottom 5 go down. In a smaller group, a quarter.</li>
            <li>Most XP comes from effective sets: hard sets close to failure count in full, easy ones less, a heavier load a little more.</li>
            <li>Past about 6 sets, one muscle earns less and less, so more muscles trained well beats junk sets.</li>
            <li>A new best 1RM adds a bonus. XP has a daily max.</li>
          </ul>
          <button type="button" className="gumb" onClick={() => setOtvoreno(false)}>Got it</button>
        </Sheet>
      )}
    </section>
  );
}
