import { useState, type ReactNode } from 'react';
import { ZGLOBOVI } from '../../data/vjezbe';
import { br, formatVrijeme, mn, parseBroj } from '../../lib/format';
import { izKg, procitajTezinu, tezina } from '../../lib/jedinice';
import type { VjezbaTreninga } from '../../lib/redovi';
import type { NacinOcjene } from '../../lib/rpe';
import { XP } from '../../lib/xp';
import { odrezi } from '../../lib/tekst';
import type { Vjezba, Zglob } from '../../types';
import { DrziGumb } from '../DrziGumb';
import { Ikona } from '../Ikona';
import { PoljeKojePamti } from '../PoljeKojePamti';
import { Sheet } from '../Sheet';
import { prevedi } from '../../lib/jezik';
import { prevediRedak } from '../../lib/jezikJsx';

/** Everything else about an exercise, one tap away from its name. */
export function ProzorVjezbe({ x, opis, savjet, izbor, onZatvori }: {
  x: VjezbaTreninga; opis: ReactNode;
  /** What to lift today and why, and what the next rank step takes. */
  savjet: string[];
  izbor: [naziv: string, radi: () => void][];
  onZatvori: () => void;
}) {
  return (
    <Sheet naslov={x.v.naziv} onZatvori={onZatvori}>
      <div className="vjezba-prozor">
        <p>{opis}</p>
        {savjet.map((s) => <p key={s}>{s}</p>)}
      </div>
      <ul className="popis kartica izbor-vjezbe">
        {izbor.map(([naziv, radi]) => <li key={naziv}><button type="button" className="popis-red" onClick={radi}><span>{naziv}</span></button></li>)}
      </ul>
    </Sheet>
  );
}

export function ProzorBol({ v, opcije, onOdaberi, onPreskoci, onZatvori }: { v: Vjezba; opcije: (z: Zglob) => Vjezba[]; onOdaberi: (o: Vjezba) => void; onPreskoci: () => void; onZatvori: () => void }) {
  const [zglob, setZglob] = useState<Zglob | null>(null);
  const ponuda = zglob ? opcije(zglob) : [];
  return (
    <Sheet naslov={prevedi('Something hurts?')} onZatvori={onZatvori}>
      <p className="sporedno">{prevedi('Where does it hurt? We\'ll swap {0} for an exercise from the same group that\'s easier on that spot.', v.naziv)}</p>
      <div className="cipovi">
        {ZGLOBOVI.map(([z, n]) => <button key={z} type="button" className="cip" aria-pressed={zglob === z} onClick={() => setZglob(z)}>{n}</button>)}
      </div>
      {zglob && (ponuda.length ? (<>
        {!v.opterecuje.includes(zglob) && <p className="sporedno">{prevedi('{0} doesn\'t usually load that spot much. If it hurts here too, lower the weight or skip the exercise.', v.naziv)}</p>}
        <ul className="popis kartica">
          {ponuda.map((o) => (
            <li key={o.id}>
              <button type="button" className="popis-red" onClick={() => onOdaberi(o)}>
                <span className="stup" style={{ gap: 0 }}><strong>{o.naziv}</strong><span className="sporedno mali">{o.standard ? prevedi('Counts for rank') : prevedi('Doesn\'t count for rank')}</span></span>
                <Ikona ime="strelica" velicina={18} />
              </button>
            </li>
          ))}
        </ul>
      </>) : <p className="sporedno">{prevedi('There\'s no good swap with this equipment. Skip the exercise today.')}</p>)}
      <button type="button" className="gumb" onClick={onPreskoci}>{prevedi('Skip this exercise today')}</button>
      <p className="sporedno mali">{prevedi('If the pain doesn\'t go away or is sharp, stop the workout and see a doctor or physiotherapist.')}</p>
    </Sheet>
  );
}

export function ProzorDokad({ stara, nova, onOdaberi, onZatvori }: { stara: Vjezba; nova: Vjezba; onOdaberi: (zauvijek: boolean) => void; onZatvori: () => void }) {
  return (
    <Sheet naslov={prevedi('For how long?')} onZatvori={onZatvori}>
      <p className="sporedno" style={{ fontSize: '1rem' }}>{prevedi('{0} instead of {1}', nova.naziv, stara.naziv)}.</p>
      <div className="stup prozor-pitanje">
        <button type="button" className="gumb glavni" onClick={() => onOdaberi(false)}>{prevedi('Only this workout')}</button>
        <button type="button" className="gumb" onClick={() => onOdaberi(true)}>{prevedi('Every time from now on')}</button>
      </div>
    </Sheet>
  );
}

export function ProzorBiljeske({ v, tekst, onSpremi, onZatvori }: { v: Vjezba; tekst: string; onSpremi: (t: string) => void; onZatvori: () => void }) {
  return (
    <Sheet naslov={prevedi('Note: {0}', v.naziv)} onZatvori={onZatvori}>
      <p className="sporedno">{prevedi('For example seat height, grip or machine.')}</p>
      <form className="stup" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); onSpremi(String(new FormData(e.currentTarget).get('biljeska') ?? '')); }}>
        <textarea name="biljeska" rows={3} defaultValue={tekst} maxLength={200} aria-label={prevedi('Note')} autoFocus />
        <button type="submit" className="gumb glavni">{prevedi('Save note')}</button>
      </form>
    </Sheet>
  );
}

