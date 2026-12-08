import { useNavigate } from 'react-router-dom';
import { Ikona } from './Ikona';

/** Back to the previous screen, or to Today when the page was opened directly and there is nothing to go back to. */
export function Natrag() {
  const navigate = useNavigate();
  const natrag = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/'));
  return <button type="button" className="ikona-gumb" aria-label="Back" onClick={natrag}><Ikona ime="natrag" velicina={20} /></button>;
}
