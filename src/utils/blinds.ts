import type { BlindLevel } from '../types';

export const templates = [
  { name: 'Turbo', minutes: 10, count: 12, every: 6, pause: 5 },
  { name: 'Clássico', minutes: 20, count: 17, every: 9, pause: 10 },
  { name: 'Longo', minutes: 25, count: 20, every: 5, pause: 10 },
  { name: 'Resenha', minutes: 15, count: 18, every: 6, pause: 10 },
];
export type Plan = (typeof templates)[number] & { small: number };

export const recommended = templates[3];
const multiples = [
  1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24, 32, 40, 60, 80, 120, 200, 240, 320, 400, 480, 600, 800, 1000,
];
const resenha = [
  1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 40, 60, 80, 120, 160, 200, 240, 320, 400, 600, 800, 1000, 1200, 1600,
];

// Leave roughly 12 BB per finalist at the end of the planned schedule,
// using the forecast in units of the opening big blind.
export function recommendedLevels([entries, half, full, addons]: number[]) {
  const totalBB = 100 * (entries + full + addons) + 50 * half;
  const index = resenha.findIndex((multiplier) => totalBB / multiplier <= 24);
  return index < 0 ? resenha.length : Math.max(7, index + 1);
}

export function schedule({ name, minutes, count, every, pause, small }: Plan) {
  const levels: BlindLevel[] = [];
  const progression = name === recommended.name ? resenha : multiples;
  for (const [index, multiplier] of progression.slice(0, count).entries()) {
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
