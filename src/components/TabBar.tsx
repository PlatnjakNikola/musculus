import { NavLink } from 'react-router-dom';
import { SIMBOLI_RANGOVA } from '../data/zivotinje';

const R = (x: number, y: number, w: number, h: number, r = 1.4) => <rect x={x} y={y} width={w} height={h} rx={r} />;
/** The app's own signs: a loaded bar, plates that grow, a logbook, the mouse and a flexed arm. */
const ZNAKOVI = [
  <>{R(0.8, 11, 22.4, 2, 1)}{R(2.8, 7.6, 2.6, 8.8)}{R(6.2, 4.4, 3.6, 15.2)}{R(14.2, 4.4, 3.6, 15.2)}{R(18.6, 7.6, 2.6, 8.8)}</>,
  <>{R(2.4, 13.4, 5, 7.6)}{R(9.5, 8.4, 5, 12.6)}{R(16.6, 3, 5, 18)}</>,
  <path fillRule="evenodd" d="M7 1.8a1.1 1.1 0 0 1 1.1 1.1V4h7.8V2.9a1.1 1.1 0 0 1 2.2 0V4H19a2.4 2.4 0 0 1 2.4 2.4v12.8a2.4 2.4 0 0 1-2.4 2.4H5a2.4 2.4 0 0 1-2.4-2.4V6.4A2.4 2.4 0 0 1 5 4h.9V2.9A1.1 1.1 0 0 1 7 1.8zM16.9 10.2l-1.6-1.5-4.6 5-2.2-2.1-1.5 1.6 3.8 3.6z" />,
  <path fillRule="evenodd" d="M5.6 2.4a4.9 4.9 0 0 1 4.7 3.5 9.6 9.6 0 0 1 3.4 0 4.9 4.9 0 1 1 5.6 6.2c.1.4.1.8.1 1.2 0 3.6-3 7-6.3 8.7a2.4 2.4 0 0 1-2.2 0c-3.3-1.7-6.3-5.1-6.3-8.7 0-.4 0-.8.1-1.2A4.9 4.9 0 0 1 5.6 2.4zM9.2 12a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7zm5.6 0a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7z" />,
  <path d={SIMBOLI_RANGOVA[1]} transform="translate(.6 .6) scale(.0445)" />
];

const STAVKE = [
  { put: '/', naziv: 'Today' },
  { put: '/napredak', naziv: 'Progress' },
  { put: '/povijest', naziv: 'History' },
  { put: '/liga', naziv: 'League' },
  { put: '/profil', naziv: 'Profile' }
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Main navigation">
      {STAVKE.map((s, i) => (
        <NavLink key={s.put} to={s.put} end={s.put === '/'}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{ZNAKOVI[i]}</svg>
          {s.naziv}
        </NavLink>
      ))}
    </nav>
  );
}
