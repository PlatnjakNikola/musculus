import { useEffect } from 'react';

/** While a reveal is on, the whole page is the dark stage, up to the phone's status bar, in the light theme too. */
export function usePozornica(): void {
  useEffect(() => {
    const boja = document.querySelector('meta[name="theme-color"]');
    const prije = boja?.getAttribute('content');
    document.documentElement.classList.add('na-pozornici');
    boja?.setAttribute('content', '#0B0A09');
    return () => {
      document.documentElement.classList.remove('na-pozornici');
      if (prije) boja?.setAttribute('content', prije);
    };
  }, []);
}
