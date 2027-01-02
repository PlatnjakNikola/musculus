import type { ReactNode, Ref } from 'react';
import { prevedi } from '../../lib/jezik';

/** The small line that opens a finished card again, and folds it back. */
function Crtica({ otvorena, naziv, onClick }: { otvorena: boolean; naziv: string; onClick: () => void }) {
  return (
    <button type="button" className="crtica" aria-expanded={otvorena} aria-label={`${otvorena ? prevedi('Close') : prevedi('Open')} ${naziv}`} onClick={onClick}>
      <svg width="26" height="12" viewBox="0 0 26 12" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3.5l10 5 10-5" /></svg>
    </button>
  );
}

/** The name of a card or of an exercise in it, with what stands beside it. Done, it's all that is left of it. */
export function GlavaKartice({ naziv, puniNaziv = naziv, uz, gotova, otvorena, onSklopi, children }: {
  naziv: string;
  /** Read out where the equipment is left out of the name on the screen. */
  puniNaziv?: string;
  /** Right after the name: a record's stamp, "Skipped". */
  uz?: ReactNode;
  gotova: boolean; otvorena: boolean;
  /** Missing on the second exercise of a superset: the whole card folds. */
  onSklopi?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="vk-glava">
      <h2 aria-label={puniNaziv === naziv ? undefined : puniNaziv}>{naziv}{uz}</h2>
      {gotova && onSklopi && <Crtica otvorena={otvorena} naziv={naziv} onClick={onSklopi} />}
      {children}
    </div>
  );
}

/** What is under the name; it folds away smoothly, and folded it can't be reached. */
export function Sklopivo({ otvoreno, children }: { otvoreno: boolean; children: ReactNode }) {
  return <div className={`vk-tijelo${otvoreno ? '' : ' sklopljeno'}`} inert={!otvoreno}><div>{children}</div></div>;
}

/** Everything on the workout's list is the same card. Yellow around the one that is next, dimmed while another one is typed in. */
export function Kartica({ naziv, aktivna, pise, otvorena, children, ref }: {
  naziv: string; aktivna: boolean;
  /** A box of this card is typed in. */
  pise?: boolean;
  otvorena: boolean; children: ReactNode; ref?: Ref<HTMLElement>;
}) {
  return (
    <section ref={ref} className={`vk${aktivna ? ' ak' : ''}${pise ? ' sad' : ''}${otvorena ? '' : ' sk'}`} aria-label={naziv}>{children}</section>
  );
}
