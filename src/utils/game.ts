import type { BlindLevel, Item, Player, Settings, TournamentState } from '../types';
import { brl, chips } from './format';

export function products(s: Settings) {
  return {
    rebuys25: { label: 'Rebuy', price: s.rebuy25, stack: s.chipRebuy25 },
    rebuys50: { label: 'Rebuy', price: s.rebuy50, stack: s.chipRebuy50 },
    addon: { label: 'Add-on', price: s.addonPrice, stack: s.chipAddon },
  };
}
export function describe(s: Settings, item: Item) {
  const p = products(s)[item];
  return p.label + ' de ' + brl(p.price);
}
export function total(s: Settings, p: Player) {
  return (
    Number(p.boughtIn) * s.buyIn +
    p.rebuys25 * s.rebuy25 +
    p.rebuys50 * s.rebuy50 +
    Number(p.addon) * s.addonPrice
  );
}
export function stack(s: Settings, p: Player) {
  return (
    Number(p.boughtIn) * s.startingStack +
    p.rebuys25 * s.chipRebuy25 +
    p.rebuys50 * s.chipRebuy50 +
    Number(p.addon) * s.chipAddon
  );
}
export function summary(s: TournamentState) {
  const sum = (f: (p: Player) => number) => s.players.reduce((a, p) => a + f(p), 0);
  const active = sum((p) => +p.active);
  const pool = sum((p) => total(s, p));
  const issued = sum((p) => stack(s, p));
  const ranking = [...s.players].sort(
    (a, b) => (b.eliminatedAt ?? Infinity) - (a.eliminatedAt ?? Infinity),
  );
  return {
    active,
    pool,
    issued,
    average: active ? Math.round(issued / active) : 0,
    ranking,
    entries: sum((p) => +p.boughtIn),
    paid: sum((p) => p.paid ?? 0),
    small: sum((p) => p.rebuys25),
    big: sum((p) => p.rebuys50),
    addons: sum((p) => +p.addon),
  };
}
export function blinds(l?: BlindLevel) {
  return !l ? '—' : l.kind === 'break' ? 'Intervalo' : chips(l.smallBlind!) + ' / ' + chips(l.bigBlind!);
}
export function available(s: TournamentState, p: Player, item: Item) {
  return (
    !s.finished && p.active && (item === 'addon' ? s.addons && !p.addon : s.rebuys && p[item] < 999)
  );
}

// A short field can leave prize places empty. The host confirms this rule at close.
export function prizeSplit(s: TournamentState) {
  if (!s.finished || !s.players.length || s.players.length >= s.percentages.length) return s.percentages;
  const places = s.percentages.slice(0, s.players.length);
  places[0] += 100 - places.reduce((sum, v) => sum + v, 0);
  return places;
}
