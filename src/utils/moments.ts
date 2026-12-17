import type { Player, TournamentState } from '../types';
import { summary } from './game';
import type { Scene } from './show';

export type Moment = { kind: Scene; id?: string; stamp?: number; demo?: boolean };
export const rebuys = (p: Player) => p.rebuys25 + p.rebuys50;

export function moments(before: TournamentState, s: TournamentState) {
  const result: Moment[] = [];
  const { ranking, active } = summary(s);
  const previous = summary(before).active;
  if (s.finished) {
    if (!before.finished && active === 1) result.push({ kind: 'champ', id: ranking[0].id });
    return result;
  }
  if (before.finished) return [];
  if (!before.startedAt && s.startedAt) result.push({ kind: 'start' });
  const level = s.blinds[s.currentLevel],
    old = before.blinds[before.currentLevel];
  if (before.currentLevel < s.currentLevel && level.kind !== old.kind)
    result.push({ kind: level.kind === 'break' ? 'pause' : 'back' });
  for (const p of ranking.slice().reverse()) {
    const was = before.players.find((o) => o.id === p.id);
    if (!was) continue;
    if (was.active && !p.active) result.push({ kind: 'ko', id: p.id, stamp: p.eliminatedAt });
    else if (p.active && rebuys(p) > rebuys(was))
      result.push({ kind: 'rebuy', id: p.id, stamp: rebuys(p) });
    else if (p.active && p.addon && !was.addon) result.push({ kind: 'addon', id: p.id });
  }
  const exit = previous > active && result.some((m) => m.kind === 'ko');
  if (exit && active === 3) result.push({ kind: 'three' });
  else if (exit && active === 2) result.push({ kind: 'duel' });
  else if ((exit || before.registration) && !s.registration && active === s.percentages.length + 1)
    result.push({ kind: 'bubble' });
  return result;
}

export function valid(m: Moment, s: TournamentState) {
  if (m.demo) return true;
  const p = s.players.find((p) => p.id === m.id);
  const active = s.players.filter((o) => o.active).length;
  if (s.finished) return m.kind === 'champ' && active === 1 && p?.active;
  switch (m.kind) {
    case 'ko':
      return p && !p.active && p.eliminatedAt === m.stamp;
    case 'three':
      return active === 3;
    case 'duel':
      return active === 2;
    case 'bubble':
      return !s.registration && active === s.percentages.length + 1;
    case 'rebuy':
      return p?.active && rebuys(p) === m.stamp;
    case 'addon':
      return p?.active && p.addon;
    case 'champ':
      return false;
    case 'start':
      return s.timer.endsAt !== null;
    case 'pause':
      return s.blinds[s.currentLevel].kind === 'break';
    case 'back':
      return s.blinds[s.currentLevel].kind === 'level';
  }
}
