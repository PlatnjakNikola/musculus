import { jedinicaZa, tezina } from './jedinice';
import { NAZIV_MISICA, OPREMA_NAZIVI } from '../data/vjezbe';
import type { Podaci } from '../stanje';
import type { Cilj, Oprema, Problem, Serija, Trening, Vjezba } from '../types';
import { ciljKardija } from './daljina';
import { ciljVremena, mn, opisSerije, oznakaNapora, trajanje, uMinutama } from './format';
import { podignuto } from './rad';
import { procjena1RM } from './rang';
import { odrezi } from './tekst';
import { lokala, malim, prevedi } from './jezik';

/**
 * One workout as plain text, easy to paste anywhere: every set, the plan's target,
 * last time's numbers for each exercise, and the basics about the lifter that the numbers depend on.
 */

const CILJ: Record<Cilj, string> = { snaga: prevedi('get stronger'), misici: prevedi('build muscle'), mrsavljenje: prevedi('lose fat'), zdravlje: prevedi('stay healthy and fit') };
const BOLNO: Record<Problem, string> = {
  koljeno: prevedi('knees'), koljeno_l: prevedi('left knee'), koljeno_d: prevedi('right knee'), ledja: prevedi('lower back'), kuk: prevedi('hips'), gleznjac: prevedi('ankles'),
  rame: prevedi('shoulders'), lakat: prevedi('elbows'), zapesce: prevedi('wrists')
};
const MJESTO: Record<Oprema, string> = { teretana: prevedi('gym'), doma: prevedi('home with dumbbells'), bez: prevedi('no equipment') };
const NAPOR = { osjecaj: prevedi('easy / just right / hard'), rir: prevedi('reps in reserve (RIR)'), rpe: 'RPE', bez: prevedi('not rated') } as const;

// "Tue 15 Dec 2026"
const datum = (d: Date) => `${d.toLocaleDateString(lokala, { weekday: 'short' })} ${d.toLocaleDateString(lokala, { day: 'numeric', month: 'short', year: 'numeric' })}`;
const daNe = (da?: boolean) => (da ? prevedi('yes') : prevedi('no'));
const sat = (d: Date) => d.toLocaleTimeString(lokala, { hour: '2-digit', minute: '2-digit' });

function najbolji1RM(serije: Serija[]): number | null {
  const procjene = serije.filter((s) => !s.zagrijavanje && !s.drugaSprava).map((s) => procjena1RM(s.kg ?? 0, s.ponavljanja ?? 0)).filter((x): x is number => x !== null);
  return procjene.length ? Math.max(...procjene) : null;
}

function serijaUTekst(s: Serija, v: Vjezba, redni: string): string {
  const dodaci = [oznakaNapora(s), s.drop && prevedi('drop set'), s.drugaSprava && prevedi('another machine than usual')].filter(Boolean);
  return `- ${redni}: ${opisSerije(s, v)}${dodaci.length ? ` (${dodaci.join(', ')})` : ''}`;
}

