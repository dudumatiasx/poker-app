import type { BlindLevel, Settings, TournamentState } from '../types';
import { summary } from './game';
import { chips } from './format';
import { capacity } from './tables';

export type ChipKit = { values: number[]; stock: number[]; orders: number[] };
export type Swap = { from: number; groups: number };
export const colors = ['Branca', 'Verde', 'Vermelha', 'Azul', 'Preta'];
export const packNames = ['Buy-in', 'Rebuy 1', 'Rebuy 2', 'Add-on'];
export const forecastFor = (players: number) => [players, players * 2, players * 3, players];
export const defaultKit: ChipKit = {
  values: [25, 100, 500, 1000, 5000],
  stock: [100, 100, 100, 100, 100],
  orders: forecastFor(12),
};
export function kitFor(s: TournamentState) {
  // Auto-size while organizing. Once the clock or a physical count starts,
  // keep the agreed packets so late arrivals don't rewrite earlier payouts.
  return (
    s.kit ??
    (s.startedAt === undefined && s.players.length > defaultKit.orders[0]
      ? { ...defaultKit, orders: forecastFor(s.players.length) }
      : defaultKit)
  );
}
export const sum = (items: number[]) => items.reduce((a, b) => a + b, 0);
export const amounts = (s: Settings) => [s.startingStack, s.chipRebuy25, s.chipRebuy50, s.chipAddon];
export function issuedPacks(s: TournamentState) {
  const { entries, small, big, addons } = summary(s);
  return [entries, small, big, addons];
}
export const usage = (packs: number[][], orders: number[]) =>
  colors.map((_, i) => sum(packs.map((pack, j) => pack[i] * orders[j])));
export const describePack = (pack: number[], kit: ChipKit) =>
  pack
    .map((n, i) => (n ? n + ' × ' + chips(kit.values[i]) : ''))
    .filter(Boolean)
    .join(' + ');

// Every adjacent denomination converts exactly, so taking the largest available
// chips first also leaves the most change for the second blind.
export function blindPair(l: BlindLevel, kit: ChipKit, first = 0) {
  if (!l.bigBlind || !l.smallBlind || l.smallBlind > l.bigBlind) return null;
  const tables = Math.max(1, Math.ceil(kit.orders[0] / capacity));
  const left = kit.stock.map((n) => Math.floor(n / tables));
  function make(target: number) {
    const pack = left.map(() => 0);
    for (let i = left.length - 1; i >= first; i--) {
      const take = Math.min(left[i], Math.floor(target / kit.values[i]));
      pack[i] = take;
      left[i] -= take;
      target -= take * kit.values[i];
    }
    return target === 0 ? pack : null;
  }
  const big = make(l.bigBlind!);
  const small = make(l.smallBlind!);
  return small && big ? { small, big } : null;
}

export function blindError(levels: BlindLevel[], kit: ChipKit) {
  const bad = levels.find((l) => l.kind === 'level' && !blindPair(l, kit));
  if (bad)
    return (
      bad.label +
      ' · Não dá para montar ' +
      chips(bad.smallBlind!) +
      ' / ' +
      chips(bad.bigBlind!) +
      ' em todas as mesas com este kit. Ajuste os blinds ou as fichas.'
    );
}

// Only retire a denomination if BOTH blinds can be paid without it in every
// subsequent level. A break directly before that level is a good swap window.
export function colorUps(s: TournamentState, kit: ChipKit) {
  return kit.values.slice(0, -1).map((_, from) => {
    let last = -1;
    s.blinds.forEach((l, i) => {
      if (l.kind === 'level' && !blindPair(l, kit, from + 1)) last = i;
    });
    const earliest = s.blinds.findIndex((l, i) => i > last && l.kind === 'level');
    // If a break is only one level away, use it instead of interrupting play.
    const index =
      earliest >= 0 &&
      s.blinds[earliest + 1]?.kind === 'break' &&
      s.blinds[earliest + 2]?.kind === 'level'
        ? earliest + 2
        : earliest;
    const next = kit.values[from + 1];
    const blocked = [s.registration, s.rebuys, s.rebuys, s.addons].some(
      (open, i) => open && amounts(s)[i] % next !== 0,
    );
    return {
      from,
      ratio: next / kit.values[from],
      index,
      blocked,
      due:
        index >= 0 &&
        !blocked &&
        s.currentLevel >= (s.blinds[index - 1]?.kind === 'break' ? index - 1 : index),
    };
  });
}
export function afterSwaps(kit: ChipKit, pieces: number[], swaps: Swap[]) {
  const used = pieces.slice();
  for (const { from, groups } of swaps) {
    used[from] -= groups * (kit.values[from + 1] / kit.values[from]);
    used[from + 1] += groups;
  }
  return used;
}

