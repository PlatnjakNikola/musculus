/** Back to the top of the screen. In the installed Android app #root scrolls instead of the page (see styles.css). */
export function naVrh(): void {
  window.scrollTo(0, 0);
  document.getElementById('root')?.scrollTo(0, 0);
}
