// One picture, one meaning: the five tabs have their own (TabBar.tsx), and nothing here stands for two things.
const PUTEVI = {
  povijest: 'M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3.5 4v4h4',
  liga: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20.5h6',
  profil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  natrag: 'M15 5l-7 7 7 7',
  zatvori: 'M6 6l12 12M18 6 6 18',
  kvacica: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  zamjena: 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4',
  brisi: 'M9 5.5h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9L3 12zM12 9.5l5 5M17 9.5l-5 5',
  zvono: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4',
  minus: 'M5 12h14',
  vise: 'M5 12h.01M12 12h.01M19 12h.01',
  kamera: 'M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.4-2.1h6.2L16.5 7h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM12 16.2a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z',
  strelica: 'M9 6l6 6-6 6',
  dolje2: 'M6 9l6 6 6-6',
  trazi: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.8-4.8',
  kalendar: 'M5 5.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1zM4 10h16M8 3.5v4M16 3.5v4',
  stoperica: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9.5 2.5h5',
  plamen: 'M12 3c2.5 3 4 5.2 4 8a4 4 0 0 1-8 0c0-1.3.5-2.5 1.3-3.5.3 1.3 1 2 1.7 2.3C11 7 11.3 5 12 3zM6 15a6 6 0 0 0 12 0',
  zastava: 'M6 21V4M6 4h11l-2.5 4L17 12H6',
  sipka: 'M2.5 12h19M5.5 8.5v7M8.5 6.5v11M15.5 6.5v11M18.5 8.5v7',
  metar: 'M3 17 17 3l4 4L7 21zM7.5 12.5l2 2M10.5 9.5l2 2M13.5 6.5l2 2',
  termometar: 'M10 14.5V4.5a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0zM12 9v8',
  trcanje: 'M13.5 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8 21l3-6 3 2v4M6 12l3-4 4 1 3 3 3 1M11 15l2-6',
  mobilnost: 'M12 6.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4zM4.5 7.5 12 9.5l7.5-2M12 9.5v5l-5 6M12 14.5l5 6',
  zgib: 'M3 4h18M7 4v4M17 4v4M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7 8l3 3M17 8l-3 3M12 13v8',
  hibrid: 'M13 2 4 14h7l-1 8 9-12h-7z',
  podijeli: 'M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6',
  kanta: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  olovka: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4',
  bol: 'M9 3v5.5a3 3 0 0 0 6 0V3M9 21v-4a3 3 0 0 1 6 0v4M4.5 12.8H3M21 12.8h-1.5M5.6 8.8l-1.2-.8M5.6 16.8l-1.2.8M18.4 8.8l1.2-.8M18.4 16.8l1.2.8',
  upozorenje: 'M12 4 21 19.5H3zM12 10v4.5M12 17.2h.01',
  rang: 'M5 12.5l7-7 7 7M5 19l7-7 7 7',
  izgled: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 3.5v17M15 8.2h4M15 12h5.3M15 15.8h4',
  oznaka: 'M7 3.5h10a.5.5 0 0 1 .5.5v16.5L12 16.6l-5.5 3.9V4a.5.5 0 0 1 .5-.5z',
  popis: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
  oblak: 'M7.5 19a4.5 4.5 0 0 1-.6-8.96 5.5 5.5 0 0 1 10.6 1.02A4 4 0 0 1 17 19zM9.5 14l2 2 3.5-3.6',
  globus: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5z',
  osobna: 'M4 5.5h16a.5.5 0 0 1 .5.5v12a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V6a.5.5 0 0 1 .5-.5zM9 12a1.9 1.9 0 1 0 0-3.8A1.9 1.9 0 0 0 9 12zM6.2 15.6a2.9 2.9 0 0 1 5.6 0M14.5 10h3M14.5 14h3',
  spremnik: 'M4 4.5h16v4H4zM5.5 8.5V19a.5.5 0 0 0 .5.5h12a.5.5 0 0 0 .5-.5V8.5M10 12.5h4',
  lokot: 'M6.5 11h11a.5.5 0 0 1 .5.5v8a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-8a.5.5 0 0 1 .5-.5zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11M12 14.5v2',
  mobitel: 'M8 2.5h8a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1zM11 18.5h2',
  postavke: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
  uvoz: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  gore: 'M12 19V5M6 11l6-6 6 6',
  dolje: 'M12 5v14M6 13l6 6 6-6',
  sat: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  kruna: 'M3.5 8l4 4 4.5-7 4.5 7 4-4-1.5 11h-14zM5 21h14',
  stit: 'M12 3 19.5 6v6c0 4.6-3.2 8-7.5 9.5C7.7 20 4.5 16.6 4.5 12V6zM9 12l2 2 4-4',
  srce: 'M12 20s-7.8-4.7-7.8-10.3A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.8 2.4C19.8 15.3 12 20 12 20z',
  rucka: 'M8 6h.01M8 12h.01M8 18h.01M16 6h.01M16 12h.01M16 18h.01'
} as const;

export type ImeIkone = keyof typeof PUTEVI | 'igraj' | 'stani' | 'zvijezda';

/** The bare path of an icon, for a drawing that uses it (Medalja.tsx). */
export const putIkone = (ime: string): string | undefined => (PUTEVI as Record<string, string>)[ime];

/** Decorative icon; the button or text next to it carries the meaning. */
export function Ikona({ ime, velicina = 22, debljina = 1.8 }: { ime: ImeIkone; velicina?: number; debljina?: number }) {
  if (ime === 'igraj') {
    return (
      <svg width={velicina} height={velicina} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></svg>
    );
  }
  if (ime === 'stani') {
    return (
      <svg width={velicina} height={velicina} viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
    );
  }
  if (ime === 'zvijezda') {
    return (
      <svg width={velicina} height={velicina} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8z" fill="currentColor" /></svg>
    );
  }
  return (
    <svg width={velicina} height={velicina} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={debljina} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PUTEVI[ime]} />
    </svg>
  );
}

/** The arrow beside the name of a crest that opens: nothing else about a picture says that a tap does something. */
export function Otvara() {
  return <span className="otvara" aria-hidden="true"><Ikona ime="strelica" velicina={40} debljina={2.6} /></span>;
}
