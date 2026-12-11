import { useEffect, useState } from 'react';
import type { OpisVjezbe } from '../data/opisi/tip';

interface Ucitano {
  opis?: OpisVjezbe;
  video?: string;
}

/** The steps and the key point of an exercise, and Jeff Nippard's video where he has one. Nothing for own exercises. */
export function KakoSeRadi({ vjezbaId }: { vjezbaId: string }) {
  const [u, setU] = useState<Ucitano | null>(null);
  useEffect(() => {
    let vazi = true;
    void import('../data/opisi').then(({ OPISI, VIDEI }) => vazi && setU({ opis: OPISI[vjezbaId], video: VIDEI[vjezbaId] }));
    return () => {
      vazi = false;
    };
  }, [vjezbaId]);
  // Something on screen at once while the descriptions load (a moment, the first time only).
  if (!u) return <div className="stup" aria-busy="true" style={{ gap: 8 }}>{[92, 80, 86].map((w) => <span key={w} className="kostur" style={{ width: `${w}%` }} />)}</div>;
  if (!u.opis) return null;
  return (
    <div className="stup" style={{ gap: 10 }}>
      <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {u.opis.koraci.map((k) => <li key={k}>{k}</li>)}
      </ol>
      <p style={{ margin: 0 }}><strong>Key point:</strong> {u.opis.savjet}</p>
      {u.video && (
        <a className="gumb" href={u.video} target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start' }}>
          Watch Jeff Nippard explain it
        </a>
      )}
    </div>
  );
}
