import jpeg from 'jpeg-js';
import { schedule, scheduleTime, templates } from '../src/utils/blinds';
import { balance, prizes } from '../src/utils/game';
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, advance, createRoom, migrateRegistrations, present, RuleError } from '../server/room';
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
    return room.links[name];
  };
  return { room, act, host, approve, join };
}

test('entrada imediata, buy-in único, autorização e privacidade', () => {
  const { room, act, host } = fixture();
  assert.deepEqual(room.state.players, []);
  assert.equal(present(room, 'a', false, '', 1).state, undefined);
  act('a', { type: 'join', name: 'João' });
  assert.equal(room.queue.length, 0);
  assert.equal(room.state.players.length, 1);
  assert.equal(summary(room.state).pool, 50);
  assert.equal(summary(room.state).paid, 0);
  assert.equal(present(room, 'a', false, room.code, 1).role, 'player');
  assert.throws(() => act('b', { type: 'join', name: 'joao' }), RuleError);
  host({ type: 'toggle', field: 'registration' });
  assert.throws(() => act('b', { type: 'join', name: 'Bruno' }), /Inscrições fechadas/);
  host({ type: 'toggle', field: 'registration' });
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
  const ticket = room.queue[0].id;
  assert.throws(() => act('b', { type: 'cancel', id: ticket }), RuleError);
  assert.throws(() => act('a', { type: 'decide', id: ticket, accept: true }), RuleError);
  assert.throws(() => act('a', { type: 'request', item: 'rebuys50' }));
  assert.throws(() => host({ type: 'buy', id, item: 'rebuys25' }));
  assert.equal(summary(room.state).pool, 100);
  approve();
  assert.throws(() => host({ type: 'decide', id: ticket, accept: true }), RuleError);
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

test('novo torneio renova o limite de avatares e respeita a escolha do organizador', () => {
  const { room, host } = fixture();
  room.portraitUsage = { a: 2 };
  host({ type: 'setPortraits', enabled: false });
  host({ type: 'new', settings: room.state, reuseStructure: false });
  assert.equal(room.state.portraitsOff, true);
  assert.deepEqual(room.portraitUsage, {});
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

test('buy-in com centavos atualiza saldos sem apagar pagamentos e distribui todos os centavos', () => {
  const { room, join, host } = fixture();
  const id = join('Ana');
  host({ type: 'player', id, op: 'paid' });
  host({ type: 'configure', settings: { ...room.state, buyIn: 37.51, rebuy25: 12.49 } });
  assert.equal(balance(room.state, room.state.players[0]), -12.49);
  host({ type: 'buy', id, item: 'rebuys25' });
  assert.equal(balance(room.state, room.state.players[0]), 0);
  assert.deepEqual(prizes(37.51, [50, 30, 20]), [18.76, 11.25, 7.5]);
  assert.equal(
    command.safeParse({ type: 'configure', settings: { ...room.state, buyIn: 0.001 } }).success,
    false,
  );
});

test('modelo de blinds alterna pausas e mantém o relógio em edições de níveis futuros', () => {
  const { room, host } = fixture();
  const levels = schedule({ ...templates[0], small: 50, count: 8, every: 3 });
  assert.equal(scheduleTime(levels), '1h 30min');
  assert.equal(levels[3].kind, 'break');
  assert.equal(levels[7].kind, 'break');
  assert.equal(levels[0].bigBlind, 100);
  host({ type: 'goto', index: 4 });
  host({ type: 'structure', levels, restart: true });
  assert.equal(room.state.currentLevel, 0);
  assert.equal(room.state.timer.remainingMs, 600000);
  host({ type: 'clock', op: 'start' });
  const end = room.state.timer.endsAt;
  host({ type: 'structure', levels: levels.slice(0, -1) });
  assert.equal(room.state.timer.endsAt, end);
});

test('só o dono altera a foto e as miniaturas saem da sala ao remover ou arquivar o jogador', () => {
  const { room, host, join, act } = fixture();
  const photo =
    'data:image/jpeg;base64,' +
    jpeg
      .encode({ width: 160, height: 160, data: Buffer.alloc(160 * 160 * 4, 140) })
      .data.toString('base64');
  join('Ana');
  assert.throws(() => act('Leo', { type: 'photo', photo }));
  assert.throws(() =>
    act('Leo', { type: 'join', name: 'Leo', photo: 'data:image/jpeg;base64,aGVsbG8=' }),
  );
  act('Leo', { type: 'join', name: 'Leo', photo });
  const photoId = room.state.players[1].photoId;
  assert.ok(photoId);
  assert.equal(room.queue.length, 0);
  assert.equal(present(room, 'Ana', false, '', 1).state?.players[1].photoId, photoId);
  act('Ana', { type: 'photo', photo: null });
  assert.equal(room.state.players[1].photoId, photoId);
  act('Leo', { type: 'photo', photo });
  assert.ok(!room.photos?.[photoId]);
  assert.equal(Object.keys(room.photos!).length, 1);
  host({ type: 'new', settings: room.state, reuseStructure: true });
  assert.deepEqual(room.photos, {});
  assert.equal(room.archives[0].state.players[1].photoId, undefined);
});

test('inscrições antigas entram uma única vez sem aprovar pedidos de fichas', () => {
  const { room, act, join } = fixture();
  join('Bia');
  act('Bia', { type: 'request', item: 'addon' });
  const old = JSON.parse(JSON.stringify(room));
  old.queue.push({ id: 'old', owner: 'Leo', name: 'Leo' });
  assert.equal(migrateRegistrations(old, 5000), true);
  assert.equal(migrateRegistrations(old, 5001), false);
  assert.equal(old.queue.length, 1);
  assert.equal(old.queue[0].item, 'addon');
  assert.equal(summary(old.state).pool, 100);
  assert.equal(old.links.Leo, old.state.players[1].id);
});

test('eliminações só contam para um adversário ativo e podem ser desfeitas', () => {
  const { room, host, join, act } = fixture();
  const a = join('Ana'),
    b = join('Bia'),
    c = join('Caio');
  const eliminate = (id: string, by: string) => host({ type: 'player', id, by, op: 'eliminate' });
  assert.throws(() => eliminate(b, b), RuleError);
  assert.throws(() => act('Ana', { type: 'player', id: b, by: a, op: 'eliminate' }), RuleError);
  eliminate(b, a);
  assert.throws(() => eliminate(c, b), RuleError);
  eliminate(c, a);
  const stats = summary(room.state);
  assert.equal(stats.knockouts.get(a), 2);
  assert.deepEqual(
    stats.ranking.map((p) => p.id),
    [a, c, b],
  );
  host({ type: 'player', id: c, op: 'restore' });
  assert.equal(summary(room.state).knockouts.get(a), 1);
  assert.equal(room.state.players[2].knockedOutBy, undefined);
  host({ type: 'player', id: a, op: 'remove' });
  assert.equal(summary(room.state).knockouts.size, 0);
  assert.equal(room.state.players.find((p) => p.id === b)?.active, false);
});

test('ajustes de um minuto preservam o estado do relógio e exigem organizador', () => {
  const { room, host, act, join } = fixture();
  join('Bia');
  const s = room.state;
  assert.throws(() => act('Bia', { type: 'adjust', minutes: 1 }), RuleError);
  const initial = s.timer.remainingMs;
  host({ type: 'adjust', minutes: -1 });
  assert.equal(s.timer.endsAt, null);
  assert.equal(s.timer.remainingMs, initial - 60000);
  host({ type: 'clock', op: 'start' });
  const deadline = s.timer.endsAt!;
  host({ type: 'adjust', minutes: 1 });
  assert.equal(s.timer.endsAt, deadline + 60000);
  host({ type: 'clock', op: 'pause' });
  s.timer.remainingMs = 60000;
  assert.throws(() => host({ type: 'adjust', minutes: -1 }), RuleError);
  s.timer.remainingMs = 180 * 60000;
  assert.throws(() => host({ type: 'adjust', minutes: 1 }), RuleError);
  assert.equal(command.safeParse({ type: 'adjust', minutes: 5 }).success, false);
});

test('Pix fica restrito à sala e só o organizador pode mudar ou remover a chave', () => {
  const { room, act, host, join } = fixture();
  const key = 'mesa+sexta@example.com';
  const pix = (user: string, code = '') => present(room, user, user === 'host', code, 1).pixKey;
  const source = { roomCode: room.code, previous: null };
  host({ type: 'setPix', ...source, key: '  ' + key + '  ' });
  assert.throws(() => host({ type: 'setPix', ...source, key: null }), /chave mudou/);
  assert.equal(pix('host'), key);
  assert.equal(pix('visitante'), undefined);
  assert.equal(pix('visitante', room.code), key);
  join('Bia');
  host({ type: 'toggle', field: 'registration' });
  assert.equal(pix('visitante', room.code), undefined);
  assert.equal(pix('Bia'), key);
  assert.throws(
    () => act('Bia', { type: 'setPix', roomCode: room.code, previous: key, key: 'x@example.com' }),
    RuleError,
  );
  host({ type: 'setPix', roomCode: room.code, previous: key, key: null });
  assert.equal(pix('Bia'), undefined);
  host({ type: 'setPix', ...source, key });
  host({ type: 'new', settings: room.state, reuseStructure: true });
  assert.equal(pix('host'), undefined);
  assert.equal(JSON.stringify(room).includes(key), false);
  assert.throws(() => host({ type: 'setPix', ...source, key }), /sala ou a chave mudou/);
  host({ type: 'new', settings: room.state, reuseStructure: false, pixKey: key });
  assert.equal(pix('visitante', room.code), key);
});

test('formato da chave Pix é verificado também no servidor', () => {
  const accepts = (key: string) =>
    command.safeParse({ type: 'setPix', roomCode: 'ABC123', previous: null, key }).success;
  for (const k of [
    '01234567890',
    '00.000.000/0001-00',
    '+55 (11) 90000-0000',
    'mesa@example.com',
    '4b406421-25a8-46a2-ae16-0f482e381b75',
  ])
    assert.ok(accepts(k));
  for (const k of ['', '  ', '1234', 'mesa@', 'mail@example.com\nmais', 'a'.repeat(200)])
    assert.ok(!accepts(k));
});
