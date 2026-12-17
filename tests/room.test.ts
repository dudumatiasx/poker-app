import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, advance, createRoom, present, RuleError } from '../server/room';
import { command, type Command } from '../src/types';
import { summary, prizeSplit } from '../src/utils/game';

function fixture() {
  const room = createRoom();
  let now = 1000;
  const act = (user: string, a: Command) => apply(room, user, user === 'host', command.parse(a), now++);
  const host = (a: Command) => act('host', a);
  const approve = () => host({ type: 'decide', id: room.queue[0].id, accept: true });
  const join = (name: string) => {
    act(name, { type: 'join', name });
    approve();
    return room.links[name];
  };
  return { room, act, host, approve, join };
}

test('inscrição e aprovação únicas, autorização e privacidade', () => {
  const { room, act, approve, host } = fixture();
  assert.deepEqual(room.state.players, []);
  assert.equal(present(room, 'a', false, '', 1).state, undefined);
  act('a', { type: 'join', name: 'João' });
  const id = room.queue[0].id;
  assert.equal(summary(room.state).pool, 0);
  assert.throws(() => act('b', { type: 'join', name: 'joao' }), RuleError);
  assert.throws(() => act('b', { type: 'cancel', id }), RuleError);
  assert.throws(() => act('a', { type: 'decide', id, accept: true }), RuleError);
  approve();
  assert.throws(() => host({ type: 'decide', id, accept: true }), RuleError);
  assert.throws(() => act('a', { type: 'clock', op: 'start' }), RuleError);
  assert.throws(() => act('a', { type: 'join', name: 'outro' }), RuleError);
  assert.equal(summary(room.state).pool, 50);
  host({ type: 'player', id: room.links.a, op: 'paid' });
  const b = present(room, 'b', false, room.code, 1);
  assert.deepEqual(b.history, []);
  assert.deepEqual(b.state?.players, []);
  assert.deepEqual(b.linked, []);
});

test('rebuys, add-on, pagamento parcial, bloqueio e eliminação', () => {
  const { room, act, host, approve, join } = fixture();
  const id = join('a');
  join('b');
  host({ type: 'player', id, op: 'paid' });
  assert.equal(present(room, 'b', false, '', 1).state?.players[0].paid, undefined);
  act('a', { type: 'request', item: 'rebuys25' });
  assert.throws(() => act('a', { type: 'request', item: 'rebuys50' }));
  assert.throws(() => host({ type: 'buy', id, item: 'rebuys25' }));
  assert.equal(summary(room.state).pool, 100);
  approve();
  act('a', { type: 'request', item: 'addon' });
  approve();
  assert.throws(() => act('a', { type: 'request', item: 'addon' }));
  act('a', { type: 'request', item: 'rebuys25' });
  host({ type: 'toggle', field: 'rebuys' });
  assert.equal(room.queue.length, 0);
  assert.throws(() => act('b', { type: 'request', item: 'rebuys25' }));
  host({ type: 'player', id, op: 'eliminate' });
  const { pool, paid, average, active, ranking } = summary(room.state);
  assert.deepEqual([pool, paid, average, active, ranking[1].id], [175, 50, 10500, 1, id]);
  assert.throws(() => act('a', { type: 'request', item: 'rebuys50' }));
  host({ type: 'player', id, op: 'restore' });
  assert.equal(summary(room.state).active, 2);
});

test('relógio recupera níveis e intervalos e para no último', () => {
  const { room, host } = fixture();
  host({ type: 'clock', op: 'start' });
  const restored = JSON.parse(JSON.stringify(room));
  advance(restored, 1000 + 190 * 60000 + 500);
  assert.equal(restored.state.currentLevel, 10);
  assert.equal(restored.state.timer.endsAt, 1000 + 210 * 60000);
  advance(restored, 1000 + 360 * 60000);
  assert.equal(restored.state.currentLevel, 17);
  assert.deepEqual(restored.state.timer, { endsAt: null, remainingMs: 0 });
});

test('encerramento e novo torneio preservam o arquivo e invalidam celulares', () => {
  const { room, host, join, act } = fixture();
  join('a');
  const code = room.code;
  host({ type: 'toggle', field: 'finished' });
  assert.throws(() => act('a', { type: 'request', item: 'addon' }));
  host({ type: 'new', settings: room.state, reuseStructure: true });
  assert.equal(room.archives[0].state.players.length, 1);
  assert.notEqual(room.code, code);
  assert.equal(present(room, 'a', false, code, 1).role, 'outside');
  assert.deepEqual(room.state.players, []);
});

test('validação rejeita valores inválidos, entradas vazias e premiação incompleta', () => {
  for (const a of [
    { type: 'join', name: ' ' },
    { type: 'structure', levels: [] },
    { type: 'split', percentages: [20, 20] },
    { type: 'clock', op: 'stop' },
    { type: 'goto', index: -1 },
  ])
    assert.equal(command.safeParse(a).success, false);
});

test('recuperação depende de aprovação e transfere só o acesso, sem outro buy-in', () => {
  const { room, join, act, host, approve } = fixture();
  const id = join('antigo');
  host({ type: 'toggle', field: 'registration' });
  act('novo', { type: 'join', name: 'Antigo', recover: true });
  assert.ok(room.queue[0].pin);
  assert.equal(room.links.novo, undefined);
  assert.equal(room.links.antigo, id);
  approve();
  assert.equal(room.links.novo, id);
  assert.equal(room.links.antigo, undefined);
  assert.equal(summary(room.state).pool, 50);
});

test('lugares vagos e reabertura preservam 100% do prêmio', () => {
  const { room, join, host } = fixture();
  join('Alice');
  join('Bob');
  host({ type: 'toggle', field: 'finished' });
  assert.deepEqual(prizeSplit(room.state), [70, 30]);
  host({ type: 'toggle', field: 'finished' });
  assert.deepEqual(prizeSplit(room.state), [50, 30, 20]);
});
