import { Component, type ErrorInfo, type ReactNode } from 'react';
import { napraviKopiju } from '../akcije';
import { spremiDatoteku } from '../lib/datoteka';
import { imeKopije } from '../lib/kopija';
import { javiGresku, opisGreske, zapamtiGresku, type ZapisGreske } from '../lib/greske';
import { prevedi } from '../lib/jezik';

/** When nothing opens at all, the data can still be saved to a file. */
async function spremiKopiju() {
  await spremiDatoteku(await napraviKopiju(), imeKopije());
}

/**
 * Catches an error while a screen draws itself. Without it React takes the whole app off the screen and leaves a blank
 * page; with it the tab bar and every other screen keep working, and the person can send what happened.
 */
export class Zastita extends Component<{ children: ReactNode; mjesto?: string; cijela?: boolean }, { greska: ZapisGreske | null; kopirano: boolean }> {
  state = { greska: null as ZapisGreske | null, kopirano: false };

  static getDerivedStateFromError(e: unknown) {
    return { greska: opisGreske(e) };
  }

  componentDidCatch(e: unknown, info: ErrorInfo) {
    const greska = opisGreske(e, info.componentStack ?? undefined);
    zapamtiGresku(greska);
    void javiGresku('app', e);
    this.setState({ greska });
  }

  componentDidUpdate(prije: { mjesto?: string }) {
    if (this.state.greska && prije.mjesto !== this.props.mjesto) this.setState({ greska: null, kopirano: false });
  }

  posalji = async () => {
    const tekst = JSON.stringify(this.state.greska, null, 1);
    try {
      if (navigator.share) await navigator.share({ title: 'Musculus error', text: tekst });
      else { await navigator.clipboard.writeText(tekst); this.setState({ kopirano: true }); }
    } catch {
      // Closed the share window: nothing to do.
    }
  };

  render() {
    if (!this.state.greska) return this.props.children;
    return (
      <main className={`ekran${this.props.cijela ? ' bez-nav' : ''}`} role="alert">
        <h1>{prevedi('This screen broke')}</h1>
        <p className="sporedno">{prevedi('Your workouts are safe: they\'re saved on this phone and nothing was deleted.')}</p>
        <button type="button" className="gumb glavni" onClick={() => window.location.reload()}>{prevedi('Try again')}</button>
        {window.location.pathname !== '/' && <button type="button" className="gumb" onClick={() => window.location.assign('/')}>{prevedi('Go to Today')}</button>}
        {this.props.cijela && <button type="button" className="gumb" onClick={() => void spremiKopiju()}>{prevedi('Save a backup')}</button>}
        <button type="button" className="gumb" onClick={() => void this.posalji()}>{this.state.kopirano ? prevedi('Copied') : prevedi('Send what happened')}</button>
        <span className="sporedno mali">{prevedi('It sends the error, the screen it happened on and your phone\'s type, never your workouts. Send it to whoever gave you the app.')}</span>
        <details><summary className="sporedno mali">{prevedi('Details')}</summary><pre className="greska-tekst">{this.state.greska.poruka}</pre></details>
      </main>
    );
  }
}
