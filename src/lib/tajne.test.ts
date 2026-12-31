import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** This repo is public, so everything in it can be read by anyone. Runs on every push and pull request. */
const datoteke = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean);

/** What a secret looks like. The parts are kept apart, so this file doesn't find itself. */
const TAJNE: [string, RegExp][] = [
  ['a Supabase secret key', new RegExp('sb_' + 'secret_[\\w-]{10,}')],
  ['a signed token (the old service_role key is one)', new RegExp('ey' + 'J[\\w-]{15,}\\.ey' + 'J[\\w-]{15,}\\.[\\w-]{15,}')],
  ['a Google client secret', new RegExp('GOC' + 'SPX-[\\w-]{10,}')],
  ['a private key', new RegExp('-----BEGIN [A-Z ]*PRIVATE' + ' KEY-----')],
  ['a GitHub token', new RegExp('(gh[pousr]_[A-Za-z0-9]{30,}|github' + '_pat_\\w{30,})')],
  ['a Vercel, AWS or Stripe key', new RegExp('(vc[pkr]_[A-Za-z0-9]{30,}|AK' + 'IA[0-9A-Z]{16}|sk' + '_live_\\w{15,})')],
  ['a database address with its password', new RegExp('postgres(ql)?:/' + '/[^\\s:@/]+:[^\\s@/]+@')]
];
/** The public settings the app is built with; Vite puts every VITE_ one into the files people download. */
const JAVNO = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_GOOGLE_CLIENT_ID', 'VITE_VAPID_PUBLIC_KEY'];
const imena = (tekst: string) => [...tekst.matchAll(/^(\w+)=/gm)].map((m) => m[1]);

describe('nothing secret in the repo', () => {
  it.each(TAJNE)('no %s in any file', (_, uzorak) => {
    expect(datoteke.length).toBeGreaterThan(200);
    expect(datoteke.filter((f) => uzorak.test(readFileSync(f, 'latin1')))).toEqual([]);
  });

  it('no key files, and no settings but the ones that are public anyway', () => {
    expect(datoteke.filter((f) => /\.(p12|jks|keystore|pem|key|pfx)$|(^|\/)(vapid|service-account)[^/]*\.json$/i.test(f))).toEqual([]);
    expect(datoteke.filter((f) => /(^|\/)\.env/.test(f)).sort()).toEqual(['.env', '.env.example']);
    const env = readFileSync('.env', 'utf8');
    expect(imena(env).sort()).toEqual([...JAVNO].sort());
    expect(imena(readFileSync('.env.example', 'utf8')).sort()).toEqual([...JAVNO].sort());
    expect(/^VITE_SUPABASE_PUBLISHABLE_KEY=(.*)$/m.exec(env)![1]).toMatch(/^sb_publishable_/);
  });
});
