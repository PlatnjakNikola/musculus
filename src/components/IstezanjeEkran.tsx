import { useEffect, useRef, useState } from 'react';
import { NAZIV_MISICA } from '../data/vjezbe';
import { minutaIstezanja, type Istezanje } from '../lib/istezanje';
import { crtajSliku } from '../lib/pokret/boje';
import { vibriraj } from '../lib/vibracija';
import { pripremiZvuk, zvukKrajaOdmora } from '../lib/zvuk';
import { Krug } from './Krug';
import { PunEkran } from './PunEkran';

const SIRINA = 92, VISINA = 108;

/** The body in the stretch, with what it stretches lit. */
function SlikaIstezanja({ i }: { i: Istezanje }) {
  const platno = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let vazi = true;
    // Without the drawing the words are still there.
    import('../lib/pokret/prikaz').then(({ slikaIstezanja }) => {
      const s = vazi && slikaIstezanja(i.id);
      if (s && platno.current) crtajSliku(platno.current, s, SIRINA, VISINA, i.misici[0], i.misici.slice(1));
    }, () => undefined);
    return () => {
      vazi = false;
    };
  }, [i]);
  return <canvas ref={platno} className="istezanje-slika" aria-hidden="true" style={{ width: SIRINA, height: VISINA }} />;
}

const OPSEG = 2 * Math.PI * 24;

/**
 * Stretching after the last set, for the muscles that worked today: one flow on the whole screen, then the finish. A tap on
 * a stretch counts it down, one side after the other when it has two, and ticks it off; another tap ticks it off sooner.
 */
export function IstezanjeEkran({ istezanja, gumb = 'Done, finish the workout', onGotovo, onPreskoci, onNatrag }: {
  istezanja: Istezanje[];
  /** What Done says, when it isn't the end yet. */
  gumb?: string;
  onGotovo: () => void;
  onPreskoci: () => void;
  onNatrag: () => void;
}) {
  const [gotova, setGotova] = useState<ReadonlySet<string>>(new Set());
  const [ide, setIde] = useState<{ i: Istezanje; druga: boolean; kraj: number } | null>(null);
  const [, otkucaj] = useState(0);
  useEffect(() => {
    if (!ide) return;
    const sat = window.setInterval(() => {
      if (Date.now() < ide.kraj) return otkucaj((n) => n + 1);
      zvukKrajaOdmora();
      if (ide.i.straneObje && !ide.druga) return setIde({ ...ide, druga: true, kraj: Date.now() + ide.i.sekunde * 1000 });
      setGotova((g) => new Set(g).add(ide.i.id));
      setIde(null);
    }, 200);
    return () => window.clearInterval(sat);
  }, [ide]);
  const dodir = (i: Istezanje) => {
    pripremiZvuk();
    vibriraj(20);
    const nova = new Set(gotova);
    if (nova.delete(i.id)) return setGotova(nova);
    if (ide?.i !== i) return setIde({ i, druga: false, kraj: Date.now() + i.sekunde * 1000 });
    setGotova(nova.add(i.id));
    setIde(null);
  };
  return (
    <PunEkran naslov="Stretch" uvod={`About ${minutaIstezanja(istezanja)} min. Tap a stretch to start its timer. Ease in, never into pain.`}
      gumb={gumb} preskoci="Skip stretching" onGotovo={onGotovo} onPreskoci={onPreskoci} onNatrag={onNatrag}>
      <ol className="priprema-popis istezanja" aria-label="Stretches">
        {istezanja.map((i) => {
          const gotovo = gotova.has(i.id), sad = ide?.i === i ? ide : null;
          const ostalo = sad ? Math.max(0, Math.ceil((sad.kraj - Date.now()) / 1000)) : i.sekunde;
          return (
            <li key={i.id}>
              <button type="button" className={`istezanje-red${sad ? ' ide' : ''}${gotovo ? ' gotovo' : ''}`} onClick={() => dodir(i)}>
                <SlikaIstezanja i={i} />
                <span className="stup" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                  <strong>{i.naziv}</strong>
                  <span className="sporedno">{i.kako}</span>
                  <span className="sr">Stretches {NAZIV_MISICA[i.misici[0]].toLowerCase()}. </span>
                </span>
                <span className="istezanje-sat">
                  {gotovo ? <><Krug gotov /><span className="sr">Done</span></> : (
                    <span className="istezanje-krug">
                      <svg viewBox="0 0 52 52" aria-hidden="true">
                        <circle cx="26" cy="26" r="24" />
                        {sad && <circle className="tece" cx="26" cy="26" r="24" strokeDasharray={OPSEG} strokeDashoffset={OPSEG * (1 - ostalo / i.sekunde)} />}
                      </svg>
                      <b className="tablicni">{ostalo}</b><span className="sr"> seconds</span>
                    </span>
                  )}
                  {!gotovo && i.straneObje && <span className="istezanje-strana">{!sad ? 'each side' : sad.druga ? 'other side' : 'first side'}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </PunEkran>
  );
}
