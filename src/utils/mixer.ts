import { getCtx } from './sound';
import type { Scene, Reaction } from './show';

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
const beds: Record<Scene, string> = {
  ko: 'trombone',
  start: 'baile',
  three: 'victory',
  duel: 'pulse',
  champ: 'victory',
  bubble: 'pulse',
  pause: 'baile',
  back: 'baile',
  rebuy: 'cash',
  addon: 'cash',
};

export type Mix = { music: boolean; voice: boolean; personal: boolean };
export function playCue(
  kind: Scene | Reaction,
  mix: Mix,
  options?: { id?: string; demo?: boolean; hold?: (ms: number) => void },
) {
  const c = getCtx();
  if (!c) return;
  const controller = new AbortController();
  const bus = c.createGain();
  bus.connect(c.destination);
  const start = c.currentTime;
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
  const scene = kind in beds;
  if (mix.music && scene)
    void clip(c, beds[kind as Scene])
      .then((data) => play(data, mix.voice ? 0.26 : 0.57))
      .catch(() => {});
  if (mix.voice && kind !== 'addon') {
    const generic = options?.demo && kind === 'ko' ? 'demo' : kind;
    const read = async () => {
      if (mix.personal && !options?.demo && ['ko', 'champ', 'three', 'duel', 'rebuy'].includes(kind)) {
        const deadline = new AbortController();
        const timeout = setTimeout(() => deadline.abort(), 4600);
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
      .then((data) => play(data, 0.94, scene ? 0.43 : 0))
      .catch(() => {});
  }
  return () => {
    controller.abort();
    bus.gain.setTargetAtTime(0, c.currentTime, 0.025);
    setTimeout(() => bus.disconnect(), 130);
  };
}
