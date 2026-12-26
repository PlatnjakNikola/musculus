import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import type { CiljDana } from '../lib/danas';
import { opisSerije } from '../lib/format';
import { tezina } from '../lib/jedinice';
import type { Boss } from '../lib/rangLiga';
import { RANG_NAZIVI } from '../lib/rang';
import type { Vjezba } from '../types';
import { Pecati, stoTreba } from './LigaBoss';
import { LIGE } from './LigaDijelovi';
import { bojaLige, GrbLige } from './LigaPrikaz';
import { RankIcon } from './RankIcon';

/** "Hack Squat (Machine)" as "Hack Squat": where only a glance is meant, the equipment takes room. */
export const kratkoIme = (v: Pick<Vjezba, 'naziv'>) => v.naziv.replace(/\s*\([^)]*\)$/, '');

const REDNI = ['First', 'Second', 'Third'];
const BROJEVI = ['', 'one', 'two', 'three'];
/** "legs to Elite III", the rank never split between two lines. */
const cilja = (c: CiljDana) => c.rang && `${KATEGORIJE_NAZIVI[c.rang.kategorija].toLowerCase()} to ${c.rang.info.naziv.replace(' ', '\u00A0')}`;

/** What that set does to the boss: "Second PR, legs to Elite III", and only the last one beats it. */
function ucinak(b: Boss, c: CiljDana): string {
  const ime = LIGE[b.liga][0];
  const zadnji = b.potrebno - b.pr.length === 1;
  if (c.rang) return `${zadnji ? `Beats the ${ime}` : `${REDNI[b.pr.length]} PR`}, ${cilja(c)}`;
  return zadnji ? `New PR, beats the ${ime}` : `${REDNI[b.pr.length]} PR of ${BROJEVI[b.potrebno]}`;
}

/** How far the new rank is, said the way it's lifted: by a rep or by a plate. */
function koliko({ stavka: { v, proslo }, kg, ponavljanja, rang }: CiljDana): string {
  const ime = RANG_NAZIVI[rang!.info.rang];
  if (proslo && kg && kg > proslo.kg) return `${tezina(kg - proslo.kg, v)} from ${ime}`;
  if (proslo && kg === proslo.kg && ponavljanja === proslo.ponavljanja + 1) return `One rep from ${ime}`;
  return `${ime} is in reach`;
}

const Serija = ({ c }: { c: CiljDana }) => <strong className="cilj-serija">{kratkoIme(c.stavka.v)} {opisSerije(c, c.stavka.v, true)}</strong>;

/**
 * The one aim under today's workout. While a boss waits it stands there in shadow with its stamps, and the set of today that
 * gives it a record; a rank the same set brings stands in front of it. Without a boss, a whole new rank within reach.
 */
export function CiljRed({ boss, cilj }: { boss: Boss | null; cilj: CiljDana | null }) {
  if (boss) {
    const ostalo = boss.rok - boss.treninga;
    return (
      <Link to="/liga" className="cilj-dana" style={{ '--liga': bojaLige(boss.liga) } as CSSProperties}>
        <span className="cilj-tekst">
          <span className="cilj-naslov">Beat the {LIGE[boss.liga][0]}</span>
          <span className="red">
            <Pecati od={boss.potrebno} imam={boss.pr.length} />
            {cilj && <span className="sporedno">{ostalo === 1 ? 'Last workout' : `${ostalo} workouts left`}</span>}
          </span>
          {cilj ? <><Serija c={cilj} /><span className="sporedno">{ucinak(boss, cilj)}</span></> : <span className="sporedno">{stoTreba(boss)}</span>}
        </span>
        <span className="cilj-grbovi">
          <span className="cilj-boss"><GrbLige liga={boss.liga} velicina={112} /></span>
          {cilj?.rang && <span className="cilj-rang"><RankIcon rang={cilj.rang.info.rang} size={62} stupanj={cilj.rang.info.stupanj} /></span>}
        </span>
      </Link>
    );
  }
  if (!cilj?.rang) return null;
  return (
    <Link to="/napredak" className="cilj-dana">
      <span className="cilj-tekst">
        <span className="cilj-naslov">{koliko(cilj)}</span>
        <Serija c={cilj} />
        <span className="sporedno">Takes your {cilja(cilj)}</span>
      </span>
      <span className="cilj-rang"><RankIcon rang={cilj.rang.info.rang} size={100} stupanj={cilj.rang.info.stupanj} /></span>
    </Link>
  );
}

/** A small rank step beside its exercise: the reps that bring it, and its crest. */
export function KorakRanga({ c }: { c: CiljDana }) {
  const { v } = c.stavka;
  const cijelo = `${opisSerije(c, v)} takes your ${cilja(c)}`;
  return (
    <span className="korak-ranga" role="img" aria-label={cijelo} title={cijelo}>
      <RankIcon rang={c.rang!.info.rang} size={20} stupanj={c.rang!.info.stupanj} />{v.tip === 'vrijeme' ? opisSerije(c, v) : `× ${c.ponavljanja}`}
    </span>
  );
}
