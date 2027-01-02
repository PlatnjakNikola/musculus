import { jedinicaZa, tezina } from './jedinice';
import { NAZIV_MISICA, OPREMA_NAZIVI } from '../data/vjezbe';
import type { Podaci } from '../stanje';
import type { Cilj, Oprema, Problem, Serija, Trening, Vjezba } from '../types';
import { ciljKardija } from './daljina';
import { ciljVremena, opisSerije, oznakaNapora, trajanje, uMinutama } from './format';
import { podignuto } from './rad';
import { procjena1RM } from './rang';
import { odrezi } from './tekst';

/**
 * One workout as plain text, easy to paste anywhere: every set, the plan's target,
 * last time's numbers for each exercise, and the basics about the lifter that the numbers depend on.
 */

const CILJ: Record<Cilj, string> = { snaga: 'get stronger', misici: 'build muscle', mrsavljenje: 'lose fat', zdravlje: 'stay healthy and fit' };
const BOLNO: Record<Problem, string> = {
  koljeno: 'knees', koljeno_l: 'left knee', koljeno_d: 'right knee', ledja: 'lower back', kuk: 'hips', gleznjac: 'ankles',
  rame: 'shoulders', lakat: 'elbows', zapesce: 'wrists'
};
const MJESTO: Record<Oprema, string> = { teretana: 'gym', doma: 'home with dumbbells', bez: 'no equipment' };
const NAPOR = { osjecaj: 'easy / just right / hard', rir: 'reps in reserve (RIR)', rpe: 'RPE', bez: 'not rated' } as const;

