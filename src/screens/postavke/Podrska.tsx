import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cipovi } from '../../components/Cipovi';
import { prevedi } from '../../lib/jezik';
import { adresaPlacanja, proba, type Iznos } from '../../lib/podrska';

/** A tip for the app: nothing, 3 € or any amount, paid on Stripe's page. */
export function PostavkePodrske() {
  const [iznos, setIznos] = useState<Iznos>('tri');
  const adresa = iznos === 'nista' ? null : adresaPlacanja(iznos);
  const gumb = iznos === 'tri' ? prevedi('Support with 3 €') : prevedi('Choose the amount');
  return (
    <div className="stup" style={{ gap: 16 }}>
      <p>{prevedi('Musculus is free and stays free. If it helps you lift more, you can help it back.')}</p>
      <Cipovi oznaka={prevedi('How much')} opcije={[['nista', prevedi('Nothing#amount')], ['tri', '3 €'], ['svoj', prevedi('Your amount')]]} vrijednost={iznos} onChange={setIznos} />
      {iznos === 'nista' ? (
        <>
          <p className="sporedno">{prevedi('That\'s fine too. The weights don\'t charge either.')}</p>
          <Link to="/" className="gumb glavni">{prevedi('Back to training')}</Link>
        </>
      ) : (
        <>
          <p className="sporedno">{prevedi('Paid once. You get nothing extra for it: everybody has the whole app.')}</p>
          {adresa
            ? <a className="gumb glavni" href={adresa} target="_blank" rel="noopener">{gumb}</a>
            : <button type="button" className="gumb glavni" disabled>{gumb}</button>}
          <p className="sporedno mali">{prevedi('Card, Google Pay or Apple Pay. Stripe takes the payment, and Musculus never sees your card.')}</p>
        </>
      )}
      {iznos !== 'nista' && !adresa && <p role="note" className="sporedno mali">{prevedi('Not connected yet: the button does nothing.')}</p>}
      {iznos !== 'nista' && proba() && <p role="note" className="sporedno mali">{prevedi('A test, no real money. Card 4242 4242 4242 4242, any later date, any code.')}</p>}
    </div>
  );
}
