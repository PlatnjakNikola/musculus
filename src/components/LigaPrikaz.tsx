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
const KRUG = 'M0,-66 A66,66 0 1 1 0,66 A66,66 0 1 1 0,-66 Z';
const OPISI_LIGA: Omit<OpisGrba, 'zivotinja' | 'svijetloLice' | 'oblik' | 'medaljon'>[] = [
  { mjerilo: 1.28 },
  { siljci: [12, 82, 74, 0], mjerilo: 1.14 },
  { siljci: [16, 90, 78, 0], mjerilo: 1.06 },
  { siljci: [16, 92, 78, 0], perja: 3, krila: 0, munje: true, aureola: 1, mjerilo: 1 },
  { siljci: [20, 92, 80, 0], kristali: 7, perja: 4, krila: 1, aureola: 1, zrake: 12, mjerilo: 0.97 },
  { siljci: [20, 92, 80, 0], perja: 5, krila: 2, kruna: true, aureola: 2, zrake: 16, mjerilo: 0.93 },
  { siljci: [24, 94, 82, 0], perja: 5, krila: 3, kruna: true, plamen: true, aureola: 2, zrake: 20, mjerilo: 0.91 },
  { siljci: [24, 96, 82, 0], perja: 5, krila: 3, sismis: true, kruna: true, plamen: 'jak', rogovi: true, aureola: 3, zrake: 24, mjerilo: 0.88 }
];

/**
 * A league's crest: its own outline and metal, with the league's animal as a black shape on a bright face. From 40 px it
 * glows and catches the light; with `sjaj` it floats, embers rise, and big ones sway in 3D.
 */
export function GrbLige({ liga, divizija, velicina = 96, zakljucan = false, sjaj = false, vrti = false }: { liga: number; divizija?: number; velicina?: number; zakljucan?: boolean; sjaj?: boolean; vrti?: boolean }) {
  const l = Math.max(0, Math.min(NAJVISA, liga));
  const m = METALI_LIGA[l];
  // Under 36 px only the coin and its animal: everything around it would turn to specks.
  const opis: OpisGrba = { ...(velicina < 36 ? { mjerilo: 1.36 } : OPISI_LIGA[l]), oblik: KRUG, medaljon: true, zivotinja: ZVIJERI_PUTEVI[l], svijetloLice: true };
  const [okrece, setOkrece] = useState(false);
  return (
    <span aria-hidden="true" className={`grb rang-ikona${sjaj ? ' sjaj ziv' : ''}${sjaj && velicina >= 90 ? ' velika' : ''}${okrece ? ' vrti' : ''}${vrti ? ' klik' : ''}`}
      style={{ width: velicina, height: velicina, '--grb': m.srednja, '--sjaj': m.sjaj, '--vel': `${velicina}px`, filter: zakljucan ? 'grayscale(1) opacity(.45)' : undefined } as CSSProperties}
      onClick={vrti ? () => setOkrece(true) : undefined} onAnimationEnd={(e) => { if (e.animationName === 'riVrti') setOkrece(false); }}>
      <Grb opis={opis} m={m} svjetla={velicina >= 90 ? divizija : undefined} detalji={velicina >= 40} />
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

export interface Natjecatelj { ime: string; vrijednost: number; tekst: ReactNode; ja: boolean; podnaslov?: string | null; ikona?: ReactNode }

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

/** Your division as three lights, one lit in division III and all three in I. */
export function Svjetla({ divizija, velicina = 8 }: { divizija: number; velicina?: number }) {
  return (
    <span className="svjetla" style={{ '--v': `${velicina}px` } as CSSProperties}>
      <span className="sr">{divizija + 1} of 3</span>
      {[0, 1, 2].map((i) => <i key={i} aria-hidden="true" className={i <= divizija ? 'gori' : undefined} />)}
    </span>
  );
}

/** A place on the ladder: the league's name and its division's lights. */
export function Mjesto({ liga, divizija, velicina }: { liga: number; divizija: number; velicina?: number }) {
  return (
    <span className="mjesto-lige" style={{ '--liga': bojaLige(liga) } as CSSProperties}>
      {LIGE[liga][0]} <Svjetla divizija={divizija} velicina={velicina} />
    </span>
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
