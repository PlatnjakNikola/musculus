import { mn } from '../lib/format';
import { rijesiSukob, useOblak, type RezultatPrijave, type Sazetak } from '../lib/oblak';

function Strana({ naslov, s }: { naslov: string; s: Partial<Sazetak> }) {
  return (
    <div className="stup" style={{ gap: 4, flex: 1, minWidth: 0, padding: 12, borderRadius: 12, border: '1px solid var(--border)', background: 'var(--bg)' }}>
      <strong style={{ fontSize: '.875rem' }}>{naslov}</strong>
      <span className="mali">{mn(s.treninga ?? 0, 'workout')}</span>
      <span className="sporedno mali">{s.zadnjiTrening ? `Last on ${new Date(s.zadnjiTrening).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'No workouts yet'}</span>
    </div>
  );
}

/** Asked once, after signing in on a phone that already has workouts of its own: whose are they? */
export function SpajanjeIzbor({ onGotovo }: { onGotovo?: (r: RezultatPrijave) => void }) {
  const { radi, sukob, greska } = useOblak();
  if (!sukob) return null;
  const odaberi = (sto: 'zajedno' | 'racun') => void rijesiSukob(sto).then(onGotovo, () => undefined);
  if (!sukob.oblak) {
    return (
      <div className="stup" style={{ gap: 12 }} role="group" aria-label="Workouts on this phone">
        <span className="sporedno" style={{ fontSize: '1rem' }}>The workouts on this phone are from another account, and yours is still empty. Are they yours?</span>
        <Strana naslov="This phone" s={sukob.ovdje} />
        {greska && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{greska}</span>}
        <button type="button" className="gumb glavni" disabled={!!radi} onClick={() => odaberi('zajedno')}>{radi ? 'One moment…' : 'They\'re mine, add them'}</button>
        <button type="button" className="gumb" disabled={!!radi} onClick={() => odaberi('racun')}>Start empty</button>
        <span className="sporedno mali">Someone else's? Start empty: they leave the app and never reach your account. A copy stays on this phone for 30 days, in Settings, Account, under "Something missing?".</span>
      </div>
    );
  }
  return (
    <div className="stup" style={{ gap: 12 }} role="group" aria-label="Workouts on this phone">
      <span className="sporedno" style={{ fontSize: '1rem' }}>This phone and your account both have workouts. If they're all yours, put them together: nothing is lost or counted twice.</span>
      <div className="red" style={{ gap: 8, alignItems: 'stretch' }}>
        <Strana naslov="This phone" s={sukob.ovdje} />
        <Strana naslov="Your account" s={sukob.oblak.sazetak} />
      </div>
      {greska && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{greska}</span>}
      <button type="button" className="gumb glavni" disabled={!!radi} onClick={() => odaberi('zajedno')}>{radi ? 'One moment…' : 'Put them together'}</button>
      <button type="button" className="gumb" disabled={!!radi} onClick={() => odaberi('racun')}>Use only my account's</button>
      <span className="sporedno mali">Someone else's phone? Use only your account's: the workouts here are replaced and never reach your account.</span>
    </div>
  );
}
