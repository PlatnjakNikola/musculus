import { formatVrijeme } from '../lib/format';

/** The rest, big and in sight whatever is open over it. */
export function OdmorTraka({ preostalo, ukupno, poslije, onKraj }: {
  preostalo: number; ukupno: number;
  /** The set that comes after it. */
  poslije: string | null;
  onKraj: () => void;
}) {
  const traje = preostalo > 0;
  return (
    <div className={`odmor${traje ? '' : ' gotov'}`}>
      <span className="odmor-broj" aria-label={traje ? `Rest ${formatVrijeme(preostalo)}` : 'Rest is over'}>{traje ? formatVrijeme(preostalo) : 'Go'}</span>
      <span className="odmor-oznaka" role="status">{!traje ? 'Rest is over' : poslije ? <>Next <strong>{poslije}</strong></> : 'Rest'}</span>
      <button type="button" className="odmor-gumb" onClick={onKraj}>{traje ? 'Skip' : 'Close'}</button>
      <div className="odmor-traka"><span style={{ transform: `scaleX(${traje ? preostalo / ukupno : 0})` }} /></div>
    </div>
  );
}
