import { useState, type CSSProperties, type ReactNode } from 'react';
import { bezDuplih, danaDoKraja, presuda, prijeKoliko } from '../lib/dvoboj';
import { postaviDijeljenje, udariSaku, type Dvoboj, type Prijatelji, type ProsliDvoboj, type Suparnik, type Vijest } from '../lib/liga';
import { podrska, useObavijesti } from '../lib/obavijesti';
import { RANG_NAZIVI, RANGOVI, STUPNJEVI } from '../lib/rang';
import { mn } from '../lib/format';
import { Prekidac } from './Cipovi';
import { Ikona } from './Ikona';
import { LIGE } from './LigaDijelovi';
import { Avatar, GrbLige } from './LigaPrikaz';
import { prijateljiObavijesti } from './ObavijestiPostavke';
import { RankIcon } from './RankIcon';
import { vibriraj } from '../lib/vibracija';
import { malim, prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

const OPSEG = 2 * Math.PI * 46;

/** One side of a duel: the face inside a ring that fills with the share of their plan. */
function Strana({ c, velicina }: { c: Suparnik; velicina: number }) {
  return (
    <div className={`dvoboj-strana${c.ja ? ' ja' : ''}`}>
      <span className="dvoboj-prsten" style={{ width: velicina, height: velicina }}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" />
          {c.postotak > 0 && <circle className="puni" cx="50" cy="50" r="46" style={{ strokeDasharray: OPSEG, '--od': OPSEG, '--do': OPSEG * (1 - c.postotak / 100) } as CSSProperties} />}
        </svg>
        <Avatar ime={c.ime} velicina={Math.round(velicina * 0.74)} ja={c.ja} />
      </span>
      <strong className="dvoboj-ime">{c.ja ? prevedi('You') : c.ime}</strong>
      <span className="dvoboj-postotak">{c.odmor ? prevedi('Rest') : `${c.postotak}%`}</span>
      <span className="sporedno mali">{c.odmor ? prevedi('rest week') : c.plan ? prevedi('{0} of {1}', c.gotovo, mn(c.plan, 'workout')) : prevedi('nothing yet')}</span>
      {c.pobjeda > 0 && <span className="dvoboj-pobjede">{mn(c.pobjeda, 'win')}</span>}
    </div>
  );
}

function DvobojKartica({ d, sada }: { d: Dvoboj; sada: Date }) {
  const dana = danaDoKraja(sada);
  // You on the left.
  const ljudi = [...d.ljudi].sort((a, b) => Number(b.ja) - Number(a.ja));
  return (
    <section className="kartica ploca dvoboj" aria-label={prevedi('This week\'s duel')}>
      <div className="red razmak">
        <span className="oznaka">{prevedi('This week\'s duel')}</span>
        <span className="sporedno mali">{dana === 1 ? prevedi('Ends tonight') : prevedi('{0} left', mn(dana, 'day'))}</span>
      </div>
      <div className={`dvoboj-ljudi${ljudi.length > 2 ? ' tri' : ''}`}>
        {ljudi.map((c, i) => (
          <div key={i} style={{ display: 'contents' }}>
            {i === 1 && ljudi.length === 2 && <span className="dvoboj-vs" aria-hidden="true">{prevedi('VS')}</span>}
            <Strana c={c} velicina={ljudi.length > 2 ? 72 : 92} />
          </div>
        ))}
      </div>
      <p className="dvoboj-presuda">{presuda(d.ljudi)}</p>
    </section>
  );
}

function Prosli({ d }: { d: ProsliDvoboj }) {
  const ja = d.ljudi.find((c) => c.ja);
  const drugi = d.ljudi.filter((c) => !c.ja);
  // The opponent left: only a win of yours is still worth saying.
  if (!ja || (!drugi.length && !d.pobjeda)) return null;
  const naj = Math.max(...drugi.map((c) => c.postotak));
  const ishod = d.pobjeda ? (drugi.some((c) => c.pobjeda) ? prevedi('You both won') : prevedi('You won')) : ja.postotak === naj ? prevedi('A draw') : prevedi('You lost');
  return (
    <section className={`kartica uska dvoboj-prosli${d.pobjeda ? ' pobjeda' : ''}`}>
      <span className="opcija-ikona"><Ikona ime={d.pobjeda ? 'liga' : 'povijest'} velicina={18} /></span>
      <span className="stup" style={{ gap: 0, minWidth: 0 }}>
        <strong>{prevedi('Last week: {0}', malim(ishod[0]) + ishod.slice(1))}</strong>
        <span className="sporedno mali">{prevedi('You {0}%{1}', ja.postotak, drugi.length ? `, ${drugi.map((c) => `${c.ime} ${c.postotak}%`).join(', ')}` : prevedi('. Your opponent has left.'))}</span>
      </span>
    </section>
  );
}

const jeRang = (sto: string) => RANGOVI.find((r) => sto.startsWith(RANG_NAZIVI[r]));

function sadrzajVijesti(v: Vijest): { tekst: ReactNode; slika: ReactNode; sto: string } {
  const tko = v.ja ? prevedi('You') : v.ime;
  if (v.vrsta === 'liga') {
    const l = Math.max(0, Math.min(7, Number(v.sto)));
    return { tekst: <>{prevediRedak('{0} moved up to {1}', <strong>{tko}</strong>, <strong>{LIGE[l][0]}</strong>)}</>, slika: <GrbLige liga={l} velicina={38} />, sto: prevedi('moving up to {0}', LIGE[l][0]) };
  }
  if (v.vrsta === 'rang') {
    const r = jeRang(v.sto);
    return { tekst: <>{prevediRedak('{0} reached {1}', <strong>{tko}</strong>, <strong>{v.sto}</strong>)}</>, slika: r ? <RankIcon rang={r} size={36} stupanj={Math.max(0, (STUPNJEVI as readonly string[]).indexOf(v.sto.split(' ')[1]))} /> : null, sto: prevedi('reaching {0}', v.sto) };
  }
  return { tekst: <>{prevediRedak('{0} finished the week, {1} of {2}', <strong>{tko}</strong>, v.sto, v.sto)}</>, slika: <span className="vijest-tjedan"><Ikona ime="kvacica" velicina={18} debljina={2.6} /></span>, sto: prevedi('finishing the week') };
}

function RedVijesti({ v, sada, onSaka }: { v: Vijest; sada: Date; onSaka: (v: Vijest) => void }) {
  const { tekst, slika, sto } = sadrzajVijesti(v);
  return (
    <li className="vijest">
      <span className="vijest-slika">{slika}</span>
      <span className="stup" style={{ gap: 0, minWidth: 0 }}>
        <span className="vijest-tekst">{tekst}</span>
        <span className="sporedno mali">{prijeKoliko(v.nastalo, sada)}</span>
      </span>
      {v.ja
        ? v.saka > 0 && <span className="saka tudja" aria-label={prevedi('{0} from friends', mn(v.saka, 'fist bump'))}><span aria-hidden="true">👊</span> {v.saka}</span>
        : (
          <button type="button" className="saka" aria-pressed={v.moja} disabled={v.moja} aria-label={v.moja ? prevedi('You sent {0} a fist bump', v.ime) : prevedi('Fist bump {0} for {1}', v.ime, sto)} onClick={() => onSaka(v)}>
            <span aria-hidden="true">👊</span>{v.saka > 0 && <> {v.saka}</>}
          </button>
        )}
    </li>
  );
}

const PRVIH = 5;

/** Friends beyond the tables: this week's duel, how the last one went, and what everyone reached lately. */
export function PrijateljiKartice({ p }: { p: Prijatelji }) {
  const sada = new Date();
  const [vijesti, setVijesti] = useState(p.vijesti);
  const [sve, setSve] = useState(false);
  // Fresh from the server: its word counts.
  const [izvor, setIzvor] = useState(p.vijesti);
  if (izvor !== p.vijesti) { setIzvor(p.vijesti); setVijesti(p.vijesti); }

  const saka = (v: Vijest) => {
    const zamijeni = (x: Partial<Vijest>) => setVijesti((l) => l.map((y) => (y.id === v.id ? { ...y, ...x } : y)));
    zamijeni({ moja: true, saka: v.saka + 1 });
    vibriraj(30);
    udariSaku(v.id).then((n) => { if (n !== null) zamijeni({ saka: n }); }, () => zamijeni({ moja: v.moja, saka: v.saka }));
  };

  if (!p.dijeli) return null;
  const dvoboji = bezDuplih(p.dvoboji);
  return (
    <>
      {bezDuplih(p.prosli).map((d, i) => <Prosli key={i} d={d} />)}
      {dvoboji.map((d, i) => <DvobojKartica key={i} d={d} sada={sada} />)}
      {dvoboji.length === 0 && p.ceka && (
        <section className="kartica uska" style={{ gap: 4 }}>
          <strong>{prevedi('Your first duel starts on Monday')}</strong>
          <span className="sporedno mali">{prevedi('Whoever does more of their own plan wins: 3 of 3 beats 4 of 5.')}</span>
        </section>
      )}
      {vijesti.length > 0 && (
        <section className="kartica" style={{ gap: 4 }}>
          <h2>{prevedi('Lately')}</h2>
          <ul className="vijesti">
            {(sve ? vijesti : vijesti.slice(0, PRVIH)).map((v) => <RedVijesti key={v.id} v={v} sada={sada} onSaka={saka} />)}
          </ul>
          {!sve && vijesti.length > PRVIH && <button type="button" className="tekst-gumb" onClick={() => setSve(true)}>{prevedi('Show {0} more', vijesti.length - PRVIH)}</button>}
        </section>
      )}
    </>
  );
}

/** Under the leagues: whether friends see your week and your news, and whether this phone tells you about theirs. */
export function PrijateljiPostavke({ p, onPromjena }: { p: Prijatelji; onPromjena: () => void }) {
  const o = useObavijesti();
  const [radi, setRadi] = useState(false);
  const [poruka, setPoruka] = useState<string | null>(null);
  const uz = async (f: () => Promise<string | null>) => {
    setRadi(true);
    setPoruka(await f().catch((e: Error) => e.message));
    setRadi(false);
  };
  return (
    <section className="kartica" style={{ gap: 8 }}>
      <Prekidac naziv={prevedi('Duels and news')} opis={prevedi('Friends see how much of your week you\'ve done and when you move up. Never your weights.')} vrijednost={p.dijeli} onemogucen={radi}
        onChange={(da) => void uz(async () => { await postaviDijeljenje(da); onPromjena(); return null; })} />
      {p.dijeli && podrska() === 'moze' && (
        <Prekidac naziv={prevedi('Tell me on this phone')} opis={prevedi('Duels, moves up and 👊')} vrijednost={o.prijatelji} onemogucen={radi} onChange={(da) => void uz(() => prijateljiObavijesti(da))} />
      )}
      {poruka && <p role="status" style={{ fontSize: '.875rem' }}>{poruka}</p>}
    </section>
  );
}
