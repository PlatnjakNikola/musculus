/**
 * The same answer, or an error when it doesn't come in time. A request that a phone lost on the way (a dead spot, the app
 * put to sleep) can stay open for good, and whoever waits for it waits with it.
 */
export function najdulje<T>(ms: number, p: PromiseLike<T>): Promise<T> {
  return new Promise((da, ne) => {
    const sat = setTimeout(() => ne(new Error('Timed out')), ms);
    p.then((x) => { clearTimeout(sat); da(x); }, (e: unknown) => { clearTimeout(sat); ne(e); });
  });
}
