import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';
import { ocistiTekst, odrezi } from './tekst';

const pola = `${'a'.repeat(299)}💪 done`.slice(0, 300);

describe('text cut to a length', () => {
  it('never keeps half an emoji', () => {
    expect(odrezi(`${'a'.repeat(299)}💪 done`, 300)).toBe(`${'a'.repeat(299)}💪`);
    expect(odrezi('💪💪💪', 2)).toBe('💪💪');
    expect(odrezi('Push', 40)).toBe('Push');
  });

  it('half an emoji already saved goes, and only that; the rest is the very same object', () => {
    const zdravo = { id: 1, biljeska: 'Fine 💪 ščćžđ', vjezbe: [{ vjezbaId: 'bench', uz: true }], datum: null, xp: undefined };
    const red = [zdravo, { ...zdravo, biljeska: pola, vjezbe: [{ vjezbaId: 'a\0b' }] }];
    const r = ocistiTekst(red);
    expect(r[0]).toBe(zdravo);
    expect(r[1]).toEqual({ ...zdravo, biljeska: 'a'.repeat(299), vjezbe: [{ vjezbaId: 'ab' }] });
    expect(ocistiTekst([zdravo])[0]).toBe(zdravo);
  });

  it('the database takes it after that, and not before', async () => {
    const db = new PGlite();
    const upisi = (x: unknown) => db.query('select $1::text::jsonb', [JSON.stringify(x)]);
    await expect(upisi({ biljeska: pola })).rejects.toThrow(/invalid input syntax for type json/);
    await expect(upisi({ biljeska: 'a\0' })).rejects.toThrow(/unsupported Unicode escape/);
    await upisi(ocistiTekst({ biljeska: pola, ime: 'a\0' }));
    await db.close();
  }, 30_000);
});
