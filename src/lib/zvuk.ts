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

/** Two short beeps and a buzz (the buzz only where the phone supports it, not on iPhone). */
export function zvukKrajaOdmora(): void {
  navigator.vibrate?.([200, 100, 200]);
  if (!kontekst) return;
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
