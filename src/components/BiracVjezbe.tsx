import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { spremiVlastituVjezbu } from '../akcije';
import { dostupna, KATEGORIJA_MISICA, misicVjezbe, NAZIV_MISICA, OPREMA_NAZIVI, SKUPINE_MISICA, zglobProblema, ZGLOBOVI } from '../data/vjezbe';
import { StanjeKontekst } from '../kontekst';
import { idVlastite } from '../lib/csv';
import { imeIOprema, mn } from '../lib/format';
import { odrezi } from '../lib/tekst';
import type { Misic, Oprema, OpremaVjezbe, Problem, TipUnosa, Vjezba } from '../types';
import { Ikona } from './Ikona';
import { ImeVjezbe } from './ImeVjezbe';
import { Sheet } from './Sheet';
import { DodajSvoju, FilterVjezbi, PopisVjezbi, useTrazenje, useVisinaTipkovnice } from './TrazenjeVjezbi';
import { Trazilica } from './Trazilica';
import { malim, prevedi } from '../lib/jezik';

const PRAZNO = new Map<string, Vjezba>();

const TIPOVI: [TipUnosa, string][] = [['kg', prevedi('Weight and reps')], ['ponavljanja', prevedi('Reps only')], ['vrijeme', prevedi('Time')]];

