import { NavLink } from 'react-router-dom';
import { Ikona, type ImeIkone } from './Ikona';

const STAVKE: { put: string; naziv: string; ikona: ImeIkone }[] = [
  { put: '/', naziv: 'Today', ikona: 'danas' },
  { put: '/napredak', naziv: 'Progress', ikona: 'napredak' },
  { put: '/povijest', naziv: 'History', ikona: 'povijest' },
  { put: '/liga', naziv: 'League', ikona: 'liga' },
  { put: '/profil', naziv: 'Profile', ikona: 'profil' }
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Main navigation">
      {STAVKE.map((s) => (
        <NavLink key={s.put} to={s.put} end={s.put === '/'}>
          <Ikona ime={s.ikona} velicina={24} />
          {s.naziv}
        </NavLink>
      ))}
    </nav>
  );
}
