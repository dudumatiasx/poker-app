let ctx: AudioContext | null = null;

function getCtx() {
  if (!ctx) {
    const C = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (C) ctx = new C();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(c: AudioContext, freq: number, start: number, dur: number, gain = 0.3, type: OscillatorType = 'triangle') {
  const o = c.createOscillator();
  const g = c.createGain();
  o.connect(g); g.connect(c.destination);
  o.type = type;
  o.frequency.value = freq;
  const end = start + dur;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  o.start(start);
  o.stop(end + 0.02);
}

/**
 * Tournament-style level-up fanfare: two attention chimes, then an ascending
 * arpeggio and a confident finishing chord. ~1.8 seconds total.
 */
export function playLevelEndBeep() {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;

  // Two attention chimes (like a casino bell)
  tone(c, 1320, t + 0.00, 0.22, 0.35, 'triangle');
  tone(c, 1760, t + 0.00, 0.22, 0.25, 'sine');
  tone(c, 1320, t + 0.28, 0.22, 0.35, 'triangle');
  tone(c, 1760, t + 0.28, 0.22, 0.25, 'sine');

  // Ascending arpeggio (C major: C5-E5-G5-C6)
  const arp = [523.25, 659.25, 783.99, 1046.5];
  arp.forEach((f, i) => {
    const s = t + 0.65 + i * 0.11;
    tone(c, f, s, 0.18, 0.3, 'triangle');
  });

  // Final power chord (C6 + E6 + G6)
  const chord = [1046.5, 1318.5, 1567.98];
  chord.forEach(f => tone(c, f, t + 1.15, 0.55, 0.22, 'triangle'));
  // Sub-bass accent
  tone(c, 130.81, t + 1.15, 0.6, 0.25, 'sine');
}

export function playEliminationBeep() {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;

  // A rough "wasted" style sting: falling notes with a heavy low-end tail.
  tone(c, 392.0, t + 0.00, 0.18, 0.22, 'sawtooth');
  tone(c, 311.13, t + 0.16, 0.2, 0.22, 'sawtooth');
  tone(c, 233.08, t + 0.34, 0.28, 0.24, 'triangle');
  tone(c, 155.56, t + 0.56, 0.52, 0.28, 'sine');
  tone(c, 77.78, t + 0.56, 0.6, 0.18, 'sine');
}
