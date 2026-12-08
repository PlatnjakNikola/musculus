import { zglobProblema } from '../data/vjezbe';
import type { Problem, Vjezba, Zglob } from '../types';

const MJESTO: Record<Zglob, string> = {
  koljeno: 'koljena', ledja: 'donja leđa', kuk: 'kukove', gleznjac: 'gležnjeve', rame: 'ramena', lakat: 'laktove', zapesce: 'zapešća'
};

/** What a coach would say before the first set, per joint. */
const SAVJET: Record<Zglob, string> = {
  koljeno: 'Kreni lakšom kilažom, spuštaj se polako i samo do dubine bez boli. Koljena prate smjer prstiju.',
  ledja: 'Prije svakog ponavljanja zategni trbuh i drži leđa ravno. Kilaža s kojom ti ostanu 2 do 3 ponavljanja u rezervi.',
  kuk: 'Spuštaj se samo do dubine bez boli, kontrolirano i bez trzaja na dnu.',
  gleznjac: 'Cijelo stopalo na podu, sporo gore i dolje. Ako steže, smanji raspon pokreta.',
  rame: 'Laktovi malo bliže tijelu, bez naglog spuštanja. Radije lakše i više ponavljanja.',
  lakat: 'Lakša kilaža i sporiji spust, a na vrhu ne zaključavaj lakat do kraja.',
  zapesce: 'Zapešće drži ravno, u liniji s podlakticom. Kod sklekova pomaže oslonac na šake ili ručke.'
};

const spoji = (dijelovi: string[]) => (dijelovi.length < 2 ? dijelovi.join('') : `${dijelovi.slice(0, -1).join(', ')} i ${dijelovi.at(-1)}`);

export interface Napomena {
  naslov: string;
  tekst: string;
}

/**
 * A short tip when today's exercise loads a joint the user marked as sore. Exercises that load it heavily
 * only get here when the user picked them, so those also point to a swap. Null when there is nothing to say.
 */
export function napomenaZaVjezbu(v: Vjezba, problemi: Problem[]): Napomena | null {
  const bolni = new Set(problemi.map(zglobProblema));
  const jako = v.opterecuje.filter((z) => bolni.has(z));
  const umjereno = (v.oprez ?? []).filter((z) => bolni.has(z) && !jako.includes(z));
  const zglobovi = [...jako, ...umjereno];
  if (!zglobovi.length) return null;

  const dijelovi = zglobovi.map((z) => SAVJET[z]);
  // One sore knee: lead with it on one-sided work, and on two-legged work don't let the other leg take over.
  if (zglobovi.includes('koljeno')) {
    const l = problemi.includes('koljeno_l');
    const d = problemi.includes('koljeno_d');
    if (l !== d) {
      dijelovi.push(v.jednostrano
        ? `Kreni ${l ? 'lijevom' : 'desnom'} nogom, a ${l ? 'desnom' : 'lijevom'} napravi isto toliko ponavljanja, ne više.`
        : `Pazi da težinu ne prebacuješ na ${l ? 'desnu' : 'lijevu'} nogu.`);
    }
  }
  if (jako.length) dijelovi.push('Ako zaboli, stisni "Nešto boli?" i zamijeni je.');

  return {
    naslov: `${jako.length ? 'Jače' : 'Malo'} opterećuje ${spoji(zglobovi.map((z) => MJESTO[z]))}`,
    tekst: dijelovi.join(' ')
  };
}