// Free space in the bank first, then replace whole groups of the retiring color.
export function retirement(kit: ChipKit, used: number[], from: number) {
  const swaps: Swap[] = [];
  const ratio = (i: number) => kit.values[i + 1] / kit.values[i];
  function exchange(i: number, groups: number): boolean {
    if (i >= kit.values.length - 1 || groups * ratio(i) > used[i]) return false;
    const shortage = groups - (kit.stock[i + 1] - used[i + 1]);
    if (shortage > 0 && !exchange(i + 1, Math.ceil(shortage / ratio(i + 1)))) return false;
    swaps.push({ from: i, groups });
    return true;
  }
  const groups = Math.floor(used[from] / ratio(from));
  return groups > 0 && exchange(from, groups) ? swaps : [];
}
export const describeSwap = (kit: ChipKit, { from, groups }: Swap) =>
  (groups * kit.values[from + 1]) / kit.values[from] +
  ' × ' +
  chips(kit.values[from]) +
  ' → ' +
  groups +
  ' × ' +
  chips(kit.values[from + 1]);

// Recycle lower chips by exchanging equal value with big stacks between hands.
// The original buy-ins must fit all at once, before any exchanges happen.
function reserve(kit: ChipKit, packs: number[][], delta?: number[]) {
  const { values, stock, orders } = kit;
  const used = usage(packs, orders).map((n, i) => n + (delta?.[i] ?? 0));
  const swaps: Swap[] = [];
  for (let i = 0; i < values.length; i++) {
    if (used[i] <= stock[i]) continue;
    if (i === values.length - 1) return;
    const ratio = values[i + 1] / values[i];
    const largest = Math.max(...packs.slice(1).map((p) => p[i]));
    if (stock[i] < ratio + largest) return;
    const float = Math.min(2 * ratio, stock[i] - ratio - largest);
    const groups = Math.ceil((used[i] - stock[i] + float) / ratio);
    used[i] -= groups * ratio;
    used[i + 1] += groups;
    swaps.push({ from: i, groups });
  }
  return { used, swaps };
}

