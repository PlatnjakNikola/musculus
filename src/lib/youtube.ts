import type { Vjezba } from '../types';

/**
 * YouTube's own search for an exercise, Shorts only: people showing it, one tap from here. `sp` is the filter YouTube
 * itself puts in the address when Shorts are picked. Works for own exercises too, by the name they were given.
 */
export const naYouTubeu = (v: Pick<Vjezba, 'naziv'>): string =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${v.naziv.replace(/[(),]/g, ' ').replace(/\s+/g, ' ').trim()} proper form`)}&sp=EgIQCQ%253D%253D`;
