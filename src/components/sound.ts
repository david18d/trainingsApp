/** Kurze Töne für Timer. Der AudioContext wird bei einem Tipp entsperrt (iOS). */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new C();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Bei einem Tipp aufrufen, damit spätere Töne auch auf dem iPhone klingen. */
export function unlockAudio(): void {
  const c = audio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  g.gain.value = 0;
  o.connect(g).connect(c.destination);
  o.start();
  o.stop(c.currentTime + 0.01);
}

export function tone(freq = 880, dauer = 0.35, delay = 0): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dauer + 0.05);
}

/** Start des Haltens */
export const beepGo = () => { tone(880, 0.3); navigator.vibrate?.(120); };
/** Start einer Pause */
export const beepRest = () => { tone(520, 0.4); navigator.vibrate?.(60); };
/** Fertig */
export const beepDone = () => { tone(880, 0.18); tone(1100, 0.18, 0.22); tone(1320, 0.35, 0.44); navigator.vibrate?.([120, 80, 120, 80, 240]); };
/** Countdown-Tick */
export const beepTick = () => tone(660, 0.12);
