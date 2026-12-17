let ctx: AudioContext | null = null;

export function getCtx() {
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

function laughBurst(c: AudioContext, start: number, baseFreq: number, gain = 0.18) {
  const o = c.createOscillator();
  const g = c.createGain();
  const filter = c.createBiquadFilter();

  o.connect(filter);
  filter.connect(g);
  g.connect(c.destination);

  o.type = 'sawtooth';
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 1.2;

  const end = start + 0.16;
  o.frequency.setValueAtTime(baseFreq, start);
  o.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, start + 0.04);
  o.frequency.exponentialRampToValueAtTime(baseFreq * 0.82, end);

  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.02);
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

  // Cartoonish synthetic laugh: a few "ha" bursts and a falling tail.
  laughBurst(c, t + 0.00, 420);
  laughBurst(c, t + 0.12, 360);
  laughBurst(c, t + 0.25, 395, 0.16);
  laughBurst(c, t + 0.38, 330, 0.15);
  tone(c, 210, t + 0.48, 0.18, 0.12, 'triangle');
  tone(c, 170, t + 0.60, 0.24, 0.11, 'triangle');
  tone(c, 110, t + 0.72, 0.38, 0.14, 'sine');
}

export function playCountdownBeep(second: number) {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const normalized = Math.max(1, Math.min(10, second));
  const freq = 620 + (10 - normalized) * 45;
  const gain = normalized <= 3 ? 0.28 : 0.18;

  tone(c, freq, t, 0.11, gain, 'square');
  if (normalized <= 3) {
    tone(c, freq * 1.5, t + 0.04, 0.08, gain * 0.75, 'triangle');
  }
}

export function speakLevelAnnouncement(levelLabel: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  const synth = window.speechSynthesis;
  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(`Atenção. Novo nível alcançado. ${levelLabel}.`);
  utterance.lang = 'pt-BR';
  utterance.rate = 1;
  utterance.pitch = 0.9;
  utterance.volume = 1;

  const voices = synth.getVoices();
  const preferredVoice = voices.find(voice => voice.lang.toLowerCase().startsWith('pt-br'))
    ?? voices.find(voice => voice.lang.toLowerCase().startsWith('pt'));

  if (preferredVoice) utterance.voice = preferredVoice;
  synth.speak(utterance);
}

export function unlock() { getCtx(); }
