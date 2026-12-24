/** On Android #root scrolls instead of the page (see styles.css), so both are moved: the one that stands still ignores it. */
const klizac = () => document.getElementById('root');

/** Back to the top of the screen. */
export function naVrh(): void {
  window.scrollTo(0, 0);
  klizac()?.scrollTo(0, 0);
}

/** How far down the screen is, and back to that place. */
export const visinaEkrana = () => Math.max(window.scrollY, klizac()?.scrollTop ?? 0);
export function naVisinu(y: number): void {
  window.scrollTo(0, y);
  klizac()?.scrollTo(0, y);
}

/** Moves the screen by some pixels, as when something is dragged to its edge. */
export function pomakniEkran(dy: number): void {
  window.scrollBy(0, dy);
  klizac()?.scrollBy(0, dy);
}
