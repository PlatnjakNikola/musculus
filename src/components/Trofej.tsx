import { useState } from 'react';
import { useStanje } from '../kontekst';
import { br, mn } from '../lib/format';
import { tezina } from '../lib/jedinice';
import { godinaTrofeja, OPIS_ZVJEZDICA, trofej, TROFEJ_NAZIVI, TROFEJ_VJEZBE } from '../lib/trofej';
import { Ikona } from './Ikona';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';

function Zvijezde({ n }: { n: number }) {
  return (
    <span className="red" style={{ gap: 4, color: 'var(--gold-fill)' }} role="img" aria-label={prevedi('{0} of 3 stars', n)}>
      {[0, 1, 2].map((i) => (
        <svg key={i} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8z" fill={i < n ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={i < n ? 0 : 1.5} style={{ color: i < n ? undefined : 'var(--muted)' }} />
        </svg>
      ))}
    </span>
  );
}

function useTrofej() {
  const { p, pr } = useStanje();
  return { godina: Math.floor(pr.staz / 12) + 1, tr: trofej(godinaTrofeja(pr.staz), pr.kontekstZnacki.najbolje, pr.kilaza, p.profil.spol) };
}

/** On Profile: this year's stars so far, and on a tap what they are made of. */
export function TrofejRed() {
  const { godina, tr } = useTrofej();
  const [otvoren, setOtvoren] = useState(false);
  return (
    <>
      <button type="button" className="popis-red trofej-red" onClick={() => setOtvoren(true)}>
        <strong style={{ flex: 1 }}>{prevedi('Year {0} trophy', godina)}</strong>
        <Zvijezde n={tr.zvjezdice} />
        <Ikona ime="strelica" velicina={18} />
      </button>
      {otvoren && <Sheet naslov={prevedi('Year {0} trophy', godina)} onZatvori={() => setOtvoren(false)}><GodisnjiTrofej /></Sheet>}
    </>
  );
}

/** This year of training against what's solid and brutal for it. When the year is over it becomes a badge for good. */
function GodisnjiTrofej() {
  const { p, pr } = useStanje();
  const { godina, tr } = useTrofej();
  const sakrij = p.profil.sakrijKilazu;
  return (
    <>
      <Zvijezde n={tr.zvjezdice} />
      {tr.zvjezdice > 0 && <span style={{ fontWeight: 600 }}>{OPIS_ZVJEZDICA[tr.zvjezdice]}</span>}
      <table className="trofej">
        <thead><tr><th scope="col"><span className="sr">{prevedi('Lift')}</span></th><th scope="col">{prevedi('Now')}</th><th scope="col">{prevedi('Solid')}</th><th scope="col">{prevedi('Brutal')}</th></tr></thead>
        <tbody>
          {TROFEJ_VJEZBE.map((l) => {
            const v = pr.kontekstZnacki.najbolje[l];
            const [s, b] = tr.ciljevi[l];
            const zgib = l === 'pullups';
            // Targets are multiples of bodyweight: in kilos when it is known and not hidden, otherwise as the multiple.
            const jed = (n: number) => {
              if (zgib) return `${Math.round(n)}`;
              if (!pr.kilaza) return `${br(n, 2)}×`;
              return sakrij ? `${br(n / pr.kilaza, 2)}×` : tezina(n, null, 0);
            };
            const sol = tr.solidno.includes(l);
            const bru = tr.brutalno.includes(l);
            return (
              <tr key={l}>
                <td>{TROFEJ_NAZIVI[l]}</td>
                <td style={{ fontWeight: 600 }}>{v !== undefined ? (zgib ? Math.round(v) : tezina(v, null, 0)) : '–'}</td>
                <td style={{ color: sol ? 'var(--text)' : 'var(--text2)', fontWeight: sol ? 700 : 400 }}>{sol && '✓ '}{jed(s)}</td>
                <td style={{ color: bru ? 'var(--reward)' : 'var(--text2)', fontWeight: bru ? 600 : 400 }}>{bru && '✓ '}{jed(b)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <span className="sporedno mali">{prevedi('A badge in {0}, with the stars you have then.', mn(Math.max(1, Math.ceil(12 * godina - pr.staz)), 'month'))}</span>
    </>
  );
}
