import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, createRoom, RuleError } from '../server/room';
import { script, narrator } from '../server/narrator';
import { moments, valid } from '../src/utils/moments';
import type { Command } from '../src/types';

function table() {
  const room = createRoom();
  let time = 1;
  const host = (a: Command) => apply(room, 'host', true, a, ++time);
  for (const name of ['Ana [laughs]', 'Bia Lima', 'Caio', 'Davi', 'Eva']) host({ type: 'add', name });
  const { state: s } = room;
  const run = (a: Command) => {
    const old = structuredClone(s);
    host(a);
    return moments(old, s);
  };
  return { room, s, run, host };
}

test('TV reconhece abertura única, intervalo, volta, recompra e add-on', () => {
  const { s, run, host } = table();
  const kinds = (a: Command) => run(a).map((m) => m.kind);
  const id = s.players[0].id;
  assert.deepEqual(kinds({ type: 'clock', op: 'start' }), ['start']);
  host({ type: 'clock', op: 'pause' });
  assert.deepEqual(kinds({ type: 'clock', op: 'start' }), []);
  const index = s.blinds.findIndex((l) => l.kind === 'break');
  assert.deepEqual(kinds({ type: 'goto', index }), ['pause']);
  assert.deepEqual(kinds({ type: 'goto', index: index + 1 }), ['back']);
  assert.deepEqual(kinds({ type: 'buy', id, item: 'rebuys25' }), ['rebuy']);
  assert.deepEqual(kinds({ type: 'buy', id, item: 'addon' }), ['addon']);
  assert.deepEqual(moments(s, s), []);
});

test('TV respeita a ordem das quedas, cancela a cena ao desfazer e só premia após encerrar', () => {
  const { s, run, host } = table();
  const eliminate = (i: number) => run({ type: 'player', id: s.players[i].id, op: 'eliminate' });
  host({ type: 'toggle', field: 'registration' });
  assert.deepEqual(
    eliminate(4).map((m) => m.kind),
    ['ko', 'bubble'],
  );
  const events = eliminate(3);
  assert.deepEqual(
    events.map((m) => m.kind),
    ['ko', 'three'],
  );
  host({ type: 'player', id: s.players[3].id, op: 'restore' });
  assert.ok(events.every((m) => !valid(m, s)));
  eliminate(3);
  assert.deepEqual(
    eliminate(2).map((m) => m.kind),
    ['ko', 'duel'],
  );
  assert.deepEqual(
    eliminate(1).map((m) => m.kind),
    ['ko'],
  );
  assert.equal(script(s, { kind: 'champ' }), undefined);
  assert.deepEqual(
    run({ type: 'toggle', field: 'finished' }).map((m) => m.kind),
    ['champ'],
  );
  assert.match(script(s, { kind: 'champ' })!, /Ana/);
});

test('apenas o organizador bloqueia reações e o locutor só aceita eventos reais sem tags de jogadores', () => {
  const { s, room, host } = table();
  assert.throws(() => apply(room, 'a', false, { type: 'muteReactions', muted: true }, 20), RuleError);
  host({ type: 'muteReactions', muted: true });
  assert.equal(s.reactionsMuted, true);
  const id = s.players[0].id;
  assert.equal(script(s, { kind: 'three' }), undefined);
  assert.equal(script(s, { kind: 'ko', id }), undefined);
  assert.equal(script(s, { kind: 'rebuy', id }), undefined);
  host({ type: 'player', id, op: 'eliminate', by: s.players[1].id });
  const line = script(s, { kind: 'ko', id })!;
  assert.match(line, /Bia mandou Ana/);
  assert.doesNotMatch(line, /Lima/);
  assert.equal(line.match(/\[laughs\]/g)?.length, 1);
  assert.equal(script(s, { kind: 'ko', id, text: 'outro texto' }), undefined);
});

test('narrador usa o V4, agrupa pedidos simultâneos, limita o consumo e tolera chave ausente', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    calls++;
    const payload = JSON.parse(String(options.body));
    assert.equal(payload.model_id, 'eleven_v4');
    assert.equal(payload.language_code, 'pt');
    return new Response('voz', { headers: { 'Content-Type': 'audio/mpeg' } });
  });
  const speak = narrator('fake');
  assert.equal(await narrator(undefined)('a'), undefined);
  const replies = await Promise.all([speak('teste'), speak('teste')]);
  assert.equal(replies[0]?.toString(), 'voz');
  assert.deepEqual(replies[0], replies[1]);
  assert.equal(calls, 1);
  for (let i = 0; i < 11; i++) await speak('test' + i);
  assert.equal(await speak('outra'), undefined);
  assert.equal(calls, 12);
});