export function planKit(s: Settings, kit: ChipKit) {
  const { values, stock, orders } = kit;
  const goals = amounts(s);
  const total = sum(stock.map((n, i) => n * values[i]));
  const required = sum(goals.map((n, i) => n * orders[i]));
  const failure = (error: string) => ({ error, total, required, packs: null });
  if (
    values.some(
      (v, i) =>
        v < 1 ||
        v > 1e6 ||
        !Number.isInteger(v) ||
        (i > 0 && (v <= values[i - 1] || v % values[i - 1] !== 0)),
    )
  )
    return failure(
      'Use valores crescentes. Cada cor precisa ser múltipla da anterior para dar troco exato.',
    );
  if (
    !orders[0] ||
    orders[0] > 100 ||
    orders[3] > orders[0] ||
    [...orders, ...stock].some((n) => n < 0 || n > 10000 || !Number.isInteger(n))
  )
    return failure(
      'Use de 1 a 100 entradas, no máximo um add-on por pessoa e quantidades inteiras de 0 a 10.000.',
    );
  if (required > total)
    return failure('Faltam ' + chips(required - total) + ' pontos para essa previsão.');
  const packs = goals.map(() => stock.map(() => 0));
  const preferred = [
    [8, 8, 4, 2, 0],
    [0, 0, 1, 2, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
  ];
  let budget = 35000;
  function search(row: number, k: number, amount: number): ReturnType<typeof reserve> {
    if (row === goals.length) return reserve(kit, packs);
    if (amount === 0) return search(row + 1, 0, goals[row + 1]);
    if (k === values.length || amount % values[k] !== 0 || budget <= 0) return;
    const copies = row === 0 ? orders[0] : 1;
    const max = Math.min(Math.floor(amount / values[k]), Math.floor(stock[k] / copies));
    const ideal = Math.min(max, preferred[row][k]);
    for (let d = 0; d <= Math.max(max - ideal, ideal); d++) {
      for (const n of d ? [ideal - d, ideal + d] : [ideal]) {
        if (n < 0 || n > max || (row === 0 && k === 0 && !n)) continue;
        if (--budget <= 0) return;
        packs[row][k] = n;
        const result = search(row, k + 1, amount - n * values[k]);
        if (result) return result;
        packs[row][k] = 0;
      }
    }
  }
  const result = search(0, 0, goals[0]);
  if (!result)
    return failure(
      'Sem divisão exata em pacotes iguais. Confira os stacks, as quantidades e os valores das cores.',
    );
  return { total, required, packs, error: null, ...result };
}

export function issuedPieces(s: TournamentState, packs: number[][]) {
  return usage(packs, issuedPacks(s)).map((n, i) => n + (s.pieceDelta?.[i] ?? 0));
}

export function remainingReserve(s: TournamentState, packs: number[][]) {
  const kit = kitFor(s);
  const orders = issuedPacks(s).map((n, i) => Math.max(n, kit.orders[i]));
  const result = reserve({ ...kit, orders }, packs, s.pieceDelta);
  if (result && result.used.every((n) => n >= 0))
    return { ...result, required: sum(amounts(s).map((n, i) => n * orders[i])) };
}

export function exchangeReminder(s: TournamentState) {
  if (s.finished || !s.players.length) return;
  const kit = kitFor(s);
  const targets = colorUps(s, kit).filter((stage) => stage.due);
  if (!targets.length) return;
  const packs = planKit(s, kit).packs;
  if (!packs) return;
  const used = issuedPieces(s, packs);
  const target = targets.find(
    (stage) => used[stage.from] >= stage.ratio && retirement(kit, used, stage.from).length,
  );
  if (target)
    return (
      target.ratio +
      ' × ' +
      chips(kit.values[target.from]) +
      ' → 1 × ' +
      chips(kit.values[target.from + 1])
    );
}

export const bb = (points: number, big: number) =>
  (points / big).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' BB';

// Keep enough change to post a simultaneous SB and BB at each table.
// Change can always be consolidated later. Never create chips to round a blind.
export function validatePieces(s: TournamentState, used: number[]) {
  const kit = kitFor(s);
  if (used.some((n, i) => n < 0 || n > kit.stock[i] || !Number.isInteger(n)))
    return 'Confira os limites por cor.';
  if (sum(used.map((n, i) => n * kit.values[i])) !== summary(s).issued)
    return 'A troca precisa manter o valor total em jogo.';
  const activeTables = s.seating?.tables.length ?? Math.max(1, Math.ceil(summary(s).active / capacity));
  const future = s.blinds.slice(s.currentLevel).filter((l) => l.kind === 'level');
  const first = used.findIndex((qty) => qty > 0);
  if (first < 0) return;
  // Protect the change currently on the tables. Larger chips for later levels
  // can still be exchanged at the bank, but don't bring a retired color back.
  for (const [i, level] of future.entries()) {
    const stock =
      i === 0 && summary(s).issued >= (level.smallBlind! + level.bigBlind!) * activeTables
        ? used
        : kit.stock;
    if (!blindPair(level, { ...kit, orders: [activeTables * capacity], stock }, first))
      return (
        'Reserve troco para ' +
        level.label +
        ' (' +
        chips(level.smallBlind!) +
        ' / ' +
        chips(level.bigBlind!) +
        ').'
      );
  }
  if (first > 0 && colorUps(s, kit)[first - 1].blocked) return 'Mantenha troco para as compras abertas.';
}

function buildKit(levels: BlindLevel[], orders: number[], stock: number[]) {
  const first = levels.find((l) => l.kind === 'level')!;
  const unit = first.smallBlind!;
  const full = first.bigBlind! * 100;
  const stacks = { startingStack: full, chipRebuy25: full / 2, chipRebuy50: full, chipAddon: full };
  const kit = { values: [1, 4, 20, 40, 200].map((n) => n * unit), stock, orders };
  return { kit, stacks };
}

export function autoSetup(s: TournamentState, levels: BlindLevel[], orders: number[]) {
  const { kit, stacks } = buildKit(levels, orders, kitFor(s).stock);
  const planned = planKit({ ...s, ...stacks }, kit);
  const error =
    orders[0] < s.players.length
      ? 'Considere todos os inscritos.'
      : issuedPacks(s).some((n, i) => n > orders[i])
        ? 'Inclua as compras já confirmadas.'
        : stacks.startingStack > 1e6
          ? 'Reduza o blind inicial.'
          : planned.error || blindError(levels, kit);
  return { kit, stacks, planned, error };
}
