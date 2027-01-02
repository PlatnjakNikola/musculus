import { useEffect, useRef, useState } from 'react';
import { pokreni, prijaviPreusmjeravanjem, prijaviTokenom, useOblak, type RezultatPrijave } from '../lib/oblak';
import { GOOGLE_CLIENT_ID } from '../lib/supabase';
import { GoogleIkona } from './GoogleIkona';
import { prevedi } from '../lib/jezik';

interface GoogleId {
  initialize(o: { client_id: string; nonce: string; ux_mode: 'popup'; auto_select: boolean; callback: (r: { credential: string }) => void }): void;
  renderButton(el: HTMLElement, o: Record<string, string | number>): void;
}
declare global {
  interface Window { google?: { accounts: { id: GoogleId } } }
}

let skripta: Promise<void> | null = null;

function ucitajGoogle(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  skripta ??= new Promise<void>((ok, ne) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (window.google?.accounts?.id ? ok() : ne(new Error('Google sign-in did not start')));
    s.onerror = () => ne(new Error('Google sign-in did not load'));
    document.head.appendChild(s);
    // A connection that hangs is treated like one that failed, so the other way in shows up.
    setTimeout(() => ne(new Error('Google sign-in is taking too long')), 10_000);
  }).catch((e) => {
    skripta = null;
    throw e;
  });
  return skripta;
}

/** A random nonce for Supabase, and its SHA-256 in hex for Google, which puts it in the ID token it signs. */
async function nonce(): Promise<[string, string]> {
  const sirovi = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/[+/=]/g, '');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sirovi)));
  return [sirovi, [...hash].map((b) => b.toString(16).padStart(2, '0')).join('')];
}

/**
 * Google's own sign-in button (it shows this app's address, not Supabase's, and always lets people pick an
 * account), with a plain button that goes through Google's page if it does not load. Mounted only after someone
 * asks to sign in, so nobody's visit reaches Google before that.
 */
export function GoogleGumb({ onPrijava }: { onPrijava?: (r: RezultatPrijave) => void }) {
  const mjesto = useRef<HTMLDivElement>(null);
  const [rezerva, setRezerva] = useState(false);
  const [nacrtan, setNacrtan] = useState(false);
  const { radi, greska } = useOblak();
  const javi = useRef(onPrijava);
  javi.current = onPrijava;

  useEffect(() => {
    pokreni();
    let gotov = false;
    (async () => {
      try {
        await ucitajGoogle();
        const [sirovi, hash] = await nonce();
        const el = mjesto.current;
        if (gotov || !el) return;
        window.google!.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: hash,
          ux_mode: 'popup',
          auto_select: false,
          callback: (r) => {
            prijaviTokenom(r.credential, sirovi).then((rez) => javi.current?.(rez), () => undefined);
          }
        });
        const tamna = document.documentElement.dataset.theme === 'tamna';
        el.replaceChildren();
        window.google!.accounts.id.renderButton(el, {
          theme: tamna ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'continue_with',
          logo_alignment: 'center', locale: 'en', width: Math.max(220, Math.min(400, Math.round(el.clientWidth) || 320))
        });
        setNacrtan(true);
      } catch {
        if (!gotov) setRezerva(true);
      }
    })();
    return () => { gotov = true; };
  }, []);

  const zauzet = radi === 'prijava' || radi === 'vracanje';
  return (
    <div className="stup" style={{ gap: 8, width: '100%', alignItems: 'center' }}>
      {/* Google's button sits in a frame with a light page; matching it keeps the dark theme from painting a white box. */}
      <div ref={mjesto} data-google-gumb style={{ colorScheme: 'light', width: '100%', maxWidth: 400, minHeight: rezerva ? 0 : 44, display: 'flex', justifyContent: 'center', borderRadius: 999, background: nacrtan || rezerva ? undefined : 'var(--chip)', opacity: zauzet ? 0.5 : 1, pointerEvents: zauzet ? 'none' : undefined }} />
      {rezerva && (
        <button type="button" className="gumb" style={{ width: '100%', maxWidth: 400 }} disabled={zauzet} onClick={() => void prijaviPreusmjeravanjem()}>
          <GoogleIkona />
          {prevedi('Continue with Google')}
        </button>
      )}
      {zauzet && <span className="sporedno mali" role="status">{radi === 'vracanje' ? prevedi('Bringing your workouts back…') : prevedi('Signing in…')}</span>}
      {greska && !zauzet && <span role="alert" className="mali" style={{ color: 'var(--danger)', textAlign: 'center' }}>{greska}</span>}
    </div>
  );
}
