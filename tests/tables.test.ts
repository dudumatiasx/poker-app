import assert from 'node:assert/strict';
import test from 'node:test';
import { apply, createRoom, present, RuleError, type Room } from '../server/room';
import type { Command } from '../src/types';
import { capacity, occupied, seatOf, tableSizes } from '../src/utils/tables';
import { summary } from '../src/utils/game';

function tournament(n: number) {
  const room = createRoom();
  const host = (a: Command) => apply(room, 'host', true, a, room.revision * 100);
  const join = (name: string) => apply(room, name, false, { type: 'join', name }, room.revision * 100);
  const out = (id: string) => host({ type: 'player', op: 'eliminate', id });
  for (let i = 0; i < n; i++) join('Pessoa ' + i);
  return { room, host, join, out, s: room.state };
}

function verify({ state: s }: Room) {
  const active = s.players.filter((p) => p.active).map((p) => p.id);
  const tables = s.seating!.tables;
  assert.ok(tables.every((t) => t.length === capacity));
  assert.deepEqual(tables.flatMap(occupied).sort(), active.sort());
  const sizes = tables.map((t) => occupied(t).length);
  assert.deepEqual(
    sizes.sort((a, b) => b - a),
    active.length ? tableSizes(active.length) : [0],
  );
}

test('12, 13 e 19 jogadores, sorteio só pelo organizador e sem alterar o torneio', () => {
  for (const [n, sizes] of [
    [12, [6, 6]],
    [13, [7, 6]],
    [19, [7, 6, 6]],
  ] as const) {
    const { room, s, host } = tournament(n);
    const before = structuredClone(s);
    assert.throws(() => apply(room, 'Pessoa 1', false, { type: 'drawTables' }, 1), RuleError);
    host({ type: 'drawTables' });
    const { seating, ...rest } = s;
    assert.deepEqual(rest, before);
    assert.deepEqual(
      seating!.tables.map((t) => occupied(t).length),
      sizes,
    );
    assert.equal(present(room, 'visitor', false, room.code, 0).state!.seating, undefined);
    assert.deepEqual(present(room, 'Pessoa 1', false, room.code, 0).state!.seating, seating);
    host({ type: 'drawTables' });
    verify(room);
    host({ type: 'clock', op: 'start' });
    host({ type: 'clock', op: 'pause' });
    assert.throws(() => host({ type: 'drawTables' }), RuleError);
  }
});

test('de 6+6 para 6+5, 5+5 e mesa final, com desfazer exato e relógio único', () => {
  const { room, s, host, out } = tournament(12);
  host({ type: 'clock', op: 'start' });
  const timer = { ...s.timer };
  const initial = s.seating!.tables;
  const [first, second, third] = occupied(initial[1]);
  out(first);
  const sizes = () => s.seating!.tables.map((t) => occupied(t).length);
  assert.deepEqual(sizes(), [6, 5]);
  assert.deepEqual(s.seating!.tables[0], initial[0]);
  const previous = structuredClone(s.seating!.tables);
  out(second);
  assert.deepEqual(sizes(), [5, 5]);
  const moves = s.seating!.update.moves;
  assert.equal(moves.length, 1);
  assert.equal(moves[0].from, 1);
  assert.equal(seatOf(s, moves[0].id)?.table, 2);
  host({ type: 'player', op: 'restore', id: second });
  assert.deepEqual(s.seating!.tables, previous);
  out(second);
  const ten = structuredClone(s.seating!.tables);
  out(third);
  assert.deepEqual(sizes(), [9]);
  assert.equal(s.seating!.update.kind, 'final');
  const reloaded: Room = JSON.parse(JSON.stringify(room));
  apply(reloaded, 'host', true, { type: 'player', op: 'restore', id: third }, 9999);
  assert.deepEqual(reloaded.state.seating!.tables, ten);
  assert.equal(summary(s).pool, 600);
  assert.deepEqual(s.timer, timer);
  assert.equal(s.players.length, 12);
  assert.equal(s.registration, true);
});

test('entrada tardia, remoção, transferência e compra mantêm o lugar ou redistribuem o mínimo', () => {
  const { room, host, join, s } = tournament(9);
  assert.throws(() => host({ type: 'drawTables' }), RuleError);
  host({ type: 'clock', op: 'start' });
  assert.equal(room.state.seating, undefined);
  join('Último');
  verify(room);
  const before = structuredClone(s.seating);
  host({ type: 'add', name: 'Extra' });
  verify(room);
  for (const table of before!.tables) {
    for (const id of occupied(table))
      assert.equal(s.seating!.tables[before!.tables.indexOf(table)][table.indexOf(id)], id);
  }
  const extra = s.players.find((p) => p.name === 'Extra')!;
  host({ type: 'player', op: 'remove', id: extra.id });
  assert.deepEqual(s.seating!.tables, before!.tables);
  apply(room, 'outro', false, { type: 'join', name: 'Último', recover: true }, 1250);
  host({ type: 'decide', id: room.queue[0].id, accept: true });
  apply(room, 'outro', false, { type: 'request', item: 'rebuys25' }, 1350);
  host({ type: 'decide', id: room.queue[0].id, accept: true });
  assert.deepEqual(s.seating!.tables, before!.tables);
  host({
    type: 'new',
    settings: {
      name: 'Outra',
      buyIn: s.buyIn,
      startingStack: s.startingStack,
      chipAddon: s.chipAddon,
      chipRebuy25: s.chipRebuy25,
      chipRebuy50: s.chipRebuy50,
      addonPrice: s.addonPrice,
      rebuy25: s.rebuy25,
      rebuy50: s.rebuy50,
    },
    reuseStructure: true,
  });
  assert.equal(room.state.seating, undefined);
});

test('de 1 a 100 lugares e de volta, sem duplicados, sem lotar e com diferença máxima de um', () => {
  const { room, s, host, join, out } = tournament(0);
  host({ type: 'clock', op: 'start' });
  for (let i = 0; i < 100; i++) {
    join('Pessoa ' + i);
    if (i >= 9) verify(room);
  }
  for (const p of s.players) {
    out(p.id);
    verify(room);
  }
  for (const p of s.players) {
    host({ type: 'player', op: 'restore', id: p.id });
    verify(room);
  }
});
