import { useContext, useEffect, useState } from 'react';
import { spremiVlastituVjezbu } from '../akcije';
import { dostupna, KATEGORIJA_MISICA, misicVjezbe, NAZIV_MISICA, OPREMA_NAZIVI, SKUPINE_MISICA, zglobProblema, ZGLOBOVI } from '../data/vjezbe';
import { StanjeKontekst } from '../kontekst';
import { idVlastite } from '../lib/csv';
import type { Misic, Oprema, OpremaVjezbe, Problem, TipUnosa, Vjezba } from '../types';
import { Ikona } from './Ikona';
import { Sheet } from './Sheet';

const TIPOVI: [TipUnosa, string][] = [['kg', 'Weight and reps'], ['ponavljanja', 'Reps only'], ['vrijeme', 'Time']];

/** Form for a new custom exercise. Saves it and hands it back. */
export function NovaVjezba({ naziv = '', misic = 'biceps', oprema = 'bucice', vjezbe, onSpremljena, onOdustani }: {
  naziv?: string; misic?: Misic; oprema?: OpremaVjezbe; onSpremljena: (v: Vjezba) => void; onOdustani: () => void;
  /** The exercises to check the name against, where there is no app state yet (the first questions). */
  vjezbe?: Map<string, Vjezba>;
}) {
  const stanje = useContext(StanjeKontekst);
  const sveVjezbe = vjezbe ?? stanje?.p.vjezbe ?? new Map<string, Vjezba>();
  const [nova, setNova] = useState<{ naziv: string; misic: Misic; tip: TipUnosa; oprema: OpremaVjezbe }>({ naziv: naziv.slice(0, 40), misic, tip: 'kg', oprema });
  const [greska, setGreska] = useState<string | null>(null);
  return (
    <div className="stup" style={{ gap: 10 }}>
      <label className="polje"><span>Name</span><input autoComplete="off" value={nova.naziv} onChange={(e) => setNova({ ...nova, naziv: e.target.value.slice(0, 40) })} placeholder="e.g. Chest press machine" /></label>
      <label className="polje"><span>Muscle</span>
        <select value={nova.misic} onChange={(e) => setNova({ ...nova, misic: e.target.value as Misic })}>
          {SKUPINE_MISICA.map((g) => (
            <optgroup key={g.naziv} label={g.naziv}>
              {g.misici.map(([m, n]) => <option key={m} value={m}>{n}</option>)}
            </optgroup>
          ))}
          <optgroup label="Other"><option value="kardio">Cardio</option></optgroup>
        </select>
      </label>
      <label className="polje"><span>What you log</span>
        <select value={nova.tip} onChange={(e) => setNova({ ...nova, tip: e.target.value as TipUnosa })}>
          {TIPOVI.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
      <label className="polje"><span>Equipment</span>
        <select value={nova.oprema} onChange={(e) => setNova({ ...nova, oprema: e.target.value as OpremaVjezbe })}>
          {Object.entries(OPREMA_NAZIVI).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </label>
      <span className="sporedno mali">Custom exercises are tracked and get a chart, but they don't count for rank, since there's no fair comparison for them.</span>
      {greska && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{greska}</p>}
      <div className="red">
        <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={nova.naziv.trim().length < 2} onClick={async () => {
          const id = idVlastite(nova.naziv.trim());
          if (sveVjezbe.has(id)) { setGreska('An exercise with that name already exists.'); return; }
          const v: Vjezba = { id, naziv: nova.naziv.trim(), kategorija: KATEGORIJA_MISICA[nova.misic], misic: nova.misic, tip: nova.tip, oprema: nova.oprema, opterecuje: [], standard: null, faktor: 1, vlastita: true };
          await spremiVlastituVjezbu(v);
          onSpremljena(v);
        }}>Save exercise</button>
        <button type="button" className="gumb" onClick={onOdustani}>Cancel</button>
      </div>
    </div>
  );
}

/** Lower case, no accents or punctuation, plural "s" dropped: "Single-Arm Push-Ups" and "single arm pushup" meet. */
const normaliziraj = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const rijeciUpita = (t: string) => normaliziraj(t).split(' ').filter(Boolean).map((r) => (r.length > 3 && r.endsWith('s') && !r.endsWith('ss') ? r.slice(0, -1) : r));

/** Every word of the search is somewhere in the name (or another name it goes by), in any order. */
function odgovara(v: Vjezba, upit: string[], drugaImena: Record<string, string[]>): boolean {
  if (!upit.length) return true;
  return [v.naziv, ...(drugaImena[v.id] ?? [])].some((ime) => {
    const n = normaliziraj(ime);
    const spojeno = n.replace(/ /g, '');
    return upit.every((r) => n.includes(r) || spojeno.includes(r));
  });
}

const KARDIO = 'Cardio';
const ISTEZANJE = 'Stretching';
const OPREMA_FILTER: [OpremaVjezbe, string][] = [['sipka', 'Barbell'], ['bucice', 'Dumbbells'], ['sprava', 'Machine'], ['kabel', 'Cable'], ['bez', 'Bodyweight'], ['sipka_zgibovi', 'Bar'], ['kettlebell', 'Kettlebell']];

/**
 * Pick an exercise, grouped by muscle (chest, back, shoulders, arms, legs, core and their parts), then cardio and
 * stretches: the current exercise's muscle first, for the equipment at hand. Search takes the words in any order and
 * other names gyms use. Exercises that load a sore joint stay pickable but say so.
 * "Add your own exercise" makes a new one on the spot.
 */
export function BiracVjezbe({ naslov, trenutna, oprema, iskoristene, onOdaberi, onZatvori, noviNaziv, vjezbe, problemi }: {
  naslov: string; trenutna?: Vjezba; oprema: Oprema; iskoristene: string[]; onOdaberi: (v: Vjezba) => void; onZatvori: () => void;
  /** Starts "Add your own exercise" with this name, for an exercise brought from elsewhere. */
  noviNaziv?: string;
  /** Where there is no app state yet (the first questions): the exercises and sore spots to use. */
  vjezbe?: Map<string, Vjezba>;
  problemi?: Problem[];
}) {
  const stanje = useContext(StanjeKontekst);
  const sveVjezbe = vjezbe ?? stanje?.p.vjezbe ?? new Map<string, Vjezba>();
  const iskljucene = stanje?.p.profil.iskljuceneVjezbe ?? [];
  const [trazi, setTrazi] = useState('');
  const [nova, setNova] = useState(false);
  const [skupina, setSkupina] = useState<string | null>(null);
  const [opremaFilter, setOpremaFilter] = useState<OpremaVjezbe | null>(null);
  const [drugaImena, setDrugaImena] = useState<Record<string, string[]>>({});
  useEffect(() => {
    let vazi = true;
    void import('../data/imena').then(({ DRUGA_IMENA }) => vazi && setDrugaImena(DRUGA_IMENA));
    return () => { vazi = false; };
  }, []);
  const bolni = new Set((problemi ?? stanje?.p.profil.problemi ?? []).map(zglobProblema));
  const upit = rijeciUpita(trazi);
  const sve = [...sveVjezbe.values()]
    .filter((x) => !x.ukinuta && dostupna(x, oprema) && !iskoristene.includes(x.id) && x.id !== trenutna?.id && !iskljucene.includes(x.id))
    .filter((x) => !opremaFilter || x.oprema === opremaFilter)
    .filter((x) => odgovara(x, upit, drugaImena));
  const moj = trenutna ? misicVjezbe(trenutna) : undefined;
  const kardio = (x: Vjezba) => misicVjezbe(x) === 'kardio';
  const odjeljci: { kljuc: string; naslov: string; vjezbe: Vjezba[]; isti?: boolean }[] = SKUPINE_MISICA
    .filter((g) => !skupina || g.naziv === skupina)
    .flatMap((g) => g.misici.map(([m]) => ({
      kljuc: m, isti: m === moj && !trenutna?.istezanje,
      naslov: `${g.naziv === NAZIV_MISICA[m] ? g.naziv : `${g.naziv} · ${NAZIV_MISICA[m]}`}${m === moj && !trenutna?.istezanje ? ' · same muscle' : ''}`,
      vjezbe: sve.filter((x) => misicVjezbe(x) === m && !x.istezanje)
    })))
    .sort((a, b) => Number(!!b.isti) - Number(!!a.isti));
  if (!skupina || skupina === KARDIO) odjeljci.push({ kljuc: 'kardio', naslov: KARDIO, vjezbe: sve.filter((x) => kardio(x) && !x.istezanje) });
  if (!skupina || skupina === ISTEZANJE) {
    const redMisica = SKUPINE_MISICA.flatMap((g) => g.misici.map(([m]) => m));
    const istezanja = {
      kljuc: 'istezanje', naslov: 'Stretching and mobility',
      vjezbe: sve.filter((x) => x.istezanje).sort((a, b) => redMisica.indexOf(misicVjezbe(a)) - redMisica.indexOf(misicVjezbe(b)) || a.naziv.localeCompare(b.naziv))
    };
    if (trenutna?.istezanje) odjeljci.unshift(istezanja); else odjeljci.push(istezanja);
  }
  const opis = (x: Vjezba) => {
    const jako = x.opterecuje.filter((z) => bolni.has(z));
    if (jako.length) return `Hard on: ${jako.map((z) => ZGLOBOVI.find(([y]) => y === z)?.[1].toLowerCase()).join(', ')}`;
    if (x.vlastita) return 'Your exercise';
    return `${x.istezanje ? NAZIV_MISICA[misicVjezbe(x)] : OPREMA_NAZIVI[x.oprema]}${x.standard ? ' · counts for rank' : ''}`;
  };
  const ukupno = odjeljci.reduce((n, o) => n + o.vjezbe.length, 0);

  return (
    <Sheet naslov={naslov} onZatvori={onZatvori}>
      {nova ? (
        <NovaVjezba naziv={noviNaziv} vjezbe={sveVjezbe} misic={moj} onOdustani={() => setNova(false)} onSpremljena={onOdaberi} />
      ) : (
        <>
          <button type="button" className="gumb mekan" onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />Add your own exercise</button>
          <label className="polje"><span>Search</span><input type="text" enterKeyHint="search" autoComplete="off" value={trazi} onChange={(e) => setTrazi(e.target.value)} placeholder="e.g. single arm cable row" /></label>
          <div className="cipovi klizni" role="group" aria-label="Muscle group">
            <button type="button" className="cip" aria-pressed={!skupina} onClick={() => setSkupina(null)}>All</button>
            {[...SKUPINE_MISICA.map((g) => g.naziv), KARDIO, ISTEZANJE].map((g) => <button key={g} type="button" className="cip" aria-pressed={skupina === g} onClick={() => setSkupina(skupina === g ? null : g)}>{g}</button>)}
          </div>
          <div className="cipovi klizni" role="group" aria-label="Equipment">
            {OPREMA_FILTER.filter(([o]) => [...sveVjezbe.values()].some((x) => x.oprema === o && dostupna(x, oprema))).map(([o, n]) => (
              <button key={o} type="button" className="cip" aria-pressed={opremaFilter === o} onClick={() => setOpremaFilter(opremaFilter === o ? null : o)}>{n}</button>
            ))}
          </div>
          {upit.length > 0 && <span className="sporedno mali" aria-live="polite">{ukupno === 1 ? '1 exercise' : `${ukupno} exercises`}</span>}
          {odjeljci.map(({ kljuc, naslov: n, vjezbe: u }) => {
            if (!u.length) return null;
            return (
              <div key={kljuc} className="stup" style={{ gap: 4 }}>
                <span className="sporedno mali">{n}</span>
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
          {ukupno === 0 && <p className="sporedno">No such exercise{opremaFilter ? ' with that equipment' : ''}. Try other words, or add your own.</p>}
        </>
      )}
    </Sheet>
  );
}
