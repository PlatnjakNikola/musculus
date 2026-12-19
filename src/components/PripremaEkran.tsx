import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

/**
 * Warm-up and joint mobility before the first set, on the whole screen so nothing of the workout shows yet. It is one
 * flow done without breaks, so it reads as a single page from top to bottom, not as exercises to log one by one. Done
 * or skipped, it slides away and the workout is there.
 */
export function PripremaEkran({ zagrijavanje, razgibavanje, onGotovo, onPreskoci }: {
  zagrijavanje: string;
  razgibavanje: string[];
  onGotovo: () => void;
  onPreskoci: () => void;
}) {
  const [odlazi, setOdlazi] = useState(false);
  useEffect(() => {
    const prije = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prije; };
  }, []);
  const zatvori = (dalje: () => void) => {
    if (odlazi) return;
    setOdlazi(true);
    setTimeout(dalje, 280);
  };

  return (
    <div className={`priprema-ekran${odlazi ? ' odlazi' : ''}`} role="dialog" aria-modal="true" aria-labelledby="priprema-naslov">
      <div className="priprema-sadrzaj">
        <div className="stup" style={{ gap: 6 }}>
          <span className="oznaka plava">Before your first set · about 9 min</span>
          <h2 id="priprema-naslov" style={{ fontSize: 30 }}>Warm up</h2>
          <span className="sporedno">One flow, no breaks. Go straight from one step to the next, then start your first set.</span>
        </div>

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

        <Link to="/postavke#zagrijavanje" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }}>Change your warm-up in Settings</Link>
      </div>

      <div className="priprema-dno">
        <button type="button" className="gumb glavni" onClick={() => zatvori(onGotovo)}>Done, start the workout</button>
        <span className="sporedno mali" style={{ textAlign: 'center' }}>Warming up earns +20 XP.</span>
        <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'center' }} onClick={() => zatvori(onPreskoci)}>Skip warm-up</button>
      </div>
    </div>
  );
}