export function treningUTekst(t: Trening, p: Podaci): string {
  const pocetak = new Date(t.datum);
  const kraj = t.zavrseno ? new Date(t.zavrseno) : null;
  const serije = p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!);
  const redoslijed = [...new Set(serije.map((s) => s.vjezbaId))];
  const red: string[] = [];

  red.push(`# ${t.danNaziv}, ${datum(pocetak)}`, '');
  red.push(prevedi('Exported from Musculus. Weights in {0}{1}; dumbbell weights are per hand. Estimated 1RM uses Epley on sets of 1 to 10 reps.', jedinicaZa(), Object.keys(p.profil.jedinicaVjezbi ?? {}).length ? prevedi(' unless marked') : ''), '');

  red.push(`## ${prevedi('Workout')}`);
  red.push(prevedi('- Time: {0}{1}', sat(pocetak), kraj ? `–${sat(kraj)} (${trajanje((kraj.getTime() - pocetak.getTime()) / 60000)})` : ''));
  if (t.tjedan || t.faza) red.push(prevedi('- Program: {0}', [t.tjedan && prevedi('week {0}', t.tjedan), t.faza].filter(Boolean).join(', ')));
  if (t.vrsta === 'trup') red.push(prevedi('- Type: short core session at home'));
  if (t.vrsta === 'oporavak') red.push(prevedi('- Type: rest-day recovery (mobility or a walk)'));
  if (t.mjesto && t.mjesto !== p.profil.oprema) red.push(prevedi('- Place: {0}', MJESTO[t.mjesto]));
  red.push(prevedi('- Before: warm-up {0}, joint mobility {1}; stretching after: {2}', daNe(t.zagrijavanje), daNe(t.zglobovi), daNe(t.istezanje)));
  if ((t.xp ?? 0) > 0) red.push(prevedi('- XP earned: {0}', t.xp));
  if (t.biljeska) red.push(prevedi('- Note: {0}', t.biljeska));
  red.push('');

  const pr = p.profil;
  const kilaza = pr.sakrijKilazu ? undefined : [...p.mjerenja].filter((m) => m.kg && m.datum <= (t.zavrseno ?? t.datum)).sort((a, b) => a.datum.localeCompare(b.datum)).at(-1)?.kg;
  red.push(`## ${prevedi('About me')}`);
  red.push(prevedi('- {0}, {1} years{2}{3}', pr.spol === 'z' ? prevedi('Female') : prevedi('Male'), pocetak.getFullYear() - pr.godinaRodjenja, pr.visina ? `, ${pr.visina} cm` : '', kilaza ? `, ${prevedi('{0} bodyweight', tezina(kilaza, null, 1))}` : ''));
  red.push(prevedi('- Goal: {0}; training {1} days a week, about {2} min', (pr.ciljevi?.length ? pr.ciljevi : [pr.cilj]).map((c) => CILJ[c]).join(` ${prevedi('and')} `), pr.daniTjedno, pr.trajanje));
  if (pr.problemi.length) red.push(prevedi('- Sore or weak spots: {0}', pr.problemi.map((x) => BOLNO[x] ?? x).join(', ')));
  red.push(prevedi('- Effort is rated as: {0}', NAPOR[pr.ocjenjivanje ?? 'osjecaj']));
  red.push('');

  let ukupnoSerija = 0;
  let volumen = 0;
  red.push(`## ${prevedi('Exercises')}`);
  redoslijed.forEach((vid, i) => {
    const v = p.vjezbe.get(vid);
    const ove = serije.filter((s) => s.vjezbaId === vid);
    if (!v) return;
    const radne = ove.filter((s) => !s.zagrijavanje);
    ukupnoSerija += radne.length;
    volumen += radne.reduce((a, s) => a + podignuto(v, s), 0);

    red.push('', `### ${i + 1}. ${v.naziv}`);
    red.push(`${OPREMA_NAZIVI[v.oprema]}${v.misic ? `, ${malim(NAZIV_MISICA[v.misic])}` : ''}${v.jednostrano ? prevedi(', one side at a time') : ''}`);
    const plan = t.vjezbe.find((x) => x.vjezbaId === vid);
    if (plan) {
      const cilj = [v.tip === 'vrijeme'
        ? (uMinutama(v) && ciljKardija(plan, v)) || `${mn(plan.serije, 'set')}, ${ciljVremena(v)}`
        : prevedi('{0} sets of {1} reps', plan.serije, plan.repMin === plan.repMax ? plan.repMin : `${plan.repMin}-${plan.repMax}`)];
      if (plan.napomena) cilj.push(plan.napomena);
      if (plan.posto) cilj.push(prevedi('at {0} % of 1RM', plan.posto));
      if (plan.rpe) cilj.push(`RPE ${plan.rpe}`);
      if (plan.amrap) cilj.push(prevedi('last set as many reps as possible'));
      if (plan.dropset) cilj.push(prevedi('drop set after the last set'));
      if (plan.uz) cilj.push(prevedi('superset with the exercise before'));
      red.push(prevedi('Plan: {0}', cilj.join(', ')));
    }
    let radni = 0;
    let zag = 0;
    for (const s of ove) red.push(serijaUTekst(s, v, s.zagrijavanje ? prevedi('Warm-up {0}', ++zag) : prevedi('Set {0}', ++radni)));
    const danas = v.tip === 'kg' ? najbolji1RM(ove) : null;
    if (danas) red.push(prevedi('Best estimated 1RM today: {0}', tezina(danas, v, 1)));

    // The last earlier workout with this exercise, for comparison.
    const prije = [...p.treninzi].reverse().find((x) => x.id !== t.id && x.datum < t.datum && p.serije.some((s) => s.treningId === x.id && s.vjezbaId === vid && !s.zagrijavanje));
    if (prije) {
      const tada = p.serije.filter((s) => s.treningId === prije.id && s.vjezbaId === vid && !s.zagrijavanje).sort((a, b) => a.id! - b.id!);
      const rm = v.tip === 'kg' ? najbolji1RM(tada) : null;
      red.push(prevedi('Last time ({0}): {1}{2}', datum(new Date(prije.datum)), tada.map((s) => opisSerije(s, v, jedinicaZa(v) === jedinicaZa())).join(', '), rm ? prevedi('; best estimated 1RM {0}', tezina(rm, v, 1)) : ''));
    } else {
      red.push(prevedi('Last time: first time logged'));
    }
  });

  const preskoceno = t.vjezbe.filter((x) => !redoslijed.includes(x.vjezbaId)).map((x) => p.vjezbe.get(x.vjezbaId)?.naziv ?? x.vjezbaId);
  red.push('', `## ${prevedi('Totals')}`);
  red.push(prevedi('- Working sets: {0}', ukupnoSerija));
  if (volumen > 0) red.push(prevedi('- Volume (weight × reps, weighted exercises): {0}', tezina(volumen, null, 0)));
  if (preskoceno.length) red.push(prevedi('- In the plan but not done: {0}', preskoceno.join(', ')));
  return red.join('\n') + '\n';
}

/** "Musculus 2026-12-15 Push.txt": only characters every phone and app keep as they are. */
export function imeIzvoza(t: Trening): string {
  const d = new Date(t.datum);
  const dan = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const naziv = odrezi(t.danNaziv.normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim(), 40);
  return `Musculus ${dan}${naziv ? ` ${naziv}` : ''}.txt`;
}
