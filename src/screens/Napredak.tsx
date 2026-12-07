import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dodajMjerenje, dodajTest, obrisiMjerenje, obrisiTest } from '../akcije';
import { Graf } from '../components/Graf';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { kolikoFali, RANG_KATEGORIJE } from '../lib/analiza';
import { br, formatVrijeme, parseBroj } from '../lib/format';
import { parseVrijeme, provjeriTest, TEST_NAZIVI } from '../lib/kondicija';
import { mastNavy, omjerStrukVisina, opisOmjera, prvaVrijednost, zadnjaVrijednost } from '../lib/tijelo';
import { formatDatum } from '../lib/vrijeme';
import type { Mjerenje, Test, TipTesta } from '../types';

const PRIMJER: Record<string, string> = { noge: 'čučanj ili goblet čučanj', kuk: 'mrtvo ili rumunjsko', potisak: 'bench ili bučice', iznad: 'vojnički potisak', vuca: 'zgibove ili veslanje', trup: 'plank' };

function Snaga() {
  const { p, pr } = useStanje();
  const u = pr.ukupno;
  const slaba = pr.najslabija;
  const vSlaba = slaba ? p.vjezbe.get(slaba.vjezbaId) : undefined;
  const fali = slaba && vSlaba ? kolikoFali(slaba, vSlaba, p.profil, pr.kilaza) : null;
  return (
    <>
      <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {u ? <RankIcon rang={u.rang} size={60} /> : <span style={{ color: 'var(--muted)' }}><Ikona ime="liga" velicina={48} /></span>}
        <div className="stup" style={{ flex: 1, gap: 6 }}>
          <span className="sporedno mali">Ukupni rang snage</span>
          <span className="broj" style={{ fontSize: 24, color: u ? BOJA_RANGA[u.rang] : 'var(--text2)' }}>{u?.naziv ?? 'Još nema ranga'}</span>
          {u ? (
            <>
              <div className="traka"><span style={{ width: `${u.napredak * 100}%`, background: ISPUNA_RANGA[u.rang] }} /></div>
              <span className="sporedno mali">{Math.round(u.napredak * 100)} % do sljedećeg stupnja{pr.dots ? ` · DOTS ${Math.round(pr.dots)}` : ''}</span>
            </>
          ) : <span className="sporedno mali">{pr.kilaza ? 'Ukupni rang se pojavi kad imaš rezultat u barem tri skupine.' : 'Upiši kilažu u kartici Tijelo.'}</span>}
        </div>
      </section>

      <section className="kartica" style={{ padding: '6px 20px' }}>
        <ul className="popis">
          {RANG_KATEGORIJE.map((k) => {
            const r = pr.kategorije[k];
            const najslabija = slaba?.kategorija === k;
            const red = { display: 'grid', gridTemplateColumns: '96px 1fr 120px', alignItems: 'center', gap: 12, minHeight: najslabija ? 54 : 46 } as const;
            const naziv = (
              <span className="stup" style={{ gap: 0 }}>
                <span>{KATEGORIJE_NAZIVI[k]}</span>
                {najslabija && <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--reward)' }}>Najslabije</span>}
              </span>
            );
            return (
              <li key={k}>
                {r ? (
                  <Link to={`/vjezba/${r.vjezbaId}`} style={red}>
                    {naziv}
                    <div className="traka"><span style={{ width: `${r.info.napredak * 100}%`, background: ISPUNA_RANGA[r.info.rang] }} /></div>
                    <span className="red" style={{ justifyContent: 'flex-end', gap: 6, fontWeight: 600, color: BOJA_RANGA[r.info.rang] }}><RankIcon rang={r.info.rang} size={20} />{r.info.naziv}</span>
                  </Link>
                ) : (
                  <div style={red}>
                    {naziv}
                    <span className="sporedno mali" style={{ gridColumn: 'span 2' }}>Odradi {PRIMJER[k]}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {fali && (
        <section className="kartica">
          <span className="oznaka plava">Koliko ti fali</span>
          <p style={{ fontSize: 15 }}>{KATEGORIJE_NAZIVI[slaba!.kategorija]} do <strong>{fali.cilj}</strong>. {fali.tekst}</p>
        </section>
      )}
      <p className="sporedno mali">Rang gleda najbolji rezultat u zadnjih 12 tjedana, podijeljen s tvojom kilažom{pr.dob > 40 ? ' i prilagođen dobi' : ''}. Zagrijavajuće serije i serije iznad 10 ponavljanja ne ulaze.</p>
    </>
  );
}

function Kondicija() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const [tip, setTip] = useState<TipTesta>('5km');
  const [vrijednost, setVrijednost] = useState('');
  const k = pr.kondicija;
  const broj = tip === 'sklekovi' ? parseBroj(vrijednost) : parseVrijeme(vrijednost);
  const greska = provjeriTest(tip, broj);
  const zadnji = [...p.testovi].reverse().slice(0, 5);
  const prikaz = (t: Pick<Test, 'tip' | 'vrijednost'>) => (t.tip === 'sklekovi' ? String(t.vrijednost) : formatVrijeme(t.vrijednost));
  return (
    <>
      <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {k.ukupno ? <RankIcon rang={k.ukupno.rang} size={52} /> : <span style={{ color: 'var(--muted)' }}><Ikona ime="trcanje" velicina={44} /></span>}
        <div className="stup" style={{ gap: 4 }}>
          <span className="sporedno mali">Rang kondicije</span>
          <span className="broj" style={{ fontSize: 24, color: k.ukupno ? BOJA_RANGA[k.ukupno.rang] : 'var(--text2)' }}>{k.ukupno?.naziv ?? 'Još nema testa'}</span>
          <span className="sporedno mali">Test se preporučuje svakih 6 do 8 tjedana i donosi 50 XP, najviše jednom tjedno.</span>
        </div>
      </section>
      <section className="kartica" style={{ padding: '6px 20px' }}>
        <ul className="popis">
          {(['milja', '5km', 'sklekovi'] as TipTesta[]).map((t) => {
            const r = k.testovi[t];
            return (
              <li key={t} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', alignItems: 'center', gap: 12, minHeight: 50 }}>
                <span>{TEST_NAZIVI[t]}</span>
                <span className="tablicni">{r ? prikaz({ tip: t, vrijednost: r.vrijednost }) : '–'}</span>
                {r ? <span className="red" style={{ justifyContent: 'flex-end', gap: 6, fontWeight: 600, color: BOJA_RANGA[r.info.rang] }}><RankIcon rang={r.info.rang} size={20} />{r.info.naziv}</span> : <span className="sporedno mali" style={{ textAlign: 'right' }}>nije testirano</span>}
              </li>
            );
          })}
        </ul>
      </section>
      <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>Upiši test</button>
      {zadnji.length > 0 && (
        <section className="kartica" style={{ gap: 0 }}>
          <span className="oznaka">Zadnji testovi</span>
          <ul className="popis">
            {zadnji.map((t) => (
              <li key={t.id} className="red razmak" style={{ minHeight: 48 }}>
                <span>{TEST_NAZIVI[t.tip]}</span>
                <span className="red" style={{ gap: 4 }}>
                  <span className="sporedno">{prikaz(t)} · {formatDatum(new Date(t.datum))}</span>
                  <button type="button" className="ikona-gumb" aria-label={`Obriši test ${TEST_NAZIVI[t.tip]} od ${formatDatum(new Date(t.datum))}`} onClick={() => { if (confirm('Obrisati ovaj test?')) obrisiTest(t); }}><Ikona ime="kanta" velicina={18} /></button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {otvoreno && (
        <Sheet naslov="Upiši test" onZatvori={() => setOtvoreno(false)}>
          <div className="segmenti" role="tablist">
            {(['milja', '5km', 'sklekovi'] as TipTesta[]).map((t) => <button key={t} type="button" role="tab" aria-selected={tip === t} onClick={() => { setTip(t); setVrijednost(''); }}>{t === 'milja' ? 'Milja' : t === '5km' ? '5 km' : 'Sklekovi'}</button>)}
          </div>
          <p className="sporedno">{tip === 'sklekovi' ? 'Puni sklek, prsa do šake od poda, bez pauze. Broji koliko napraviš.' : 'Upiši vrijeme sa sata, Strave ili trake: minute:sekunde (25:40) ili samo minute (25).'}</p>
          <label className="unos"><span>{tip === 'sklekovi' ? 'Ponavljanja' : 'Vrijeme'}</span>
            <input inputMode={tip === 'sklekovi' ? 'numeric' : 'text'} value={vrijednost} onChange={(e) => setVrijednost(e.target.value.replace(tip === 'sklekovi' ? /\D/g : /[^0-9:]/g, '').slice(0, 8))} placeholder={tip === 'sklekovi' ? '30' : tip === 'milja' ? '7:30' : '25:40'} />
          </label>
          {vrijednost && greska && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>{greska}</p>}
          <button type="button" className="gumb glavni" disabled={!!greska} onClick={async () => { await dodajTest({ datum: new Date().toISOString(), tip, vrijednost: broj! }); setOtvoreno(false); setVrijednost(''); }}>Spremi test</button>
        </Sheet>
      )}
    </>
  );
}

/** Measurement fields with the range a real value falls in; anything outside is a typo. */
const POLJA = [
  ['kg', 'Kilaža (kg)', 30, 250],
  ['struk', 'Struk (cm)', 40, 200],
  ['vrat', 'Vrat (cm)', 20, 70],
  ['bokovi', 'Bokovi (cm)', 50, 200]
] as const;
type Polje = (typeof POLJA)[number][0];
const PRAZNA_POLJA: Record<Polje, string> = { kg: '', struk: '', vrat: '', bokovi: '' };

function Tijelo() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const [f, setF] = useState(PRAZNA_POLJA);
  const sakrij = p.profil.sakrijKilazu;
  // One point per day: the average of that day's weigh-ins.
  const poDanu = new Map<string, number[]>();
  for (const m of p.mjerenja) if (m.kg) poDanu.set(new Date(m.datum).toDateString(), [...(poDanu.get(new Date(m.datum).toDateString()) ?? []), m.kg]);
  const tezine = [...poDanu].map(([dan, kg]) => ({ datum: new Date(dan), vrijednost: kg.reduce((a, b) => a + b, 0) / kg.length }));
  // Compared with the last weigh-in from at least four weeks ago, with its date, since that can be months back.
  const prijeMjesec = p.mjerenja.filter((m) => m.kg && new Date(m.datum).getTime() < Date.now() - 28 * 864e5).at(-1);
  const struk = zadnjaVrijednost(p.mjerenja, 'struk');
  const prviStruk = prvaVrijednost(p.mjerenja, 'struk');
  const vrat = zadnjaVrijednost(p.mjerenja, 'vrat');
  const bokovi = zadnjaVrijednost(p.mjerenja, 'bokovi');
  const omjer = struk ? omjerStrukVisina(struk, p.profil.visina) : null;
  const mast = struk && vrat ? mastNavy(p.profil.spol, p.profil.visina, struk, vrat, bokovi ?? undefined) : null;
  const promjena = pr.kilaza && prijeMjesec ? pr.kilaza - prijeMjesec.kg! : null;
  const polja = POLJA.filter(([k]) => k !== 'bokovi' || p.profil.spol === 'z');
  const krivo = polja.find(([k, , min, max]) => f[k] && !((parseBroj(f[k]) ?? 0) >= min && (parseBroj(f[k]) ?? 0) <= max));
  const zadnja = [...p.mjerenja].reverse().slice(0, 5);
  const opisMjerenja = (m: Mjerenje) => [m.kg && (sakrij ? '••• kg' : `${br(m.kg)} kg`), m.struk && `struk ${br(m.struk)}`, m.vrat && `vrat ${br(m.vrat)}`, m.bokovi && `bokovi ${br(m.bokovi)}`].filter(Boolean).join(' · ');

  return (
    <>
      <section className="kartica">
        <span className="sporedno mali">Kilaža · prosjek 7 dana</span>
        <div className="red" style={{ alignItems: 'baseline', gap: 10 }}>
          <span className="broj" style={{ fontSize: 28 }}>{pr.kilaza ? (sakrij ? '•••' : `${br(pr.kilaza)} kg`) : '–'}</span>
          {promjena !== null && Math.abs(promjena) >= 0.05 && !sakrij && <span className="sporedno">{promjena < 0 ? '−' : '+'}{br(Math.abs(promjena))} kg od {formatDatum(new Date(prijeMjesec!.datum))}</span>}
        </div>
        {tezine.length > 1 && !sakrij && <Graf tocke={tezine} jedinica="kg" oznaka="Kilaža kroz vrijeme" />}
      </section>
      <div className="mreza2">
        <section className="kartica uska">
          <span className="sporedno mali">Struk</span>
          <span className="broj" style={{ fontSize: 22 }}>{struk ? `${br(struk)} cm` : '–'}</span>
          <span className="sporedno mali">{struk && prviStruk && prviStruk !== struk ? `${prviStruk > struk ? '−' : '+'}${br(Math.abs(prviStruk - struk))} cm od prvog mjerenja` : 'Mjeri jednom tjedno'}</span>
        </section>
        <section className="kartica uska">
          <span className="sporedno mali">Struk / visina</span>
          <span className="broj" style={{ fontSize: 22, color: omjer !== null && omjer < 0.5 ? 'var(--primary)' : undefined }}>{omjer ? br(omjer, 2) : '–'}</span>
          <span className="sporedno mali">{omjer ? opisOmjera(omjer) : 'Cilj: ispod 0,50'}</span>
        </section>
      </div>
      <section className="kartica">
        <span className="sporedno mali">Procjena masti iz struka, vrata i visine{p.profil.spol === 'z' ? ' (i bokova)' : ''}</span>
        <span className="broj" style={{ fontSize: 22 }}>{mast ? `${br(mast, 0)} %` : '–'}</span>
        {!mast && <span className="sporedno mali">Upiši struk i vrat{p.profil.spol === 'z' ? ' i bokove' : ''} za procjenu. Gruba je, ali dobra za trend.</span>}
      </section>
      <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>Upiši mjerenje</button>
      <p className="sporedno mali">Struk mjeri na pola puta između donjeg rebra i vrha kuka. Važi se ujutro, 2 do 3 puta tjedno.</p>
      {zadnja.length > 0 && (
        <section className="kartica" style={{ gap: 0 }}>
          <span className="oznaka">Zadnja mjerenja</span>
          <ul className="popis">
            {zadnja.map((m) => (
              <li key={m.id} className="red razmak" style={{ minHeight: 48 }}>
                <span className="stup" style={{ gap: 0 }}><span>{opisMjerenja(m)}</span><span className="sporedno mali">{formatDatum(new Date(m.datum))}</span></span>
                <button type="button" className="ikona-gumb" aria-label={`Obriši mjerenje od ${formatDatum(new Date(m.datum))}`} onClick={() => { if (confirm('Obrisati ovo mjerenje?')) obrisiMjerenje(m); }}><Ikona ime="kanta" velicina={18} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {otvoreno && (
        <Sheet naslov="Novo mjerenje" onZatvori={() => setOtvoreno(false)}>
          <p className="sporedno">Upiši što imaš, ostalo ostavi prazno.</p>
          <div className="mreza2">
            {polja.map(([k, naziv]) => (
              <label key={k} className="unos"><span>{naziv}</span><input inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5) })} /></label>
            ))}
          </div>
          {krivo && <p role="alert" style={{ color: 'var(--danger)', fontSize: 14 }}>Provjeri: {krivo[1].toLowerCase()} mora biti između {krivo[2]} i {krivo[3]}.</p>}
          <button type="button" className="gumb glavni" disabled={!!krivo || polja.every(([k]) => !f[k])} onClick={async () => {
            await dodajMjerenje({ datum: new Date().toISOString(), kg: parseBroj(f.kg), struk: parseBroj(f.struk), vrat: parseBroj(f.vrat), bokovi: parseBroj(f.bokovi) });
            setF(PRAZNA_POLJA);
            setOtvoreno(false);
          }}>Spremi</button>
        </Sheet>
      )}
    </>
  );
}

export function Napredak() {
  const [kartica, setKartica] = useState<'snaga' | 'kondicija' | 'tijelo'>('snaga');
  return (
    <main className="ekran">
      <h1>Napredak</h1>
      <div className="segmenti" role="tablist" aria-label="Vrsta napretka">
        <button type="button" role="tab" aria-selected={kartica === 'snaga'} onClick={() => setKartica('snaga')}>Snaga</button>
        <button type="button" role="tab" aria-selected={kartica === 'kondicija'} onClick={() => setKartica('kondicija')}>Kondicija</button>
        <button type="button" role="tab" aria-selected={kartica === 'tijelo'} onClick={() => setKartica('tijelo')}>Tijelo</button>
      </div>
      {kartica === 'snaga' && <Snaga />}
      {kartica === 'kondicija' && <Kondicija />}
      {kartica === 'tijelo' && <Tijelo />}
    </main>
  );
}
