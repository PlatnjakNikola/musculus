/**
 * Sound for the rank climb on the first screen, made in the browser (no sound files): a soft charging sound that rises
 * while a segment fills, and a hit when it reaches the end: a low thump, a short crack and the ring of the medal.
 * The last hit, on Champion, is bigger and ends on a bright chord. Browsers only play sound once the page has been
 * tapped, so until then this stays silent.
 */
export interface ZvukPenjanja {
  /** Tries to start sound; from a tap it always can, without one only where the browser allows it. */
  ukljuci(): Promise<boolean>;
  radi(): boolean;
  /** The charging sound for segment k (0 to 6), u from 0 to 1 through the segment. */
  puni(k: number, u: number): void;
  udarac(k: number, zadnji: boolean): void;
  /** Fades the charging sound out (end of the climb, or sound turned off). */
  utisaj(): void;
  zatvori(): void;
}

export function napraviZvukPenjanja(): ZvukPenjanja | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  let ctx: AudioContext;
  try {
    ctx = new AC();
  } catch {
    return null;
  }
  const glavni = ctx.createGain();
  glavni.gain.value = 0.55;
  glavni.connect(ctx.destination);

  // White noise, made once and reused by the charging whoosh and the crack of each hit.
  const sum = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const podaci = sum.getChannelData(0);
  for (let i = 0; i < podaci.length; i++) podaci[i] = Math.random() * 2 - 1;

  // The charging sound: a quiet triangle tone with a band of noise above it; both rise through each segment.
  let ton: OscillatorNode | null = null;
  let sumIzvor: AudioBufferSourceNode | null = null;
  let filtar: BiquadFilterNode | null = null;
  let punjenje: GainNode | null = null;
  const pokreniPunjenje = () => {
    if (ton) return;
    punjenje = ctx.createGain();
    punjenje.gain.value = 0;
    punjenje.connect(glavni);
    ton = ctx.createOscillator();
    ton.type = 'triangle';
    const tonGlasnoca = ctx.createGain();
    tonGlasnoca.gain.value = 0.35;
    ton.connect(tonGlasnoca).connect(punjenje);
    ton.start();
    sumIzvor = ctx.createBufferSource();
    sumIzvor.buffer = sum;
    sumIzvor.loop = true;
    filtar = ctx.createBiquadFilter();
    filtar.type = 'bandpass';
    filtar.Q.value = 6;
    sumIzvor.connect(filtar).connect(punjenje);
    sumIzvor.start();
    punjenje.gain.setTargetAtTime(0.12, ctx.currentTime, 0.15);
  };

  const sumKratko = (kada: number, trajanje: number, glasnoca: number, tip: BiquadFilterType, frekvencija: number) => {
    const izvor = ctx.createBufferSource();
    izvor.buffer = sum;
    const f = ctx.createBiquadFilter();
    f.type = tip;
    f.frequency.value = frekvencija;
    const g = ctx.createGain();
    g.gain.setValueAtTime(glasnoca, kada);
    g.gain.exponentialRampToValueAtTime(0.0001, kada + trajanje);
    izvor.connect(f).connect(g).connect(glavni);
    izvor.start(kada, Math.random() * 0.5);
    izvor.stop(kada + trajanje + 0.02);
  };
  const sinus = (kada: number, od: number, do_: number, trajanje: number, glasnoca: number, napad = 0.004) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(od, kada);
    if (do_ !== od) o.frequency.exponentialRampToValueAtTime(do_, kada + trajanje * 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, kada);
    g.gain.exponentialRampToValueAtTime(glasnoca, kada + napad);
    g.gain.exponentialRampToValueAtTime(0.0001, kada + trajanje);
    o.connect(g).connect(glavni);
    o.start(kada);
    o.stop(kada + trajanje + 0.05);
  };

  return {
    async ukljuci() {
      try {
        if (ctx.state !== 'running') await ctx.resume();
      } catch {
        // Not allowed yet: stays silent until a tap.
      }
      return ctx.state === 'running';
    },
    radi: () => ctx.state === 'running',
    puni(k, u) {
      if (ctx.state !== 'running') return;
      pokreniPunjenje();
      const t = ctx.currentTime;
      // A whole tone higher for each rank, and up a fifth through the segment: the climb you can hear.
      ton?.frequency.setTargetAtTime(110 * 2 ** ((k * 2 + u * 7) / 12), t, 0.03);
      filtar?.frequency.setTargetAtTime(500 * 2 ** ((k * 2 + u * 14) / 12), t, 0.03);
    },
    udarac(k, zadnji) {
      if (ctx.state !== 'running') return;
      navigator.vibrate?.(zadnji ? [35, 40, 60] : 18);
      const t = ctx.currentTime;
      // The charging sound drops for a moment under the hit, then picks up for the next segment.
      punjenje?.gain.cancelScheduledValues(t);
      punjenje?.gain.setValueAtTime(0.02, t);
      punjenje?.gain.setTargetAtTime(zadnji ? 0 : 0.12, t + 0.12, 0.12);
      // Low thump, short crack, and the ring of the medal (a little higher for each rank).
      sinus(t, zadnji ? 130 : 150, zadnji ? 38 : 50, zadnji ? 0.55 : 0.26, zadnji ? 0.9 : 0.7);
      sumKratko(t, zadnji ? 0.16 : 0.08, zadnji ? 0.5 : 0.32, 'highpass', 1400);
      const zvono = 1500 * 2 ** (k / 12);
      sinus(t + 0.005, zvono, zvono, zadnji ? 0.9 : 0.45, 0.07);
      sinus(t + 0.005, zvono * 2.76, zvono * 2.76, zadnji ? 0.5 : 0.25, 0.03);
      if (zadnji) {
        // Champion: a bright chord rising out of the hit.
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => sinus(t + 0.1 + i * 0.06, f, f, 1.8, 0.07, 0.03));
      }
    },
    utisaj() {
      const t = ctx.currentTime;
      punjenje?.gain.cancelScheduledValues(t);
      punjenje?.gain.setTargetAtTime(0, t, 0.08);
      const [o, s] = [ton, sumIzvor];
      o?.stop(t + 0.6);
      s?.stop(t + 0.6);
      ton = null;
      sumIzvor = null;
      filtar = null;
      punjenje = null;
    },
    zatvori() {
      void ctx.close().catch(() => {});
    }
  };
}
