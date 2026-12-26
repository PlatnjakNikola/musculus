import { useEffect } from 'react';

/** Turns the whole page into the dark stage, up to the phone's status bar, in the light theme too. Returns the way back. */
export function naPozornicu(): () => void {
  const boja = document.querySelector('meta[name="theme-color"]');
  const prije = boja?.getAttribute('content');
  document.documentElement.classList.add('na-pozornici');
  boja?.setAttribute('content', '#0B0A09');
  return () => {
    document.documentElement.classList.remove('na-pozornici');
    if (prije) boja?.setAttribute('content', prije);
  };
}

/** The dark stage for as long as a reveal is on. */
export function usePozornica(): void {
  useEffect(naPozornicu, []);
}
