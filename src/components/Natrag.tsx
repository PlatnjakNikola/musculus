import { useNavigate, type NavigateFunction } from 'react-router-dom';
import { Ikona } from './Ikona';
import { prevedi } from '../lib/jezik';

/** Back to the previous screen, or to Today when the page was opened directly and there is nothing to go back to. */
export const natrag = (navigate: NavigateFunction) => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/'));

export function Natrag({ onKlik }: { onKlik?: () => void }) {
  const navigate = useNavigate();
  return <button type="button" className="ikona-gumb" aria-label={prevedi('Back')} onClick={onKlik ?? (() => natrag(navigate))}><Ikona ime="natrag" velicina={20} /></button>;
}
