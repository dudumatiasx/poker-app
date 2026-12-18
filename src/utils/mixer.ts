import { getCtx } from './sound';
import { rebuyTier, type Scene, type Reaction } from './show';

const files = import.meta.glob('../assets/audio/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
const buffers = new Map<string, Promise<AudioBuffer>>();
function clip(c: AudioContext, id: string) {
  const cached = buffers.get(id);
  if (cached) return cached;
  const request = fetch(files['../assets/audio/' + id + '.mp3'])
    .then((r) => r.arrayBuffer())
    .then((r) => c.decodeAudioData(r));
  buffers.set(id, request);
  request.catch(() => buffers.delete(id));
  return request;
}
const beds: Record<Scene | 'final', string> = {
  final: 'victory',
  freeze: 'cash',
  ko: 'trombone',
  start: 'baile',
  three: 'victory',
  duel: 'pulse',
  champ: 'victory',
  bubble: 'pulse',
  burst: 'victory',
  pause: 'baile',
  back: 'baile',
  rebuy: 'cash',
  addon: 'cash',
};

export type Mix = { music: boolean; voice: boolean; personal: boolean };

// A short burst of filtered, uneven crackles for each sheet coming apart.
function ripPaper(c: AudioContext, bus: AudioNode, start: number, tier: number) {
  const rip = c.createBuffer(1, Math.ceil(c.sampleRate * 0.28), c.sampleRate);
  const data = rip.getChannelData(0);
  let fibre = 0;
  for (let i = 0; i < data.length; i++) {
    if (Math.random() < 95 / c.sampleRate) fibre = Math.random();
    fibre *= Math.exp(-180 / c.sampleRate);
    data[i] =
      (Math.random() * 2 - 1) * (0.06 + fibre * 0.55) * Math.sin((Math.PI * i) / data.length);
  }
  for (let i = 0; i < Math.min(tier, 3); i++) {
    const at = start + 0.56 + i * 0.14;
    const noise = c.createBufferSource();
    const band = c.createBiquadFilter();
    noise.buffer = rip;
    noise.playbackRate.value = 1 + i * 0.14;
    band.type = 'bandpass';
    band.Q.value = 0.8;
    band.frequency.setValueAtTime(4100, at);
    band.frequency.exponentialRampToValueAtTime(820, at + 0.24);
    noise.connect(band).connect(bus);
    noise.start(at);
  }
}

export function playCue(
  kind: Scene | Reaction | 'final',
  mix: Mix,
  options?: {
    id?: string;
    demo?: boolean;
    burst?: boolean;
    rebuy?: number;
    hold?: (ms: number) => void;
  },
) {
  const c = getCtx();
  if (!c) return;
  const controller = new AbortController();
  const bus = c.createGain();
  bus.connect(c.destination);
  const start = c.currentTime;
  const tier = rebuyTier(options?.rebuy ?? 1);
  if (mix.music && kind === 'rebuy') ripPaper(c, bus, start, tier);
  function play(data: AudioBuffer, volume: number, delay = 0) {
    if (controller.signal.aborted) return;
    const src = c!.createBufferSource(),
      gain = c!.createGain();
    src.buffer = data;
    gain.gain.value = volume;
    src.connect(gain).connect(bus);
    const at = Math.max(c!.currentTime, start + delay);
    src.start(at);
    if (options?.hold) options.hold(Math.ceil(1000 * (at - start + data.duration + 0.28)));
  }
  // Short pitched droplets. The same bus fades them out on skip or mute.
  if (mix.music && (kind === 'bubble' || kind === 'burst' || options?.burst)) {
    const bursting = kind !== 'bubble';
    for (const [i, delay] of (bursting
      ? [0.43, 0.49, 0.54, 0.62, 0.76]
      : [0.05, 0.18, 0.31, 2.75, 2.93, 4.2]
    ).entries()) {
      const note = c.createOscillator();
      const gain = c.createGain();
      const at = start + delay;
      const pitch = (bursting ? 120 : 320) * 1.32 ** (i % 5);
      note.frequency.setValueAtTime(pitch, at);
      note.frequency.exponentialRampToValueAtTime(pitch * 3, at + 0.085);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(bursting && !i ? 0.23 : 0.058, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
      note.connect(gain).connect(bus);
      note.start(at);
      note.stop(at + 0.15);
    }
  }
  const scene = kind in beds;
  if (mix.music && scene)
    void clip(c, beds[kind as keyof typeof beds])
      .then((data) => play(data, mix.voice ? 0.26 : 0.57))
      .catch(() => {});
  if (mix.voice && !['addon', 'burst', 'final', 'freeze'].includes(kind)) {
    const generic =
      options?.demo && kind === 'ko'
        ? 'demo'
        : kind === 'rebuy' && tier > 1
          ? 'rebuy' + tier
          : kind;
    const read = async () => {
      if (
        mix.personal &&
        !options?.demo &&
        ['ko', 'champ', 'three', 'duel', 'rebuy'].includes(kind)
      ) {
        const deadline = new AbortController();
        const timeout = setTimeout(() => deadline.abort(), kind === 'rebuy' ? 2800 : 4600);
        controller.signal.addEventListener('abort', () => deadline.abort(), { once: true });
        try {
          const r = await fetch('/api/voice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kind, id: options?.id }),
            signal: deadline.signal,
          });
          if (r.ok) return await c.decodeAudioData(await r.arrayBuffer());
        } catch {
          /* Use the recorded call if the network or provider is unavailable. */
        } finally {
          clearTimeout(timeout);
        }
      }
      return clip(c, generic);
    };
    void read()
      .then((data) => play(data, 0.94, kind === 'rebuy' ? 0.79 : scene ? 0.43 : 0))
      .catch(() => {});
  }
  return () => {
    controller.abort();
    bus.gain.setTargetAtTime(0, c.currentTime, 0.025);
    setTimeout(() => bus.disconnect(), 130);
  };
}
