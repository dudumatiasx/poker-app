import { randomInt } from 'node:crypto';
import type { TournamentState } from '../src/types';
import { capacity, occupied, tableSizes, type Table, type Seating } from '../src/utils/tables';

function emptyTable(): Table {
  return Array(capacity).fill(null);
}

// Each player has the same chance of taking each occupied seat.
export function drawTables(ids: string[], version: number): Seating {
  const pool = ids.slice();
  const tables = tableSizes(ids.length).map((size) => {
    const table = emptyTable();
    for (let i = 0; i < size; i++) table[i] = pool.splice(randomInt(pool.length), 1)[0];
    return table;
  });
  return { tables, update: { kind: 'draw', version, moves: [] } };
}

function smallest(tables: Table[]) {
  return tables.reduce((a, b) => (occupied(a).length <= occupied(b).length ? a : b));
}

// Keep existing seat numbers. Open or close the highest-numbered table first.
function balance(previous: Table[], active: Set<string>) {
  const remaining = new Set(active);
  const count = Math.max(1, Math.ceil(active.size / capacity));
  const tables = Array.from(
    { length: count },
    (_, i) => previous[i]?.map((id) => (id && remaining.delete(id) ? id : null)) ?? emptyTable(),
  );
  for (const id of remaining) {
    const table = smallest(tables);
    table[table.indexOf(null)] = id;
  }
  while (true) {
    const small = smallest(tables);
    const large = tables.reduce((a, b) => (occupied(a).length >= occupied(b).length ? a : b));
    const candidates = occupied(large);
    if (candidates.length - occupied(small).length <= 1) break;
    const id = candidates[randomInt(candidates.length)];
    large[large.indexOf(id)] = null;
    small[small.indexOf(null)] = id;
  }
  return tables;
}

export function updateSeating(s: TournamentState, version: number, undo?: Seating) {
  const old = s.seating;
  const ids = s.players.filter((p) => p.active).map((p) => p.id);
  if (!old) {
    if (s.startedAt !== undefined && ids.length > capacity) s.seating = drawTables(ids, version);
    return;
  }
  const active = new Set(ids);
  const previous = old.tables.flatMap(occupied);
  if (previous.length === active.size && previous.every((id) => active.has(id))) return;
  const tables = undo?.tables ?? balance(old.tables, active);
  const moves = old.tables.flatMap((table, i) =>
    occupied(table)
      .filter((id) => active.has(id) && !tables[i]?.includes(id))
      .map((id) => ({ id, from: i + 1 })),
  );
  const final = tables.length === 1 && old.tables.length > 1;
  const kind = undo ? 'undo' : final ? 'final' : 'move';
  s.seating = {
    tables,
    estimated: undo ? undo.estimated : !final && (!!old.estimated || moves.length > 0),
    offsets: undo ? undo.offsets : tables.length === old.tables.length ? old.offsets : undefined,
    update: undo || moves.length || final ? { version, kind, moves } : old.update,
  };
}
