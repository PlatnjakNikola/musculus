/** How a browser on an iPhone or iPad puts the app on the Home Screen; null where there is nothing to say. */
export type Dodavanje =
  /** Safari since iOS 26: Share is behind the three dots. */
  | 'novi'
  /** Older Safari and the other browsers: Share is in their bar. */
  | 'stari'
  /** Inside Instagram and the like, where it can't be done. */
  | 'tudi';

/** The same rule as on the public page (public/about-files/about.js), which has to work without the app. */
export function dodavanje(ua: string, dodira: number): Dodavanje | null {
  // An iPad says it's a Mac; the touch screen gives it away.
  if (!/iPhone|iPad|iPod/.test(ua) && !(/Macintosh/.test(ua) && dodira > 1)) return null;
  // Apps with a browser of their own leave "Safari/" out of their name.
  if (!/Safari\//.test(ua) || /Instagram|FBA[NV]|Line\/|TikTok|musical_ly|Snapchat/.test(ua)) return 'tudi';
  return Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0) >= 26 && !/CriOS|FxiOS|EdgiOS/.test(ua) ? 'novi' : 'stari';
}

const KLJUC = 'musculus-pocetni-zaslon';

/** What to show someone who starts in a browser on an iPhone, once; null on the Home Screen, elsewhere, and after that. */
export function ponudiPocetniZaslon(): Dodavanje | null {
  if (matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return null;
  const nacin = dodavanje(navigator.userAgent, navigator.maxTouchPoints);
  if (!nacin) return null;
  try {
    if (localStorage.getItem(KLJUC)) return null;
    localStorage.setItem(KLJUC, '1');
  } catch {
    // Storage blocked: nothing would be kept here anyway, so the steps are worth seeing every time.
  }
  return nacin;
}
