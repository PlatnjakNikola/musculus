import type { Kopija } from './kopija';
import { prevedi } from './jezik';

/**
 * The sets are four fifths of a backup, and almost all of it repeats: after three years 2 MB, sent whole with every save.
 * Packed (gzip, as text) they are a tenth of that. Only the sets: the server reads the workouts and the points itself.
 * A packed copy is version 2, so an app that can't read it yet asks for a refresh instead of calling it damaged.
 */
export const VERZIJA_STISNUTE = 2;
export type StisnutaKopija = Omit<Kopija, 'podaci'> & { podaci: Omit<Kopija['podaci'], 'serije'> & { serije: string } };

const kroz = async (bajtovi: Uint8Array<ArrayBuffer>, cijev: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bajtovi]).stream().pipeThrough(cijev)).arrayBuffer());

/** Smaller for the way up. A browser that can't pack sends it as it is. */
export async function stisni(k: Kopija): Promise<Kopija | StisnutaKopija> {
  if (!('CompressionStream' in globalThis)) return k;
  const b = await kroz(new TextEncoder().encode(JSON.stringify(k.podaci.serije)), new CompressionStream('gzip'));
  let tekst = '';
  // In pieces: all of it at once is more arguments than a call can take.
  for (let i = 0; i < b.length; i += 0x8000) tekst += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return { ...k, verzija: VERZIJA_STISNUTE, podaci: { ...k.podaci, serije: btoa(tekst) } };
}

/** A copy from the cloud as the app knows it, packed or not. */
export async function raspakiraj(k: Kopija | StisnutaKopija | null): Promise<Partial<Kopija> | null> {
  if (k?.verzija !== VERZIJA_STISNUTE || typeof k.podaci?.serije !== 'string') return k as Kopija | null;
  if (!('DecompressionStream' in globalThis)) throw new Error(prevedi('This phone\'s browser is too old to read the cloud copy. Update it and open Musculus again.'));
  let serije: unknown[];
  try {
    const b = await kroz(Uint8Array.from(atob(k.podaci.serije), (c) => c.charCodeAt(0)), new DecompressionStream('gzip'));
    serije = JSON.parse(new TextDecoder().decode(b)) as unknown[];
  } catch {
    throw new Error(prevedi('The backup is damaged or incomplete.'));
  }
  return { ...k, verzija: 1, podaci: { ...k.podaci, serije } };
}
