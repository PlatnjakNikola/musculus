import { useEffect, useState, type ReactElement } from 'react';
import { NAZIV_MISICA } from '../data/vjezbe';
import type { DioTijela, Tijelo } from '../data/tijelo';
import { useStanje } from '../kontekst';
import { misicDijela, type PogledCrteza, type SpolCrteza } from '../lib/kartaMisica';
import { preporukaSerija, stanjeVolumena, type StanjeVolumena } from '../lib/volumen';
import type { Misic } from '../types';
import { mn } from '../lib/format';
import { prevedi } from '../lib/jezik';

type Spol = SpolCrteza;
type Pogled = PogledCrteza;

// The drawings (~90 KB) load the first time a map is shown, not with the app.
let tijela: { TIJELA: Record<Spol, Tijelo>; OKVIRI: Record<Spol, Record<Pogled, string>>; OSI: Record<Spol, Record<Pogled, number>> } | null = null;
const ucitaj = () => import('../data/tijelo').then((m) => (tijela = m));

interface Svojstva {
  boja: (m: Misic) => string;
  opis: (m: Misic) => string;
  legenda: [string, string][];
  /** Tapping a muscle; without it the map is a picture. */
  onMisic?: (m: Misic) => void;
  odabran?: Misic | null;
}

/** The body to draw for this person, once the drawings are here. */
function useTijelo(): { spol: Spol; stiglo: boolean } {
  const { p } = useStanje();
  const [, osvjezi] = useState(0);
  useEffect(() => {
    if (!tijela) void ucitaj().then(() => osvjezi((n) => n + 1), () => undefined);
  }, []);
  return { spol: p.profil.spol === 'z' ? 'zenski' : 'muski', stiglo: !!tijela };
}

/** One side of the body by itself, as large as its box. A picture beside words that already say it, so it stays unread. */
export function LikTijela({ pogled, boja }: { pogled: Pogled; boja: Svojstva['boja'] }) {
  const { spol, stiglo } = useTijelo();
  return <span className="lik" aria-hidden="true">{stiglo && <Crtez spol={spol} pogled={pogled} boja={boja} opis={(m) => NAZIV_MISICA[m]} />}</span>;
}

/** Front and back of a detailed body, each muscle coloured by the caller (rank, sets, or main and helping muscles). */
export function TijeloKarta({ boja, opis, legenda, onMisic, odabran }: Svojstva) {
  const { spol, stiglo } = useTijelo();
  return (
    <div className="stup" style={{ gap: 12 }}>
      <div className="red" style={{ gap: 0, alignItems: 'flex-start', justifyContent: 'center', margin: '0 -12px' }}>
        {(['prednji', 'straznji'] as const).map((pogled) => (
          <figure key={pogled} className="stup" style={{ flex: 1, gap: 4, margin: 0, alignItems: 'center', maxWidth: 240 }}>
            {stiglo
              ? <Crtez spol={spol} pogled={pogled} boja={boja} opis={opis} onMisic={onMisic} odabran={odabran} />
              : <div aria-hidden="true" style={{ width: '100%', aspectRatio: '1 / 2', borderRadius: 12, background: 'var(--chip)' }} />}
            <figcaption className="sporedno">{pogled === 'prednji' ? prevedi('Front#view') : prevedi('Back#view')}</figcaption>
          </figure>
        ))}
      </div>
      <Legenda boje={legenda} />
    </div>
  );
}

/** What the colours mean, under a map. */
export function Legenda({ boje }: { boje: [string, string][] }) {
  if (!boje.length) return null;
  return (
    <div className="red" style={{ gap: '8px 12px', flexWrap: 'wrap', justifyContent: 'center', fontSize: '.875rem', color: 'var(--text2)' }}>
      {boje.map(([b, n]) => (
        <span key={n} className="red" style={{ gap: 4 }}><span style={{ width: 10, height: 10, borderRadius: 999, flex: 'none', background: b }} />{n}</span>
      ))}
    </div>
  );
}

/**
 * Where one drawn part holds two muscles, the line between them bends the way the fibres run. In the part's own box
 * (0 to 1), so it fits every drawing: [the outer muscle, the inner one].
 */
const REZ_RAMENA = ['M-.2-.2H.66C.42.18.3.5.4 1.2H-.2Z', 'M1.2-.2H.66C.42.18.3.5.4 1.2H1.2Z'];
const REZ_LOPATICE = ['M-.2-.2H.3C.62.2.66.62.42 1.2H-.2Z', 'M1.2-.2H.3C.62.2.66.62.42 1.2H1.2Z'];

