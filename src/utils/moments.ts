import type { Player, TournamentState } from '../types';
import { summary } from './game';
import type { Scene } from './show';

export type SceneMoment = { kind: Scene; id?: string; stamp?: number; demo?: boolean; paid?: number };
export type Moment = SceneMoment | { kind: 'tables'; stamp: number; finalists?: number; demo?: boolean };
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
  const change = s.seating?.update;
  if (
    change &&
    change.version !== before.seating?.update.version &&
    (change.kind !== 'undo' || change.moves.length)
  ) {
    result.push({
      kind: 'tables',
      stamp: change.version,
      finalists: change.kind === 'final' ? active : undefined,
    });
  }
  if (before.rebuys && !s.rebuys && s.startedAt && active > 1) result.push({ kind: 'freeze' });
  const exit = previous > active && result.some((m) => m.kind === 'ko');
  const places = s.percentages.length;
  const onBubble = active === places + 1;
  const reachedBubble =
    exit || (before.registration && !s.registration && !s.players.some((p) => !p.active));
  const paid = exit && !s.registration && previous > places && active <= places ? places : undefined;
  if (reachedBubble && onBubble) {
    result.push({ kind: 'bubble', stamp: places });
  } else if (exit && (active === 3 || active === 2)) {
    result.push({ kind: active === 3 ? 'three' : 'duel', paid });
  } else if (paid && active > 1) {
    result.push({ kind: 'burst', paid, stamp: active });
  }
  return result;
}

export function valid(m: Moment, s: TournamentState) {
  if (m.demo) return true;
  if (m.kind === 'tables') {
    const change = s.seating?.update;
    return (
      !s.finished &&
      change?.version === m.stamp &&
      (m.finalists === undefined || m.finalists === s.players.filter((p) => p.active).length) &&
      (change.kind !== 'move' ||
        change.moves.some((move) => s.players.some((p) => p.id === move.id && p.active)))
    );
  }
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
      return active === s.percentages.length + 1 && m.stamp === s.percentages.length;
    case 'burst':
      return !s.registration && active > 1 && s.percentages.length === m.paid && active === m.stamp;
    case 'freeze':
      return !s.rebuys && active > 1;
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
