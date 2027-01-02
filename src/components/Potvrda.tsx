import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';

interface Pitanje { naslov: string; tekst?: string; da: string; ne?: string; opasno?: boolean }

let otvoreno: (Pitanje & { rijesi: (da: boolean) => void }) | null = null;
const slusaci = new Set<() => void>();
const javi = () => slusaci.forEach((f) => f());

/**
 * Asks before something that can't be undone. In the app's own window: the browser's own question names the website
 * ("musculus-psi.vercel.app says"), which on Android gives away that the app is a page.
 */
export function pitaj(p: Pitanje): Promise<boolean> {
  otvoreno?.rijesi(false);
  return new Promise((gotovo) => {
    otvoreno = { ...p, rijesi: (da) => { otvoreno = null; javi(); gotovo(da); } };
    javi();
  });
}

/** Mounted once, above the screens. */
export function PotvrdaProzor() {
  const p = useSyncExternalStore((f) => { slusaci.add(f); return () => { slusaci.delete(f); }; }, () => otvoreno);
  if (!p) return null;
  return createPortal(
    <Sheet naslov={p.naslov} onZatvori={() => p.rijesi(false)}>
      {p.tekst && <p className="sporedno" style={{ fontSize: '1rem' }}>{p.tekst}</p>}
      <div className="stup prozor-pitanje">
        <button type="button" className={`gumb ${p.opasno ? 'opasan' : 'glavni'}`} onClick={() => p.rijesi(true)}>{p.da}</button>
        <button type="button" className="gumb" onClick={() => p.rijesi(false)}>{p.ne ?? prevedi('Cancel')}</button>
      </div>
    </Sheet>,
    document.body
  );
}
