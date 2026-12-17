import type { BlindLevel } from '../types';
import { defaultBlinds } from '../data/initial';

export const templates = [
  { name: 'Turbo', minutes: 10, count: 12, every: 6, pause: 5 },
  { name: 'Clássico', minutes: 20, count: 17, every: 9, pause: 10 },
  { name: 'Longo', minutes: 25, count: 20, every: 5, pause: 10 },
];
export type Plan = (typeof templates)[number] & { small: number };

const multiples = [
  ...defaultBlinds.filter((l) => l.kind === 'level').map((l) => l.smallBlind! / 25),
  240,
  320,
  400,
  480,
  600,
  800,
  1000,
];

export function schedule({ minutes, count, every, pause, small }: Plan) {
  const levels: BlindLevel[] = [];
  for (const [index, multiplier] of multiples.slice(0, count).entries()) {
    const n = index + 1;
    const sb = small * multiplier;
    levels.push({
      id: 'l' + n,
      kind: 'level',
      label: 'Nível ' + n,
      smallBlind: sb,
      bigBlind: sb * 2,
      durationMinutes: minutes,
    });
    if (every > 0 && n % every === 0 && n < count)
      levels.push({ id: 'pause' + n, kind: 'break', label: 'Intervalo', durationMinutes: pause });
  }
  return levels;
}

export function scheduleTime(levels: BlindLevel[]) {
  const minutes = levels.reduce((sum, l) => sum + l.durationMinutes, 0);
  const h = Math.floor(minutes / 60);
  return [h ? h + 'h' : '', minutes % 60 ? (minutes % 60) + 'min' : ''].filter(Boolean).join(' ');
}
