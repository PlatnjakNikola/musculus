import { zglobProblema } from '../data/vjezbe';
import type { Problem, Vjezba, Zglob } from '../types';
import { prevedi } from './jezik';

const MJESTO: Record<Zglob, string> = {
  koljeno: prevedi('knees'), ledja: prevedi('lower back'), kuk: prevedi('hips'), gleznjac: prevedi('ankles'), rame: prevedi('shoulders'), lakat: prevedi('elbows'), zapesce: prevedi('wrists')
};

/** What a coach would say before the first set, per joint. */
const SAVJET: Record<Zglob, string> = {
  koljeno: prevedi('Go lighter, lower slowly and only as deep as you can without pain. Knees track over your toes.'),
  ledja: prevedi('Brace your abs before every rep and keep your back straight. Pick a weight that leaves 2 to 3 reps in reserve.'),
  kuk: prevedi('Go only as deep as you can without pain, under control and without bouncing at the bottom.'),
  gleznjac: prevedi('Keep your whole foot on the floor, slow up and down. If it feels tight, shorten the range of motion.'),
  rame: prevedi('Keep your elbows a little closer to your body and don\'t drop the weight. Better lighter with more reps.'),
  lakat: prevedi('Use a lighter weight and lower it slowly, and don\'t fully lock out your elbows at the top.'),
  zapesce: prevedi('Keep your wrist straight, in line with your forearm. For push-ups, resting on your fists or on handles helps.')
};

const spoji = (dijelovi: string[]) => (dijelovi.length < 2 ? dijelovi.join('') : prevedi('{0} and {1}', dijelovi.slice(0, -1).join(', '), dijelovi.at(-1)));

export interface Napomena {
  naslov: string;
  tekst: string;
}

/**
 * A short tip when today's exercise loads a joint the user marked as sore. Exercises that load it heavily
 * only get here when the user picked them, so those also point to a swap. Null when there is nothing to say.
 */
export function napomenaZaVjezbu(v: Vjezba, problemi: Problem[]): Napomena | null {
  const bolni = new Set(problemi.map(zglobProblema));
  const jako = v.opterecuje.filter((z) => bolni.has(z));
  const umjereno = (v.oprez ?? []).filter((z) => bolni.has(z) && !jako.includes(z));
  const zglobovi = [...jako, ...umjereno];
  if (!zglobovi.length) return null;

  const dijelovi = zglobovi.map((z) => SAVJET[z]);
  // One sore knee: lead with it on one-sided work, and on two-legged work don't let the other leg take over.
  if (zglobovi.includes('koljeno')) {
    const l = problemi.includes('koljeno_l');
    const d = problemi.includes('koljeno_d');
    if (l !== d) {
      dijelovi.push(v.jednostrano
        ? prevedi('Start with your {0} leg, then do the same reps on the {1}, no more.', l ? prevedi('left#leg') : prevedi('right#leg'), l ? prevedi('right#leg') : prevedi('left#leg'))
        : prevedi('Don\'t shift the weight onto your {0} leg.', l ? prevedi('right#leg') : prevedi('left#leg')));
    }
  }
  if (jako.length) dijelovi.push(prevedi('If it hurts, tap "Something hurts?" and swap it.'));

  return {
    naslov: prevedi('{0} your {1}', jako.length ? prevedi('Hard on') : prevedi('Some strain on'), spoji(zglobovi.map((z) => MJESTO[z]))),
    tekst: dijelovi.join(' ')
  };
}
