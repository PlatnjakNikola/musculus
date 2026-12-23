import { Link } from 'react-router-dom';
import { posteniBodovi } from '../lib/rad';
import { RAD, XP } from '../lib/xp';
import { PunEkran } from './PunEkran';

/** Warm-up and joint mobility before the first set: one flow without breaks, on the whole screen. */
export function PripremaEkran({ zagrijavanje, razgibavanje, onGotovo, onPreskoci }: {
  zagrijavanje: string;
  razgibavanje: string[];
  onGotovo: () => void;
  onPreskoci: () => void;
}) {
  return (
    <PunEkran oznaka="Before your first set · about 9 min" naslov="Warm up" uvod="One flow, no breaks. Go straight from one step to the next, then start your first set."
      gumb="Done, start the workout" napomena={posteniBodovi() ? `Warming up adds ${RAD.zagrijavanje * 100}% to this workout's XP.` : `Warming up earns +${XP.zagrijavanje} XP.`} preskoci="Skip warm-up" onGotovo={onGotovo} onPreskoci={onPreskoci}>
      <section className="priprema-korak">
        <span className="priprema-broj">1</span>
        <div className="stup" style={{ gap: 4 }}>
          <h3>Get warm</h3>
          <p className="priprema-tekst">{zagrijavanje}</p>
          <span className="sporedno mali">Easy pace: warm and breathing a bit faster, not tired.</span>
        </div>
      </section>

      <section className="priprema-korak">
        <span className="priprema-broj">2</span>
        <div className="stup" style={{ gap: 4 }}>
          <h3>Joint mobility</h3>
          <span className="sporedno mali">Top to bottom, slow and controlled, never into pain.</span>
          <ol className="priprema-popis" aria-label="Joint mobility moves">
            {razgibavanje.map((k) => {
              const [dio, ...ostalo] = k.split(':');
              const opis = ostalo.join(':').trim();
              return (
                <li key={k}>
                  {ostalo.length ? <><strong>{dio}</strong><span className="sporedno">{opis.charAt(0).toUpperCase() + opis.slice(1)}</span></> : <strong>{k}</strong>}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <Link to="/postavke/zagrijavanje" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }}>Change your warm-up in Settings</Link>
    </PunEkran>
  );
}
