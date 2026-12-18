import { stack, summary } from './game';
import type { TournamentState } from '../types';

export const capacity = 9;
export type Table = (string | null)[];
export type Seating = {
  tables: Table[];
  estimated?: boolean;
  offsets?: number[];
  update: {
    version: number;
    kind: 'draw' | 'move' | 'final' | 'undo';
    moves: { id: string; from: number }[];
  };
};

export function tableSizes(count: number) {
  const n = Math.ceil(count / capacity);
  return Array.from({ length: n }, (_, i) => Math.floor(count / n) + Number(i < count % n));
}

export function seatOf(s: TournamentState, id: string) {
  const tables = s.seating?.tables;
  if (!tables) return;
  const index = tables.findIndex((table) => table.includes(id));
  if (index >= 0) return { table: index + 1, seat: tables[index].indexOf(id) + 1 };
}

export function seatLabel(s: TournamentState, id: string) {
  const spot = seatOf(s, id);
  if (!spot) return;
  const name = s.seating?.tables.length === 1 ? 'Mesa final' : 'Mesa ' + spot.table;
  return name + ' · Lugar ' + spot.seat;
}

export const occupied = (table: Table) => table.filter((id): id is string => id !== null);

// Knockouts leave their chips on the table. For transfers without a count,
// use the player's purchases as the amount carried to the destination.
export function tableChips(s: TournamentState) {
  const issued = summary(s).issued;
  const seating = s.seating;
  if (!seating || seating.tables.length === 1) return { totals: [issued], estimated: false };
  const base = seating.tables.map(() => 0);
  let unmatched = 0;
  for (const p of s.players) {
    const index = (p.active ? seatOf(s, p.id)?.table : p.outTable) ?? 0;
    if (index && index <= base.length) base[index - 1] += stack(s, p);
    else unmatched += stack(s, p);
  }
  // An eliminated player's old table may have closed during consolidation.
  const share = Math.floor(unmatched / base.length);
  const distributed = base.map((n, i) => n + share + Number(i < unmatched % base.length));
  const adjusted = distributed.map((n, i) => n + (seating.offsets?.[i] ?? 0));
  if (adjusted.some((n) => n < 0) || adjusted.reduce((a, b) => a + b, 0) !== issued)
    return { totals: distributed, estimated: true };
  return { totals: adjusted, estimated: seating.estimated ?? unmatched > 0 };
}