// "Tue 15 Dec 2026"
const datum = (d: Date) => `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
const sat = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function najbolji1RM(serije: Serija[]): number | null {
  const procjene = serije.filter((s) => !s.zagrijavanje && !s.drugaSprava).map((s) => procjena1RM(s.kg ?? 0, s.ponavljanja ?? 0)).filter((x): x is number => x !== null);
  return procjene.length ? Math.max(...procjene) : null;
}

function serijaUTekst(s: Serija, v: Vjezba, redni: string): string {
  const dodaci = [oznakaNapora(s), s.drop && 'drop set', s.drugaSprava && 'another machine than usual'].filter(Boolean);
  return `- ${redni}: ${opisSerije(s, v)}${dodaci.length ? ` (${dodaci.join(', ')})` : ''}`;
}

export function treningUTekst(t: Trening, p: Podaci): string {
  const pocetak = new Date(t.datum);
  const kraj = t.zavrseno ? new Date(t.zavrseno) : null;
  const serije = p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!);
  const redoslijed = [...new Set(serije.map((s) => s.vjezbaId))];
  const red: string[] = [];

  red.push(`# ${t.danNaziv}, ${datum(pocetak)}`, '');
  red.push(`Exported from Musculus. Weights in ${jedinicaZa()}${Object.keys(p.profil.jedinicaVjezbi ?? {}).length ? ' unless marked' : ''}; dumbbell weights are per hand. Estimated 1RM uses Epley on sets of 1 to 10 reps.`, '');

  red.push('## Workout');
  red.push(`- Time: ${sat(pocetak)}${kraj ? ` to ${sat(kraj)} (${trajanje((kraj.getTime() - pocetak.getTime()) / 60000)})` : ''}`);
  if (t.tjedan || t.faza) red.push(`- Program: ${[t.tjedan && `week ${t.tjedan}`, t.faza].filter(Boolean).join(', ')}`);
  if (t.vrsta === 'trup') red.push('- Type: short core session at home');
  if (t.vrsta === 'oporavak') red.push('- Type: rest-day recovery (mobility or a walk)');
  if (t.mjesto && t.mjesto !== p.profil.oprema) red.push(`- Place: ${MJESTO[t.mjesto]}`);
  red.push(`- Before: warm-up ${t.zagrijavanje ? 'yes' : 'no'}, joint mobility ${t.zglobovi ? 'yes' : 'no'}; stretching after: ${t.istezanje ? 'yes' : 'no'}`);
  if ((t.xp ?? 0) > 0) red.push(`- XP earned: ${t.xp}`);
  if (t.biljeska) red.push(`- Note: ${t.biljeska}`);
  red.push('');

  const pr = p.profil;
  const kilaza = pr.sakrijKilazu ? undefined : [...p.mjerenja].filter((m) => m.kg && m.datum <= (t.zavrseno ?? t.datum)).sort((a, b) => a.datum.localeCompare(b.datum)).at(-1)?.kg;
  red.push('## About me');
  red.push(`- ${pr.spol === 'z' ? 'Female' : 'Male'}, ${pocetak.getFullYear() - pr.godinaRodjenja} years${pr.visina ? `, ${pr.visina} cm` : ''}${kilaza ? `, ${tezina(kilaza, null, 1)} bodyweight` : ''}`);
  red.push(`- Goal: ${(pr.ciljevi?.length ? pr.ciljevi : [pr.cilj]).map((c) => CILJ[c]).join(' and ')}; training ${pr.daniTjedno} days a week, about ${pr.trajanje} min`);
  if (pr.problemi.length) red.push(`- Sore or weak spots: ${pr.problemi.map((x) => BOLNO[x] ?? x).join(', ')}`);
  red.push(`- Effort is rated as: ${NAPOR[pr.ocjenjivanje ?? 'osjecaj']}`);
  red.push('');

  let ukupnoSerija = 0;
  let volumen = 0;
  red.push('## Exercises');
  redoslijed.forEach((vid, i) => {
    const v = p.vjezbe.get(vid);
    const ove = serije.filter((s) => s.vjezbaId === vid);
    if (!v) return;
    const radne = ove.filter((s) => !s.zagrijavanje);
    ukupnoSerija += radne.length;
    volumen += radne.reduce((a, s) => a + podignuto(v, s), 0);

    red.push('', `### ${i + 1}. ${v.naziv}`);
    red.push(`${OPREMA_NAZIVI[v.oprema]}${v.misic ? `, ${NAZIV_MISICA[v.misic].toLowerCase()}` : ''}${v.jednostrano ? ', one side at a time' : ''}`);
    const plan = t.vjezbe.find((x) => x.vjezbaId === vid);
    if (plan) {
      const cilj = [v.tip === 'vrijeme'
        ? (uMinutama(v) && ciljKardija(plan, v)) || `${plan.serije} ${plan.serije === 1 ? 'set' : 'sets'}, ${ciljVremena(v)}`
        : `${plan.serije} sets of ${plan.repMin === plan.repMax ? plan.repMin : `${plan.repMin}-${plan.repMax}`} reps`];
      if (plan.napomena) cilj.push(plan.napomena);
      if (plan.posto) cilj.push(`at ${plan.posto} % of 1RM`);
      if (plan.rpe) cilj.push(`RPE ${plan.rpe}`);
      if (plan.amrap) cilj.push('last set as many reps as possible');
      if (plan.dropset) cilj.push('drop set after the last set');
      if (plan.uz) cilj.push('superset with the exercise before');
      red.push(`Plan: ${cilj.join(', ')}`);
    }
    let radni = 0;
    let zag = 0;
    for (const s of ove) red.push(serijaUTekst(s, v, s.zagrijavanje ? `Warm-up ${++zag}` : `Set ${++radni}`));
    const danas = v.tip === 'kg' ? najbolji1RM(ove) : null;
    if (danas) red.push(`Best estimated 1RM today: ${tezina(danas, v, 1)}`);

    // The last earlier workout with this exercise, for comparison.
    const prije = [...p.treninzi].reverse().find((x) => x.id !== t.id && x.datum < t.datum && p.serije.some((s) => s.treningId === x.id && s.vjezbaId === vid && !s.zagrijavanje));
    if (prije) {
      const tada = p.serije.filter((s) => s.treningId === prije.id && s.vjezbaId === vid && !s.zagrijavanje).sort((a, b) => a.id! - b.id!);
      const rm = v.tip === 'kg' ? najbolji1RM(tada) : null;
      red.push(`Last time (${datum(new Date(prije.datum))}): ${tada.map((s) => opisSerije(s, v, jedinicaZa(v) === jedinicaZa())).join(', ')}${rm ? `; best estimated 1RM ${tezina(rm, v, 1)}` : ''}`);
    } else {
      red.push('Last time: first time logged');
    }
  });

  const preskoceno = t.vjezbe.filter((x) => !redoslijed.includes(x.vjezbaId)).map((x) => p.vjezbe.get(x.vjezbaId)?.naziv ?? x.vjezbaId);
  red.push('', '## Totals');
  red.push(`- Working sets: ${ukupnoSerija}`);
  if (volumen > 0) red.push(`- Volume (weight × reps, weighted exercises): ${tezina(volumen, null, 0)}`);
  if (preskoceno.length) red.push(`- In the plan but not done: ${preskoceno.join(', ')}`);
  return red.join('\n') + '\n';
}

/** "Musculus 2026-12-15 Push.txt": only characters every phone and app keep as they are. */
export function imeIzvoza(t: Trening): string {
  const d = new Date(t.datum);
  const dan = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const naziv = odrezi(t.danNaziv.normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim(), 40);
  return `Musculus ${dan}${naziv ? ` ${naziv}` : ''}.txt`;
}
