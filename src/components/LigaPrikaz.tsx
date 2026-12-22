import { Ikona } from './Ikona';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { ZVIJERI_PUTEVI } from '../data/zivotinje';
import { LIGE } from './LigaDijelovi';
import { Grb, type Metal, type OpisGrba } from './Grb';
import { Iskre } from './RankIcon';


export const redni = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

/** One line on where you stand in a friend league, by place on the ladder (best first). */
export function stanjeUMaloj(clanovi: { ime: string; bodovi: number; ja: boolean }[]): string {
  const i = clanovi.findIndex((c) => c.ja);
  if (clanovi.length <= 1 || i < 0) return 'Send the link to bring your friends in';
  if (i === 0) {
    const razlika = clanovi[0].bodovi - clanovi[1].bodovi;
    return razlika > 0 ? `Ahead by ${razlika} XP` : `Level with ${clanovi[1].ime}`;
  }
  return `+${clanovi[i - 1].bodovi - clanovi[i].bodovi + 1} XP passes ${clanovi[i - 1].ime}`;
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

export interface Natjecatelj { ime: string; vrijednost: number; tekst: string; ja: boolean; podnaslov?: string | null; ikona?: ReactNode }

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
            {mjesto === 1 && <span className="kruna" aria-hidden="true"><Ikona ime="kruna" velicina={24} debljina={2} /></span>}
            <Avatar ime={c.ime} velicina={mjesto === 1 ? 58 : 46} ja={c.ja} />
            <span className="podij-ime">{c.ime}</span>
            <span className="podij-xp">{c.ikona}{c.tekst}</span>
            <span className="podij-stepenica"><span><span className="sr">Place </span>{mjesto}</span></span>
          </div>
        );
      })}
    </div>
  );
}

export type Zona = 'gore' | 'dolje' | null;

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
