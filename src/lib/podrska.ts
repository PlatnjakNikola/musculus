import { jezik } from './jezik';
import { KONTAKT } from './pristanak';

/**
 * "Support Musculus": a tip, once, on Stripe's own page. Nothing in the app depends on it, so the app only needs two
 * addresses made in Stripe (Payment Links), which are no secret, and no key. A test address has /test_ in it and takes
 * no real money. Until `svima` is on, only the owner of the app has the row in Settings.
 */
export const PODRSKA: { svima: boolean; tri: string; svoj: string } = { svima: false, tri: '', svoj: '' };

export type Iznos = 'nista' | 'tri' | 'svoj';
export const podrskaVidljiva = (email: string | null | undefined) => PODRSKA.svima || email?.toLowerCase() === KONTAKT;
/** Where to pay, in the language of the app; null while there is nowhere. */
export const adresaPlacanja = (iznos: Exclude<Iznos, 'nista'>): string | null => (PODRSKA[iznos] ? `${PODRSKA[iznos]}?locale=${jezik}` : null);
export const proba = () => [PODRSKA.tri, PODRSKA.svoj].some((x) => x.includes('/test_'));
