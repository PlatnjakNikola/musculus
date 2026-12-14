import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { GOOGLE_CLIENT_ID, supabase } from '../lib/supabase';

interface GoogleId {
  initialize(o: { client_id: string; nonce: string; ux_mode: 'popup'; callback: (r: { credential: string }) => void }): void;
  renderButton(el: HTMLElement, o: Record<string, string | number>): void;
}
declare global {
  interface Window { google?: { accounts: { id: GoogleId } } }
}

const samostalno = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

function ucitajGoogle(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((ok, ne) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => ne(new Error('Google script did not load'));
    document.head.appendChild(s);
  });
}

/** A random nonce for Supabase, and its SHA-256 in hex for Google, which puts it in the ID token. */
async function nonce(): Promise<[string, string]> {
  const sirovi = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/[+/=]/g, '');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sirovi)));
  return [sirovi, [...hash].map((b) => b.toString(16).padStart(2, '0')).join('')];
}

/**
 * A hidden page to try Google sign-in on a real phone, in the browser and in the app added to the home screen,
 * before anything else is built on it. Two ways: Google's own button (an ID token straight to Supabase) and the
 * redirect through Supabase. Whichever works in the home screen app on an iPhone is the one the app keeps.
 */
export function PrijavaTest() {
  const [sesija, setSesija] = useState<Session | null>(null);
  const [zapis, setZapis] = useState<string[]>([]);
  const gumb = useRef<HTMLDivElement>(null);
  const zapisi = (t: string) => setZapis((z) => [...z, `${new Date().toLocaleTimeString('hr')} ${t}`]);

  useEffect(() => {
    zapisi(`Open as ${samostalno() ? 'home screen app' : 'browser tab'}${location.search ? `, address has ${location.search.slice(0, 40)}` : ''}`);
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) zapisi(`Session error: ${error.message}`);
      setSesija(data.session);
    });
    const { data } = supabase.auth.onAuthStateChange((dogadaj, s) => {
      zapisi(`Event: ${dogadaj}${s ? ` (${s.user.email})` : ''}`);
      setSesija(s);
    });
    let gotov = false;
    (async () => {
      try {
        await ucitajGoogle();
        if (gotov || !gumb.current) return;
        const [sirovi, hash] = await nonce();
        window.google!.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: hash,
          ux_mode: 'popup',
          callback: async (r) => {
            zapisi('Google button: got a token, sending it to Supabase');
            const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: r.credential, nonce: sirovi });
            zapisi(error ? `Google button failed: ${error.message}` : 'Google button: signed in');
          }
        });
        window.google!.accounts.id.renderButton(gumb.current, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: 280 });
        zapisi('Google button ready');
      } catch (e) {
        zapisi(`Google button: ${(e as Error).message}`);
      }
    })();
    return () => { gotov = true; data.subscription.unsubscribe(); };
  }, []);

  async function preusmjeri() {
    zapisi('Redirect: going to Google');
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/prijava-test` } });
    if (error) zapisi(`Redirect failed: ${error.message}`);
  }

  async function odjava() {
    const { error } = await supabase.auth.signOut();
    zapisi(error ? `Sign out failed: ${error.message}` : 'Signed out');
  }

  const ime = sesija?.user.user_metadata?.full_name as string | undefined;
  return (
    <main className="ekran">
      <h1 style={{ fontSize: 26 }}>Sign-in test</h1>
      <p className="sporedno">Try both ways, here and in the app on your home screen. Then copy the log and send it over.</p>
      <section className="kartica" style={{ gap: 4 }}>
        <span className="sporedno mali">{samostalno() ? 'Home screen app' : 'Browser tab'}</span>
        {sesija ? <><strong>Signed in{ime ? ` as ${ime}` : ''}</strong><span className="sporedno mali">{sesija.user.email}</span></> : <strong>Not signed in</strong>}
      </section>
      <section className="kartica" style={{ gap: 12, alignItems: 'center' }}>
        <span className="sporedno mali" style={{ alignSelf: 'flex-start' }}>1. Google's button</span>
        <div ref={gumb} style={{ minHeight: 44 }} />
        <span className="sporedno mali" style={{ alignSelf: 'flex-start' }}>2. Redirect through Supabase</span>
        <button type="button" className="gumb" style={{ width: '100%' }} onClick={preusmjeri}>Continue with Google (redirect)</button>
      </section>
      {sesija && <button type="button" className="gumb" onClick={odjava}>Sign out</button>}
      <section className="kartica" style={{ gap: 6 }}>
        <div className="red razmak">
          <strong>Log</strong>
          <button type="button" className="tekst-gumb" onClick={() => navigator.clipboard?.writeText(zapis.join('\n')).then(() => zapisi('Log copied'))}>Copy</button>
        </div>
        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12, fontFamily: 'ui-monospace, monospace' }}>{zapis.join('\n')}</pre>
      </section>
    </main>
  );
}
