import { useState } from 'react';
import { spremiVlastituVjezbu } from '../akcije';
import { dostupna, KATEGORIJE_NAZIVI, OPREMA_NAZIVI, zglobProblema, ZGLOBOVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { idVlastite } from '../lib/csv';
import type { Kategorija, Oprema, OpremaVjezbe, TipUnosa, Vjezba } from '../types';
import { Ikona } from './Ikona';
import { Sheet } from './Sheet';

const TIPOVI: [TipUnosa, string][] = [['kg', 'Kilaža i ponavljanja'], ['ponavljanja', 'Samo ponavljanja'], ['vrijeme', 'Vrijeme']];

/** Form for a new own exercise. Saves it and hands it back. */
export function NovaVjezba({ kategorija = 'ostalo', oprema = 'bucice', onSpremljena, onOdustani }: {
  kategorija?: Kategorija; oprema?: OpremaVjezbe; onSpremljena: (v: Vjezba) => void; onOdustani: () => void;
}) {
  const { p } = useStanje();
  const [nova, setNova] = useState<{ naziv: string; kategorija: Kategorija; tip: TipUnosa; oprema: OpremaVjezbe }>({ naziv: '', kategorija, tip: 'kg', oprema });
  const [greska, setGreska] = useState<string | null>(null);
  return (
    <div className="stup" style={{ gap: 10 }}>
      <label className="polje"><span>Naziv</span><input value={nova.naziv} onChange={(e) => setNova({ ...nova, naziv: e.target.value.slice(0, 40) })} placeholder="npr. Potisak na spravi za prsa" /></label>
      <label className="polje"><span>Skupina</span>
        <select value={nova.kategorija} onChange={(e) => setNova({ ...nova, kategorija: e.target.value as Kategorija })}>
          {Object.entries(KATEGORIJE_NAZIVI).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
      <label className="polje"><span>Što upisuješ</span>
        <select value={nova.tip} onChange={(e) => setNova({ ...nova, tip: e.target.value as TipUnosa })}>
          {TIPOVI.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
      <label className="polje"><span>Oprema</span>
        <select value={nova.oprema} onChange={(e) => setNova({ ...nova, oprema: e.target.value as OpremaVjezbe })}>
          {Object.entries(OPREMA_NAZIVI).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
      <span className="sporedno mali">Vlastite vježbe se prate i imaju graf, ali ne ulaze u rang, jer za njih nema poštene usporedbe.</span>
      {greska && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{greska}</p>}
      <div className="red">
        <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={nova.naziv.trim().length < 2} onClick={async () => {
          const id = idVlastite(nova.naziv.trim());
          if (p.vjezbe.has(id)) { setGreska('Vježba s tim nazivom već postoji.'); return; }
          const v: Vjezba = { id, naziv: nova.naziv.trim(), kategorija: nova.kategorija, tip: nova.tip, oprema: nova.oprema, opterecuje: [], standard: null, faktor: 1, vlastita: true };
          await spremiVlastituVjezbu(v);
          onSpremljena(v);
        }}>Spremi vježbu</button>
        <button type="button" className="gumb" onClick={onOdustani}>Odustani</button>
      </div>
    </div>
  );
}

const REDOSLIJED: Kategorija[] = ['noge', 'kuk', 'potisak', 'iznad', 'vuca', 'trup', 'ostalo'];

/**
 * Pick an exercise: the same group as the current one first, then every other group, all for the given equipment.
 * Exercises that load a sore joint stay pickable but say so. "Dodaj svoju vježbu" makes a new one on the spot.
 */
export function BiracVjezbe({ naslov, trenutna, oprema, iskoristene, onOdaberi, onZatvori }: {
  naslov: string; trenutna?: Vjezba; oprema: Oprema; iskoristene: string[]; onOdaberi: (v: Vjezba) => void; onZatvori: () => void;
}) {
  const { p } = useStanje();
  const [trazi, setTrazi] = useState('');
  const [nova, setNova] = useState(false);
  const bolni = new Set(p.profil.problemi.map(zglobProblema));
  const upit = trazi.trim().toLowerCase();
  const sve = [...p.vjezbe.values()]
    .filter((x) => dostupna(x, oprema) && !iskoristene.includes(x.id) && x.id !== trenutna?.id && !p.profil.iskljuceneVjezbe.includes(x.id))
    .filter((x) => x.naziv.toLowerCase().includes(upit));
  const skupine = trenutna ? [trenutna.kategorija, ...REDOSLIJED.filter((k) => k !== trenutna.kategorija)] : REDOSLIJED;
  const opis = (x: Vjezba) => {
    const jako = x.opterecuje.filter((z) => bolni.has(z));
    if (jako.length) return `Jače opterećuje: ${jako.map((z) => ZGLOBOVI.find(([y]) => y === z)?.[1].toLowerCase()).join(', ')}`;
    return x.vlastita ? 'Tvoja vježba' : x.standard ? 'Ulazi u rang' : 'Ne ulazi u rang';
  };

  return (
    <Sheet naslov={naslov} onZatvori={onZatvori}>
      {nova ? (
        <NovaVjezba kategorija={trenutna?.kategorija} onOdustani={() => setNova(false)} onSpremljena={onOdaberi} />
      ) : (
        <>
          <button type="button" className="gumb mekan" onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />Dodaj svoju vježbu</button>
          <label className="polje"><span>Traži</span><input value={trazi} onChange={(e) => setTrazi(e.target.value)} placeholder="npr. veslanje" /></label>
          {skupine.map((k) => {
            const u = sve.filter((x) => x.kategorija === k);
            if (!u.length) return null;
            return (
              <div key={k} className="stup" style={{ gap: 4 }}>
                <span className="sporedno mali">{KATEGORIJE_NAZIVI[k]}{trenutna && k === trenutna.kategorija ? ' · ista skupina' : ''}</span>
                <ul className="popis kartica" style={{ padding: '4px 16px' }}>
                  {u.map((x) => (
                    <li key={x.id}>
                      <button type="button" className="popis-red" onClick={() => onOdaberi(x)}>
                        <span className="stup" style={{ gap: 0 }}>
                          <span>{x.naziv}</span>
                          <span className="sporedno mali" style={{ color: x.opterecuje.some((z) => bolni.has(z)) ? 'var(--reward)' : undefined }}>{opis(x)}</span>
                        </span>
                        <Ikona ime="strelica" velicina={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {sve.length === 0 && <p className="sporedno">Nema takve vježbe za ovu opremu. Dodaj svoju.</p>}
        </>
      )}
    </Sheet>
  );
}
