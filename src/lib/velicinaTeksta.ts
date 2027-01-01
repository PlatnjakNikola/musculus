/**
 * The size of letters someone has set on their phone. Every size in styles.css is in rem, so the whole app follows the
 * root's: Android's comes by itself (the "text-scale" line in index.html), a computer's browser always did, and an
 * iPhone says its own only through its system font. Past 200 % nothing would fit a phone any more.
 */
const OBICNO = 16, NAJVECE = 2, VECI = 1.25;
/** iOS body text at the middle setting, in px. */
const IOS_OBICNO = 17;

/** How many times larger than usual an iPhone's text is, from the size of its system font. */
export const mjeriloIphonea = (px: number): number => Math.min(NAJVECE, Math.max(0.85, px / IOS_OBICNO));

function iphoneovaVelicina(): number | null {
  // A Mac has the same font at one size, 13 px, and no such setting.
  if (!CSS.supports('font', '-apple-system-body') || !navigator.maxTouchPoints) return null;
  const e = document.createElement('span');
  e.style.cssText = 'font: -apple-system-body; position: absolute; visibility: hidden';
  document.body.append(e);
  const px = parseFloat(getComputedStyle(e).fontSize);
  e.remove();
  return px || null;
}

function postavi(): void {
  const html = document.documentElement;
  html.style.fontSize = '';
  const iphone = iphoneovaVelicina();
  const mjerilo = iphone ? mjeriloIphonea(iphone) : parseFloat(getComputedStyle(html).fontSize) / OBICNO;
  if (iphone || mjerilo > NAJVECE) html.style.fontSize = `${Math.min(NAJVECE, mjerilo) * 100}%`;
  // What stands side by side goes one under another.
  html.toggleAttribute('data-veci-tekst', mjerilo >= VECI);
}

/** Now, and again when the person comes back from the phone's settings. */
export function pratiVelicinuTeksta(): void {
  postavi();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') postavi(); });
  window.addEventListener('resize', postavi);
}
