import { vibriraj } from './vibracija';

let kontekst: AudioContext | null = null;

/** Call from a tap: browsers only play sound that a user gesture has unlocked. */
export function pripremiZvuk(): void {
  try {
    kontekst ??= new AudioContext();
    if (kontekst.state === 'suspended') void kontekst.resume();
  } catch {
    kontekst = null;
  }
}

/** A buzz (only where the phone supports it, not on iPhone) and, unless the sound is off, two short beeps. */
export function zvukKrajaOdmora(zvuk = true): void {
  vibriraj([200, 100, 200]);
  if (!kontekst || !zvuk) return;
  const t = kontekst.currentTime;
  for (const pocetak of [0, 0.25]) {
    const ton = kontekst.createOscillator();
    const glasnoca = kontekst.createGain();
    ton.frequency.value = 880;
    glasnoca.gain.setValueAtTime(0.25, t + pocetak);
    glasnoca.gain.exponentialRampToValueAtTime(0.001, t + pocetak + 0.18);
    ton.connect(glasnoca).connect(kontekst.destination);
    ton.start(t + pocetak);
    ton.stop(t + pocetak + 0.2);
  }
}

/** One bell-like note: a sine with a soft overtone, quick attack, long fade. */
function ton(frekvencija: number, kada: number, trajanje: number, glasnoca = 0.18): void {
  if (!kontekst) return;
  const t = kontekst.currentTime + kada;
  for (const [mnozitelj, udio] of [[1, 1], [2.01, 0.35], [3, 0.12]] as const) {
    const osc = kontekst.createOscillator();
    const g = kontekst.createGain();
    osc.type = 'sine';
    osc.frequency.value = frekvencija * mnozitelj;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(glasnoca * udio, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + trajanje);
    osc.connect(g).connect(kontekst.destination);
    osc.start(t);
    osc.stop(t + trajanje + 0.05);
  }
}

const smijeSvirati = () => !!kontekst && kontekst.state === 'running';

/** A coin landing: a rising arpeggio and a bright chord, with a short buzz. */
export function zvukZnacke(): void {
  vibriraj([25, 40, 70]);
  if (!smijeSvirati()) return;
  [1046.5, 1318.5, 1568].forEach((f, i) => ton(f, i * 0.075, 0.5, 0.14));
  [1046.5, 1568, 2093].forEach((f) => ton(f, 0.26, 1.4, 0.1));
}

/** One deep hit that falls away. */
function udarac(jacina: number): void {
  if (!kontekst) return;
  const t = kontekst.currentTime;
  const osc = kontekst.createOscillator();
  const g = kontekst.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.35);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(jacina, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  osc.connect(g).connect(kontekst.destination);
  osc.start(t);
  osc.stop(t + 0.95);
}

/** A badge won: the coin hits the ground, then rings. */
export function zvukNovcica(): void {
  if (smijeSvirati()) udarac(0.35);
  zvukZnacke();
}

/** A new rank: the hit with a low chord over it. A badge rings; a rank lands. */
export function zvukRanga(): void {
  if (!smijeSvirati() || !kontekst) return;
  udarac(0.55);
  // A phone's speaker barely plays 42 Hz: these are what is heard on it.
  [130.8, 196, 261.6, 392].forEach((f, i) => ton(f, 0.02 + i * 0.04, 1.5, 0.12));
}

/** A small tick for each line of points as it lands. */
export function zvukXp(korak: number): void {
  if (!smijeSvirati()) return;
  ton(880 * Math.pow(2, Math.min(korak, 8) / 12), 0, 0.18, 0.08);
}
