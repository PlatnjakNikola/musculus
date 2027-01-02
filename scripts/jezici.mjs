/**
 * The texts that go through prevedi(), prevediRedak(), mn() and rijec(), read from the code.
 * `node scripts/jezici.mjs hr` prints what src/jezici/hr.json still lacks, as a list to fill in; with `--visak` what it has for nothing.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SRC = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'src');
const datoteke = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? datoteke(join(d, e.name))
  : /\.tsx?$/.test(e.name) && !/\.test(data)?\./.test(e.name) && !/^jezik(Jsx)?\./.test(e.name) ? [join(d, e.name)] : []));

/** Every key with the places it is used at; a counted noun is a key with # in front, for its forms. */
export function kljucevi() {
  const svi = new Map(), neodredeni = [];
  const dodaj = (k, gdje) => svi.set(k, [...(svi.get(k) ?? []), gdje]);
  for (const f of datoteke(SRC)) {
    const s = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const gledaj = (x) => {
      if (ts.isCallExpression(x) && ts.isIdentifier(x.expression)) {
        const ime = x.expression.text, broji = ime === 'mn' || ime === 'rijec';
        if (broji || ime === 'prevedi' || ime === 'prevediRedak') {
          const arg = x.arguments[broji ? 1 : 0], gdje = `${f.slice(SRC.length + 1)}:${s.getLineAndCharacterOfPosition(x.getStart(s)).line + 1}`;
          const uzmi = (a) => {
            if (a && ts.isStringLiteralLike(a)) dodaj(broji ? `#${a.text}` : a.text, gdje);
            else if (a && ts.isConditionalExpression(a)) { uzmi(a.whenTrue); uzmi(a.whenFalse); }
            else neodredeni.push(gdje);
          };
          uzmi(arg);
        }
      }
      ts.forEachChild(x, gledaj);
    };
    gledaj(s);
  }
  return { svi, neodredeni };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { svi, neodredeni } = kljucevi(), lista = JSON.parse(readFileSync(join(SRC, 'jezici', `${process.argv[2]}.json`), 'utf8'));
  if (process.argv.includes('--visak')) console.log(Object.keys(lista).filter((k) => !svi.has(k)).join('\n'));
  else console.log(JSON.stringify(Object.fromEntries([...svi].filter(([k]) => !(k in lista)).map(([k, g]) => [k, g[0]])), null, 1));
  if (neodredeni.length) console.error('Not a plain text:', neodredeni.join(', '));
}
