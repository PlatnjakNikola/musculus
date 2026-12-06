import { useState } from 'react';
import { Link } from 'react-router-dom';
import { dodajMjerenje, dodajTest } from '../akcije';
import { Graf } from '../components/Graf';
import { Ikona } from '../components/Ikona';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon } from '../components/RankIcon';
import { Sheet } from '../components/Sheet';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { dotsBodovi, kolikoFali, najboljiStandardi, RANG_KATEGORIJE } from '../lib/analiza';
import { br, parseBroj } from '../lib/format';
import { formatVrijeme, parseVrijeme, TEST_NAZIVI } from '../lib/kondicija';
import { mastNavy, omjerStrukVisina, opisOmjera, prvaVrijednost, zadnjaVrijednost } from '../lib/tijelo';
import { formatDatum } from '../lib/vrijeme';
import type { TipTesta } from '../types';

const PRIMJER: Record<string, string> = { noge: 'čučanj ili goblet čučanj', kuk: 'mrtvo ili rumunjsko', potisak: 'bench ili bučice', iznad: 'vojnički potisak', vuca: 'zgibove ili veslanje', trup: 'plank' };

function Snaga() {
  const { p, pr } = useStanje();
  const u = pr.ukupno;
  const slaba = pr.najslabija;
  const vSlaba = slaba ? p.vjezbe.get(slaba.vjezbaId) : undefined;
  const fali = slaba && vSlaba ? kolikoFali(slaba, vSlaba, p.profil, pr.kilaza) : null;
  const dots = dotsBodovi(najboljiStandardi(p.serije, p.vjezbe, new Date(Date.now() - 84 * 864e5)), pr.kilaza, p.profil.spol);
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
              <span className="sporedno mali">{Math.round(u.napredak * 100)} % do sljedećeg stupnja{dots ? ` · DOTS ${Math.round(dots)}` : ''}</span>
            </>
          ) : <span className="sporedno mali">{pr.kilaza ? 'Odradi prvi trening i rang se pojavi.' : 'Upiši kilažu u kartici Tijelo.'}</span>}
        </div>
      </section>

      <section className="kartica" style={{ padding: '6px 20px' }}>
        <ul className="popis">
          {RANG_KATEGORIJE.map((k) => {
            const r = pr.kategorije[k];
            const najslabija = slaba?.kategorija === k;
            return (
              <li key={k}>
                <Link to={r ? `/vjezba/${r.vjezbaId}` : '/napredak'} style={{ display: 'grid', gridTemplateColumns: '96px 1fr 120px', alignItems: 'center', gap: 12, minHeight: najslabija ? 54 : 46 }}>
                  <span className="stup" style={{ gap: 0 }}>
                    <span>{KATEGORIJE_NAZIVI[k]}</span>
                    {najslabija && <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--reward)' }}>Najslabije</span>}
                  </span>
                  {r ? (
                    <>
                      <div className="traka"><span style={{ width: `${r.info.napredak * 100}%`, background: ISPUNA_RANGA[r.info.rang] }} /></div>
                      <span className="red" style={{ justifyContent: 'flex-end', gap: 6, fontWeight: 600, color: BOJA_RANGA[r.info.rang] }}><RankIcon rang={r.info.rang} size={20} />{r.info.naziv}</span>
                    </>
                  ) : (
                    <span className="sporedno mali" style={{ gridColumn: 'span 2' }}>Odradi {PRIMJER[k]}</span>
                  )}
                </Link>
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
  const broj = tip === 'sklekovi' ? parseBroj(vrijednost) : parseVrijeme(vrijednost) ?? undefined;
  const zadnji = [...p.testovi].reverse().slice(0, 5);
  return (
    <>
      <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {k.ukupno ? <RankIcon rang={k.ukupno.rang} size={52} /> : <span style={{ color: 'var(--muted)' }}><Ikona ime="trcanje" velicina={44} /></span>}
        <div className="stup" style={{ gap: 4 }}>
          <span className="sporedno mali">Rang kondicije</span>
          <span className="broj" style={{ fontSize: 24, color: k.ukupno ? BOJA_RANGA[k.ukupno.rang] : 'var(--text2)' }}>{k.ukupno?.naziv ?? 'Još nema testa'}</span>
          <span className="sporedno mali">Test se preporučuje svakih 6 do 8 tjedana i donosi 50 XP.</span>
        </div>
      </section>
      <section className="kartica" style={{ padding: '6px 20px' }}>
        <ul className="popis">
          {(['milja', '5km', 'sklekovi'] as TipTesta[]).map((t) => {
            const r = k.testovi[t];
            return (
              <li key={t} style={{ display: 'grid', gridTemplateColumns: '1fr 70px 120px', alignItems: 'center', gap: 12, minHeight: 50 }}>
                <span>{TEST_NAZIVI[t]}</span>
                <span className="tablicni">{r ? (t === 'sklekovi' ? r.vrijednost : formatVrijeme(r.vrijednost)) : '–'}</span>
                {r ? <span className="red" style={{ justifyContent: 'flex-end', gap: 6, fontWeight: 600, color: BOJA_RANGA[r.info.rang] }}><RankIcon rang={r.info.rang} size={20} />{r.info.naziv}</span> : <span className="sporedno mali" style={{ textAlign: 'right' }}>nije testirano</span>}
              </li>
            );
          })}
        </ul>
      </section>
      <button type="button" className="gumb glavni" onClick={() => setOtvoreno(true)}>Upiši test</button>
      {zadnji.length > 0 && (
        <section className="kartica">
          <span className="oznaka">Zadnji testovi</span>
          {zadnji.map((t) => <div key={t.id} className="red razmak"><span>{TEST_NAZIVI[t.tip]}</span><span className="sporedno">{t.tip === 'sklekovi' ? t.vrijednost : formatVrijeme(t.vrijednost)} · {formatDatum(new Date(t.datum))}</span></div>)}
        </section>
      )}
      {otvoreno && (
        <Sheet naslov="Upiši test" onZatvori={() => setOtvoreno(false)}>
          <div className="segmenti" role="tablist">
            {(['milja', '5km', 'sklekovi'] as TipTesta[]).map((t) => <button key={t} type="button" role="tab" aria-selected={tip === t} onClick={() => { setTip(t); setVrijednost(''); }}>{t === 'milja' ? 'Milja' : t === '5km' ? '5 km' : 'Sklekovi'}</button>)}
          </div>
          <p className="sporedno">{tip === 'sklekovi' ? 'Puni sklek, prsa do šake od poda, bez pauze. Broji koliko napraviš.' : 'Upiši vrijeme sa sata, Strave ili trake, u obliku minute:sekunde.'}</p>
          <label className="unos"><span>{tip === 'sklekovi' ? 'Ponavljanja' : 'Vrijeme (mm:ss)'}</span>
            <input inputMode={tip === 'sklekovi' ? 'numeric' : 'text'} value={vrijednost} onChange={(e) => setVrijednost(e.target.value.replace(tip === 'sklekovi' ? /\D/g : /[^0-9:]/g, '').slice(0, 8))} placeholder={tip === 'sklekovi' ? '30' : tip === 'milja' ? '7:30' : '25:40'} />
          </label>
          <button type="button" className="gumb glavni" disabled={!broj || broj <= 0} onClick={async () => { await dodajTest({ datum: new Date().toISOString(), tip, vrijednost: broj! }); setOtvoreno(false); setVrijednost(''); }}>Spremi test</button>
        </Sheet>
      )}
    </>
  );
}

function Tijelo() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const [f, setF] = useState({ kg: '', struk: '', vrat: '', bokovi: '' });
  const sakrij = p.profil.sakrijKilazu;
  const tezine = p.mjerenja.filter((m) => m.kg).map((m) => ({ datum: new Date(m.datum), vrijednost: m.kg! }));
  const prijeMjesec = p.mjerenja.filter((m) => m.kg && new Date(m.datum).getTime() < Date.now() - 28 * 864e5).at(-1)?.kg;
  const struk = zadnjaValue('struk');
  const prviStruk = prvaVrijednost(p.mjerenja, 'struk');
  const vrat = zadnjaValue('vrat');
  const bokovi = zadnjaValue('bokovi');
  const omjer = struk ? omjerStrukVisina(struk, p.profil.visina) : null;
  const mast = struk && vrat ? mastNavy(p.profil.spol, p.profil.visina, struk, vrat, bokovi ?? undefined) : null;
  function zadnjaValue(polje: 'struk' | 'vrat' | 'bokovi') { return zadnjaVrijednost(p.mjerenja, polje); }
  const promjena = pr.kilaza && prijeMjesec ? pr.kilaza - prijeMjesec : null;

  return (
    <>
      <section className="kartica">
        <span className="sporedno mali">Kilaža · prosjek 7 dana</span>
        <div className="red" style={{ alignItems: 'baseline', gap: 10 }}>
          <span className="broj" style={{ fontSize: 28 }}>{pr.kilaza ? (sakrij ? '•••' : `${br(pr.kilaza)} kg`) : '–'}</span>
          {promjena !== null && <span className="sporedno">{promjena <= 0 ? '−' : '+'}{br(Math.abs(promjena))} kg u mjesec dana</span>}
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
      {otvoreno && (
        <Sheet naslov="Novo mjerenje" onZatvori={() => setOtvoreno(false)}>
          <p className="sporedno">Upiši što imaš, ostalo ostavi prazno.</p>
          <div className="mreza2">
            <label className="unos"><span>Kilaža (kg)</span><input inputMode="decimal" value={f.kg} onChange={(e) => setF({ ...f, kg: e.target.value.replace(/[^0-9.,]/g, '') })} /></label>
            <label className="unos"><span>Struk (cm)</span><input inputMode="decimal" value={f.struk} onChange={(e) => setF({ ...f, struk: e.target.value.replace(/[^0-9.,]/g, '') })} /></label>
            <label className="unos"><span>Vrat (cm)</span><input inputMode="decimal" value={f.vrat} onChange={(e) => setF({ ...f, vrat: e.target.value.replace(/[^0-9.,]/g, '') })} /></label>
            {p.profil.spol === 'z' && <label className="unos"><span>Bokovi (cm)</span><input inputMode="decimal" value={f.bokovi} onChange={(e) => setF({ ...f, bokovi: e.target.value.replace(/[^0-9.,]/g, '') })} /></label>}
          </div>
          <button type="button" className="gumb glavni" disabled={!f.kg && !f.struk && !f.vrat && !f.bokovi} onClick={async () => {
            await dodajMjerenje({ datum: new Date().toISOString(), kg: parseBroj(f.kg), struk: parseBroj(f.struk), vrat: parseBroj(f.vrat), bokovi: parseBroj(f.bokovi) });
            setF({ kg: '', struk: '', vrat: '', bokovi: '' });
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