/** Form for a new custom exercise. Saves it and hands it back. */
export function NovaVjezba({ naziv = '', misic = 'biceps', oprema = 'bucice', vjezbe, onSpremljena, onOdustani }: {
  naziv?: string; misic?: Misic; oprema?: OpremaVjezbe; onSpremljena: (v: Vjezba) => void; onOdustani: () => void;
  /** The exercises to check the name against, where there is no app state yet (the first questions). */
  vjezbe?: Map<string, Vjezba>;
}) {
  const stanje = useContext(StanjeKontekst);
  const sveVjezbe = vjezbe ?? stanje?.p.vjezbe ?? new Map<string, Vjezba>();
  const [nova, setNova] = useState<{ naziv: string; misic: Misic; tip: TipUnosa; oprema: OpremaVjezbe }>({ naziv: odrezi(naziv, 40), misic, tip: 'kg', oprema });
  const [greska, setGreska] = useState<string | null>(null);
  return (
    <div className="stup" style={{ gap: 12 }}>
      <label className="polje"><span>{prevedi('Name')}</span><input autoComplete="off" value={nova.naziv} onChange={(e) => setNova({ ...nova, naziv: odrezi(e.target.value, 40) })} placeholder={prevedi('e.g. Chest press machine')} /></label>
      <label className="polje"><span>{prevedi('Muscle#label')}</span>
        <select value={nova.misic} onChange={(e) => setNova({ ...nova, misic: e.target.value as Misic })}>
          {SKUPINE_MISICA.map((g) => (
            <optgroup key={g.naziv} label={g.naziv}>
              {g.misici.map(([m, n]) => <option key={m} value={m}>{n}</option>)}
            </optgroup>
          ))}
          <optgroup label={prevedi('Other')}><option value="kardio">{prevedi('Cardio')}</option></optgroup>
        </select>
      </label>
      <label className="polje"><span>{prevedi('What you log')}</span>
        <select value={nova.tip} onChange={(e) => setNova({ ...nova, tip: e.target.value as TipUnosa })}>
          {TIPOVI.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
      <label className="polje"><span>{prevedi('Equipment')}</span>
        <select value={nova.oprema} onChange={(e) => setNova({ ...nova, oprema: e.target.value as OpremaVjezbe })}>
          {Object.entries(OPREMA_NAZIVI).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
      <span className="sporedno mali">{prevedi('Your own exercises get a chart, but no rank.')}</span>
      {greska && <p role="alert" style={{ color: 'var(--danger)', fontSize: '.875rem' }}>{greska}</p>}
      <div className="red">
        <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={nova.naziv.trim().length < 2} onClick={async () => {
          const id = idVlastite(nova.naziv.trim(), sveVjezbe.values());
          if (sveVjezbe.has(id)) { setGreska(prevedi('An exercise with that name already exists.')); return; }
          const v: Vjezba = { id, naziv: nova.naziv.trim(), kategorija: KATEGORIJA_MISICA[nova.misic], misic: nova.misic, tip: nova.tip, oprema: nova.oprema, opterecuje: [], standard: null, faktor: 1, vlastita: true };
          await spremiVlastituVjezbu(v);
          onSpremljena(v);
        }}>{prevedi('Save exercise')}</button>
        <button type="button" className="gumb" onClick={onOdustani}>{prevedi('Cancel')}</button>
      </div>
    </div>
  );
}


/**
 * Pick an exercise. The whole screen is the search: tapped, its box goes to the very top and the results start right under
 * it, above the keyboard. Nothing typed: everything by muscle, the current exercise's muscle first, for the equipment at
 * hand. Exercises that load a sore joint stay pickable but say so. What isn't there is added with the name typed.
 */
export function BiracVjezbe({ naslov, trenutna, oprema, iskoristene, onOdaberi, onZatvori, noviNaziv = '', vjezbe, problemi, skupina: prvaSkupina = null }: {
  naslov: string; trenutna?: Vjezba; oprema: Oprema; iskoristene: string[]; onOdaberi: (v: Vjezba) => void; onZatvori: () => void;
  /** Already typed in when it opens, for an exercise brought from elsewhere. */
  noviNaziv?: string;
  /** Where there is no app state yet (the first questions): the exercises and sore spots to use. */
  vjezbe?: Map<string, Vjezba>;
  problemi?: Problem[];
  /** The muscle group (or cardio) it opens on. */
  skupina?: string | null;
}) {
  const stanje = useContext(StanjeKontekst);
  const sveVjezbe = vjezbe ?? stanje?.p.vjezbe ?? PRAZNO;
  const iskljucene = stanje?.p.profil.iskljuceneVjezbe;
  const serije = stanje?.p.serije;
  const [trazi, setTrazi] = useState(noviNaziv);
  // Once the box is tapped the title goes and doesn't come back: rows that moved as the keyboard closes would catch the wrong tap.
  const [trazimo, setTrazimo] = useState(!!noviNaziv);
  const [nova, setNova] = useState(false);
  const [skupina, setSkupina] = useState(prvaSkupina);
  const [opremaFilter, setOpremaFilter] = useState<OpremaVjezbe | null>(null);
  const okvir = useRef<HTMLDivElement>(null);
  const tipkovnica = useVisinaTipkovnice();
  const bolni = new Set((problemi ?? stanje?.p.profil.problemi ?? []).map(zglobProblema));
  const bez = iskoristene.join();
  const moguce = useMemo(() => {
    const van = new Set([...bez.split(','), ...(iskljucene ?? []), trenutna?.id]);
    return [...sveVjezbe.values()].filter((x) => !x.ukinuta && dostupna(x, oprema) && !van.has(x.id));
  }, [sveVjezbe, oprema, bez, iskljucene, trenutna?.id]);
  const opreme = useMemo(() => new Set(moguce.map((x) => x.oprema)), [moguce]);
  const odradene = useMemo(() => new Set(serije?.map((s) => s.vjezbaId)), [serije]);
  const { odjeljci, ukupno, nista } = useTrazenje({ vjezbe: moguce, trazi, skupina, oprema: opremaFilter, trenutna, odradene });
  const upit = trazi.trim();
  const opis = (x: Vjezba) => {
    const jako = x.opterecuje.filter((z) => bolni.has(z));
    if (jako.length) return prevedi('Hard on: {0}', jako.map((z) => malim(ZGLOBOVI.find(([y]) => y === z)?.[1] ?? '')).join(', '));
    if (x.vlastita) return prevedi('Your exercise');
    return `${x.istezanje ? NAZIV_MISICA[misicVjezbe(x)] : imeIOprema(x)[1] ?? OPREMA_NAZIVI[x.oprema]}${x.standard ? prevedi(' · counts for rank') : ''}`;
  };
  // A new search starts from its best match, wherever the last one was left.
  useEffect(() => { okvir.current?.scrollTo(0, 0); }, [upit, skupina, opremaFilter]);

  if (nova) {
    return (
      <Sheet naslov={prevedi('Your own exercise')} onZatvori={onZatvori}>
        <NovaVjezba naziv={upit} vjezbe={sveVjezbe} misic={trenutna && misicVjezbe(trenutna)} onOdustani={() => setNova(false)} onSpremljena={onOdaberi} />
      </Sheet>
    );
  }
  return (
    <Sheet naslov={naslov} onZatvori={onZatvori} cijeli bezNaslova={trazimo} dno={tipkovnica}
      glava={<>
        <Trazilica vrijednost={trazi} onChange={setTrazi} onFokus={() => setTrazimo(true)} ime={prevedi('Search')} primjer={prevedi('e.g. single arm cable row')} />
        <FilterVjezbi skupina={skupina} oprema={opremaFilter} opreme={opreme} onSkupina={setSkupina} onOprema={setOpremaFilter} />
      </>}>
      <div className="nalazi" ref={okvir}>
        <span className="sr" role="status">{upit && (nista ? prevedi('Nothing for {0}', upit) : ukupno ? mn(ukupno, 'exercise') : '')}</span>
        <PopisVjezbi odjeljci={odjeljci} okvir={okvir} ime={prevedi('Exercises')} red={(x) => (
          <button type="button" className="popis-red" onClick={() => onOdaberi(x)}>
            <span className="stup" style={{ gap: 0 }}>
              <span><ImeVjezbe v={x} /></span>
              <span className="sporedno mali" style={{ color: x.opterecuje.some((z) => bolni.has(z)) ? 'var(--reward)' : undefined }}>{opis(x)}</span>
            </span>
            <Ikona ime="strelica" velicina={18} />
          </button>
        )}>
          <DodajSvoju upit={upit} nista={nista} filtri={!!(skupina || opremaFilter)} onDodaj={() => setNova(true)} />
        </PopisVjezbi>
      </div>
    </Sheet>
  );
}
