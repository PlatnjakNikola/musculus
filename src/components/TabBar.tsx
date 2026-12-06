import { NavLink } from 'react-router-dom';
import { Ikona, type ImeIkone } from './Ikona';

const STAVKE: { put: string; naziv: string; ikona: ImeIkone }[] = [
  { put: '/', naziv: 'Danas', ikona: 'danas' },
  { put: '/napredak', naziv: 'Napredak', ikona: 'napredak' },
  { put: '/povijest', naziv: 'Povijest', ikona: 'povijest' },
  { put: '/liga', naziv: 'Liga', ikona: 'liga' },
  { put: '/profil', naziv: 'Profil', ikona: 'profil' }
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Glavna navigacija">
      {STAVKE.map((s) => (
        <NavLink key={s.put} to={s.put} end={s.put === '/'}>
          <Ikona ime={s.ikona} velicina={24} />
          {s.naziv}
        </NavLink>
      ))}
    </nav>
  );
}
