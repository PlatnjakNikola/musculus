import { NavLink } from 'react-router-dom';
import { SIMBOLI_RANGOVA } from '../data/zivotinje';
import { prevedi } from '../lib/jezik';

const R = (x: number, y: number, w: number, h: number, r = 1.4) => <rect x={x} y={y} width={w} height={h} rx={r} />;
/** The app's own signs: a loaded bar, plates that grow, the mouse and a flexed arm. */
const ZNAKOVI = [
  <>{R(0.8, 11, 22.4, 2, 1)}{R(2.8, 7.6, 2.6, 8.8)}{R(6.2, 4.4, 3.6, 15.2)}{R(14.2, 4.4, 3.6, 15.2)}{R(18.6, 7.6, 2.6, 8.8)}</>,
  <>{R(2.4, 13.4, 5, 7.6)}{R(9.5, 8.4, 5, 12.6)}{R(16.6, 3, 5, 18)}</>,
  <path fillRule="evenodd" d="M5.6 2.4a4.9 4.9 0 0 1 4.7 3.5 9.6 9.6 0 0 1 3.4 0 4.9 4.9 0 1 1 5.6 6.2c.1.4.1.8.1 1.2 0 3.6-3 7-6.3 8.7a2.4 2.4 0 0 1-2.2 0c-3.3-1.7-6.3-5.1-6.3-8.7 0-.4 0-.8.1-1.2A4.9 4.9 0 0 1 5.6 2.4zM9.2 12a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7zm5.6 0a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7z" />,
  <path d={SIMBOLI_RANGOVA[1]} transform="translate(.6 .6) scale(.0445)" />
];

const STAVKE = [
  { put: '/', naziv: prevedi('Today') },
  { put: '/napredak', naziv: prevedi('Progress') },
  { put: '/liga', naziv: prevedi('League') },
  { put: '/profil', naziv: prevedi('Profile') }
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label={prevedi('Main navigation')}>
      {STAVKE.map((s, i) => (
        <NavLink key={s.put} to={s.put} end={s.put === '/'}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{ZNAKOVI[i]}</svg>
          {s.naziv}
        </NavLink>
      ))}
    </nav>
  );
}
