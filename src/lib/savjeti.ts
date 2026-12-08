import { zglobProblema } from '../data/vjezbe';
import type { Problem, Vjezba, Zglob } from '../types';

const MJESTO: Record<Zglob, string> = {
  koljeno: 'knees', ledja: 'lower back', kuk: 'hips', gleznjac: 'ankles', rame: 'shoulders', lakat: 'elbows', zapesce: 'wrists'
};

/** What a coach would say before the first set, per joint. */
const SAVJET: Record<Zglob, string> = {
  koljeno: 'Go lighter, lower slowly and only as deep as you can without pain. Knees track over your toes.',
  ledja: 'Brace your abs before every rep and keep your back straight. Pick a weight that leaves 2 to 3 reps in reserve.',
  kuk: 'Go only as deep as you can without pain, under control and without bouncing at the bottom.',
  gleznjac: 'Keep your whole foot on the floor, slow up and down. If it feels tight, shorten the range of motion.',
  rame: 'Keep your elbows a little closer to your body and don\'t drop the weight. Better lighter with more reps.',
  lakat: 'Use a lighter weight and lower it slowly, and don\'t fully lock out your elbows at the top.',
  zapesce: 'Keep your wrist straight, in line with your forearm. For push-ups, resting on your fists or on handles helps.'
};

const spoji = (dijelovi: string[]) => (dijelovi.length < 2 ? dijelovi.join('') : `${dijelovi.slice(0, -1).join(', ')} and ${dijelovi.at(-1)}`);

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
        ? `Start with your ${l ? 'left' : 'right'} leg, then do the same reps on the ${l ? 'right' : 'left'}, no more.`
        : `Don't shift the weight onto your ${l ? 'right' : 'left'} leg.`);
    }
  }
  if (jako.length) dijelovi.push('If it hurts, tap "Something hurts?" and swap it.');

  return {
    naslov: `${jako.length ? 'Hard on' : 'Some strain on'} your ${spoji(zglobovi.map((z) => MJESTO[z]))}`,
    tekst: dijelovi.join(' ')
  };
}
