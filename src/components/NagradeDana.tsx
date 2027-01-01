import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { CiljDana } from '../lib/danas';
import { opisSerije } from '../lib/format';
import { tezina } from '../lib/jedinice';
import type { MalaNagrada, Nagrade } from '../lib/nagrade';
import { RANG_NAZIVI } from '../lib/rang';
import type { Boss, StanjeRanga } from '../lib/rangLiga';
import { zaBrojTreninga } from '../lib/znacke';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { CiljRed, kratkoIme } from './CiljDana';
import { Ikona } from './Ikona';
import { GrbLige } from './LigaPrikaz';
import { LIGE } from './LigaDijelovi';
import { Medalja } from './Medalja';
import { RankIcon } from './RankIcon';

type Liga = Pick<StanjeRanga, 'liga' | 'divizija'>;

/** One small prize: its picture, its name and what to do for it. A tap opens where it lives. */
function Mala({ n, liga }: { n: MalaNagrada; liga: Liga }) {
  const [put, slika, naslov, opis] = ((): [string, ReactNode, string, string] => {
    switch (n.vrsta) {
      case 'znacka': return ['/profil', <Medalja z={n.znacka} velicina={42} />, n.znacka.naziv, 'New badge'];
      case 'tjedan': return ['/povijest', <span className="nagrada-znak"><Ikona ime="kvacica" velicina={22} debljina={2.4} /></span>, 'Full week', `Last one of ${n.tjedno}`];
      case 'svjetlo': return ['/liga', <GrbLige liga={liga.liga} velicina={42} />, liga.divizija ? 'Third light' : 'Second light', `${LIGE[liga.liga][0]}, ${n.xp} XP away`];
      case 'pr': return [`/vjezba/${n.stavka.v.id}`, <span className="nagrada-pr" aria-hidden="true">PR</span>, kratkoIme(n.stavka.v), `Hit ${opisSerije(n, n.stavka.v)}`];
      case 'korak': {
        const { kategorija, info } = n.cilj.rang!;
        return ['/napredak', <RankIcon rang={info.rang} size={42} stupanj={info.stupanj} />, `${KATEGORIJE_NAZIVI[kategorija]} to ${info.naziv.replace(`${RANG_NAZIVI[info.rang]} `, '')}`, `${kratkoIme(n.cilj.stavka.v)} ${opisSerije(n.cilj, n.cilj.stavka.v, true)}`];
      }
      case 'kg': return [`/vjezba/${n.stavka.v.id}`, <span className="nagrada-znak"><Ikona ime="gore" velicina={22} debljina={2.4} /></span>, `Try +${tezina(n.vise, n.stavka.v)}`, kratkoIme(n.stavka.v)];
    }
  })();
  return (
    <Link to={put} className="nagrada">
      {slika}
      <span className="nagrada-tekst">
        <strong>{naslov}{n.vrsta === 'pr' && <span className="sr">: new PR</span>}</strong>
        <span>{opis}</span>
      </span>
    </Link>
  );
}

/** What today's workout can bring, the rarest first: one big prize at most and two small ones. On a plain day only the small ones stand here. */
export function NagradeDana({ nagrade, otvaraLigu, boss, cilj, liga }: { nagrade: Nagrade; otvaraLigu: boolean; boss: Boss | null; cilj: CiljDana | null; liga: Liga }) {
  const { znacka, male } = nagrade;
  if (!otvaraLigu && !boss && !cilj && !znacka && !male.length) return null;
  return (
    <section className="nagrade" aria-label="Up for grabs today">
      <h2>Up for grabs today</h2>
      {otvaraLigu ? (
        <Link to="/liga" className="cilj-dana">
          <span className="cilj-tekst">
            <span className="cilj-naslov">The league opens</span>
            <strong className="cilj-serija">Finish this workout</strong>
            <span className="sporedno">You start as a {LIGE[liga.liga][0]}</span>
          </span>
          <span className="u-mraku" style={{ flex: 'none' }}><GrbLige liga={liga.liga} velicina={96} /></span>
        </Link>
      ) : boss || cilj ? <CiljRed boss={boss} cilj={cilj} /> : znacka && (
        <Link to="/profil" className="cilj-dana">
          <span className="cilj-tekst">
            <span className="cilj-naslov">{znacka.naziv}</span>
            <strong className="cilj-serija">Finish this workout</strong>
            <span className="sporedno">{zaBrojTreninga(znacka.id) ? 'New badge' : znacka.opis}</span>
          </span>
          <Medalja z={znacka} velicina={92} />
        </Link>
      )}
      {male.length > 0 && <div className="nagrade-male">{male.map((n) => <Mala key={n.vrsta + ('stavka' in n ? n.stavka.v.id : '')} n={n} liga={liga} />)}</div>}
    </section>
  );
}