/** A plan in percentages needs the most that can be lifted once. */
export function ProzorMaks({ x, onSpremi, onZatvori }: { x: VjezbaTreninga; onSpremi: (kg: number) => void; onZatvori: () => void }) {
  const pocetno = x.jedanRM ? br(izKg(x.jedanRM, x.jed), 1) : '';
  const [unos, setUnos] = useState(pocetno);
  const n = parseBroj(unos);
  return (
    <Sheet naslov={prevedi('Your 1RM')} onZatvori={onZatvori}>
      <p className="sporedno">{prevedi('This plan works from your 1RM. Enter the most you can lift once on {0}, or a good guess.', x.v.naziv)}</p>
      <form className="stup" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); if (n) onSpremi(procitajTezinu(n, x.jed, x.jedanRM ?? undefined)!); }}>
        <label className="polje"><span>1RM ({x.jed})</span><input autoComplete="off" autoFocus inputMode="decimal" value={unos} onChange={(e) => setUnos(e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.').slice(0, 6))} placeholder="e.g. 100" /></label>
        <button type="submit" className="gumb glavni" disabled={!n}>{prevedi('Save')}</button>
      </form>
    </Sheet>
  );
}

export function ProzorKraja({ radnih, ima, ostalo, sekunde, kratko, biljeska, sprema, onBiljeska, onZavrsi, onObrisi, onZatvori }: {
  /** Working sets done, and whether there is any set at all. */
  radnih: number; ima: boolean;
  ostalo: number; sekunde: number;
  /** Too short to earn anything. */
  kratko: boolean;
  biljeska: string; sprema: boolean;
  onBiljeska: (t: string) => void; onZavrsi: () => void; onObrisi: () => void; onZatvori: () => void;
}) {
  return (
    <Sheet naslov={prevedi('Finish workout?')} onZatvori={onZatvori}>
      {!ima ? (<>
        <p className="sporedno">{prevedi('No sets yet. You can discard the workout and nothing will be saved.')}</p>
        <DrziGumb onPotvrdi={onObrisi}>{prevedi('Hold to discard workout')}</DrziGumb>
      </>) : (<>
        <p>{prevedi('{0} in {1}', mn(radnih, prevedi('working set')), formatVrijeme(sekunde))}.{ostalo > 0 && prevedi(' {0} not done.', mn(ostalo, 'set'))}</p>
        <label className="polje"><span>{prevedi('Workout note (optional)')}</span>
          <PoljeKojePamti kao="textarea" rows={2} maxLength={300} pocetno={biljeska} onSpremi={(s) => onBiljeska(odrezi(s.trim(), 300))} placeholder={prevedi('How it went, what to change next time')} />
        </label>
        {kratko && <p className="sporedno" style={{ fontSize: '.875rem' }}>{prevedi('Under {0} minutes: no XP. Only ranks and PRs count it.', XP.minMinuta)}</p>}
        <button type="button" className="gumb glavni" disabled={sprema} onClick={onZavrsi}>{prevedi('Finish and see points')}</button>
        <DrziGumb onPotvrdi={onObrisi}>{prevedi('Hold to delete workout')}</DrziGumb>
      </>)}
    </Sheet>
  );
}

/** Before the very first set, once: how it all works, and what a warm-up set is. What is tapped here is already done on the screen behind. */
export function ProzorPrvogTreninga({ prva, nacin, onBroj, onZatvori }: {
  /** The first exercise, when it is worth a warm-up set of its own. */
  prva: VjezbaTreninga | null;
  nacin: NacinOcjene | null;
  onBroj: () => void;
  onZatvori: () => void;
}) {
  const w = prva?.zag[0];
  return (
    <Sheet naslov={prevedi('Your first workout')} onZatvori={onZatvori}>
      {prva && (<>
        <button type="button" className={`uputa-red${w ? ' zag' : ''}`} aria-pressed={!!w} onClick={onBroj}>
          <span className={`znak${w ? ' sada' : ''}`} aria-hidden="true"><b key={w ? 'W' : '1'}>{w ? 'W' : '1'}</b></span>
          <span>{w ? prevedi('Warm-up set: {0}{1}', w.kg ? `${tezina(w.kg, prva.v)} × ` : '', mn(w.ponavljanja, 'rep')) : prevedi('Tap a number to warm up')}</span>
        </button>
        <p className="sporedno mali">{w ? prevedi('It stands over your first set and doesn\'t count for your rank. Tap the W to take it away.')
          : prevedi('Any number adds a light warm-up set over it: about half the weight, 10 easy reps.')}</p>
      </>)}
      <ol className="uputa-popis">
        <li>{prevedi('Tap a box to type the weight and the reps. Pick a weight you can lift with clean form.')}</li>
        <li>{prevediRedak('Press <0>Done</0> after each set{1}{2}. The rest starts by itself.', (x) => <strong>{x}</strong>, nacin && prevedi(' and say '), !nacin ? null : nacin === 'rir' ? <>{prevediRedak('how many <0>reps you had left</0>', (x) => <strong>{x}</strong>)}</> : nacin === 'rpe' ? <>{prevediRedak('its <0>RPE</0>: 10 is all-out, 8 is two reps left', (x) => <strong>{x}</strong>)}</> : <>{prevedi('how it felt')}</>)}</li>
        <li>{prevedi('Machine taken? Do any other exercise on the list and come back later.')}</li>
        <li>{prevedi('From the next workout on, the app fills in the weights and raises them when you\'re ready.')}</li>
      </ol>
      <button type="button" className="gumb glavni" onClick={onZatvori}>{prevedi('Okay')}</button>
    </Sheet>
  );
}