function Crtez({ spol, pogled, boja, opis, onMisic, odabran }: { spol: Spol; pogled: Pogled } & Omit<Svojstva, 'legenda'>) {
  const t = tijela!.TIJELA[spol];
  const okvir = tijela!.OKVIRI[spol][pogled];
  const id = `tk-${spol}-${pogled}`;
  const ostalo = 'var(--tijelo-tiho)';
  const rezovi: ReactElement[] = [];

  const prikazani = new Set<Misic>();
  const crtaj = (d: string, m: Misic | null, kljuc: string, clip?: string) => {
    const aktivan = m && onMisic;
    if (m) prikazani.add(m);
    return (
      <path key={kljuc} d={d} clipPath={clip ? `url(#${clip})` : undefined}
        fill={m ? boja(m) : ostalo}
        stroke={m && odabran === m ? 'var(--text)' : 'var(--bg)'} strokeWidth={m && odabran === m ? 5 : 3} strokeLinejoin="round"
        style={{ cursor: aktivan ? 'pointer' : undefined, transition: 'fill .25s' }}
        onClick={aktivan ? () => onMisic(m) : undefined}>
        {m && <title>{opis(m)}</title>}
      </path>
    );
  };

  const lijeva: ReactElement[] = [];
  const sredisnja: ReactElement[] = [];
  t[pogled].forEach(([dio, lijevo, sredina]: DioTijela) => {
    lijevo.forEach((d, i) => {
      const m = misicDijela(spol, pogled, dio, i);
      const kljuc = `${dio}-l${i}`;
      const izrezi = (rez: string[], a: string, b: string) => [a, b].forEach((x, n) =>
        rezovi.push(<clipPath key={`${kljuc}-${x}`} id={`${id}-${kljuc}-${x}`} clipPathUnits="objectBoundingBox"><path d={rez[n]} /></clipPath>));
      // One cap for the whole shoulder: its outer part is the side delt.
      if (dio === 'deltoids' && t.ramena[pogled][`l${i}`] && !(spol === 'zenski' && pogled === 'prednji')) {
        izrezi(REZ_RAMENA, 'v', 'u');
        lijeva.push(crtaj(d, m, `${kljuc}-u`, `${id}-${kljuc}-u`), crtaj(d, 'bocno_rame', `${kljuc}-v`, `${id}-${kljuc}-v`));
        return;
      }
      // The shoulder blade: its outer part belongs to the back of the shoulder; the rest is the upper back.
      if (pogled === 'straznji' && dio === 'upper-back' && i === 0) {
        izrezi(REZ_LOPATICE, 'r', 'g');
        lijeva.push(crtaj(d, 'straznje_rame', `${kljuc}-r`, `${id}-${kljuc}-r`), crtaj(d, m, `${kljuc}-g`, `${id}-${kljuc}-g`));
        return;
      }
      lijeva.push(crtaj(d, m, kljuc));
    });
    sredina.forEach((d, i) => sredisnja.push(crtaj(d, misicDijela(spol, pogled, dio, i), `${dio}-c${i}`)));
  });
  const os = tijela!.OSI[spol][pogled];

  return (
    <svg viewBox={okvir} width="100%" role="img" aria-label={prevedi('{0} of the body: {1}', pogled === 'prednji' ? prevedi('Front#view') : prevedi('Back#view'), [...prikazani].map(opis).join(', '))} style={{ display: 'block', overflow: 'visible' }}>
      <defs>{rezovi}</defs>
      {sredisnja}
      <g>{lijeva}</g>
      {/* The right side is the left one mirrored, so both sides always match. */}
      <g transform={`matrix(-1 0 0 1 ${2 * os} 0)`}>{lijeva}</g>
    </svg>
  );
}

export const BOJA_VOLUMENA: Record<StanjeVolumena, string> = {
  nista: 'var(--tijelo)',
  malo: 'color-mix(in srgb, var(--misic) 45%, var(--tijelo))',
  taman: 'var(--misic)',
  puno: 'var(--danger)'
};

/** Sets a muscle got in a week against what it needs: the colour deepens up to the target, gold past its top. */
export const kartaVolumena = (tjedno: Partial<Record<Misic, number>>) => ({
  boja: (m: Misic) => {
    const n = tjedno[m] ?? 0;
    const st = stanjeVolumena(m, n);
    if (st === 'nista' || st === 'puno') return BOJA_VOLUMENA[st];
    const [od] = preporukaSerija(m);
    const udio = od > 0 ? Math.min(1, n / od) : 1;
    return `color-mix(in srgb, var(--misic) ${Math.round(35 + 65 * udio)}%, var(--tijelo))`;
  },
  opis: (m: Misic) => { const n = Math.round((tjedno[m] ?? 0) * 2) / 2; return `${NAZIV_MISICA[m]}: ${mn(n, 'set')}`; },
  legenda: [['var(--tijelo)', prevedi('None')], ['color-mix(in srgb, var(--misic) 55%, var(--tijelo))', prevedi('Under')], ['var(--misic)', prevedi('On target')], ['var(--danger)', prevedi('Above')]] as [string, string][]
});
