import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import type { CiljDana } from '../lib/danas';
import { mn, opisSerije } from '../lib/format';
import { tezina } from '../lib/jedinice';
import type { Boss } from '../lib/rangLiga';
import { RANG_NAZIVI } from '../lib/rang';
import type { Vjezba } from '../types';
import { Pecati, stoTreba } from './LigaBoss';
import { LIGE } from './LigaDijelovi';
import { bojaLige, GrbLige } from './LigaPrikaz';
import { RankIcon } from './RankIcon';
import { malim, prevedi } from '../lib/jezik';

/** "Hack Squat (Machine)" as "Hack Squat": where only a glance is meant, the equipment takes room. */
export const kratkoIme = (v: Pick<Vjezba, 'naziv'>) => v.naziv.replace(/\s*\([^)]*\)$/, '');

const REDNI = [prevedi('First#pr'), prevedi('Second#pr'), prevedi('Third#pr')];
const BROJEVI = ['', prevedi('one'), prevedi('two'), prevedi('three')];
/** "legs to Elite III", the rank never split between two lines. */
const cilja = (c: CiljDana) => c.rang && prevedi('{0} to {1}#rank', malim(KATEGORIJE_NAZIVI[c.rang.kategorija]), c.rang.info.naziv.replace(' ', '\u00A0'));

/** What that set does to the boss: "Second PR, legs to Elite III", and only the last one beats it. */
function ucinak(b: Boss, c: CiljDana): string {
  const ime = LIGE[b.liga][0];
  const zadnji = b.potrebno - b.pr.length === 1;
  if (c.rang) return `${zadnji ? prevedi('Beats the {0}', ime) : `${REDNI[b.pr.length]} PR`}, ${cilja(c)}`;
  return zadnji ? prevedi('New PR, moves you up') : prevedi('{0} PR of {1}', REDNI[b.pr.length], BROJEVI[b.potrebno]);
}

/** How far the new rank is, said the way it's lifted: by a rep or by a plate. */
function koliko({ stavka: { v, proslo }, kg, ponavljanja, rang }: CiljDana): string {
  const ime = RANG_NAZIVI[rang!.info.rang];
  if (proslo && kg && kg > proslo.kg) return prevedi('{0} from {1}', tezina(kg - proslo.kg, v), ime);
  if (proslo && kg === proslo.kg && ponavljanja === proslo.ponavljanja + 1) return prevedi('One rep from {0}', ime);
  return prevedi('{0} is in reach', ime);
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
          <span className="cilj-naslov">{prevedi('Beat the {0}', LIGE[boss.liga][0])}</span>
          <span className="red">
            <Pecati od={boss.potrebno} imam={boss.pr.length} />
            {cilj && <span className="sporedno">{ostalo === 1 ? prevedi('Last workout') : prevedi('{0} left', mn(ostalo, 'workout'))}</span>}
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
        <span className="sporedno">{prevedi('Takes your')}{' '}{cilja(cilj)}</span>
      </span>
      <span className="cilj-rang"><RankIcon rang={cilj.rang.info.rang} size={100} stupanj={cilj.rang.info.stupanj} /></span>
    </Link>
  );
}
