import { expect, it } from 'vitest';
import { procitajTekst } from './datoteka';

it('a file is read whatever Excel saved it in: UTF-8, Croatian Windows or Unicode text', async () => {
  const tekst = 'Vježba;Serije\r\nČučanj;5\r\nMrtvo dizanje sjedeći;3';
  const cp1250: Record<string, number> = { ž: 0x9e, Č: 0xc8, č: 0xe8, ć: 0xe6 };
  const zapisi = [
    new TextEncoder().encode(tekst),
    Uint8Array.from([...tekst].map((c) => cp1250[c] ?? c.charCodeAt(0))),
    Uint8Array.from([0xff, 0xfe, ...[...tekst].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])]),
    Uint8Array.from([0xfe, 0xff, ...[...tekst].flatMap((c) => [c.charCodeAt(0) >> 8, c.charCodeAt(0) & 255])])
  ];
  for (const z of zapisi) expect(await procitajTekst(new Blob([z]))).toBe(tekst);
});
