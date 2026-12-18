import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, createRoom, RuleError } from '../server/room';
import { script, narrator } from '../server/narrator';
import { moments, valid } from '../src/utils/moments';
import { rebuyTier } from '../src/utils/show';
import type { Command } from '../src/types';

function table() {
  const room = createRoom();
  let time = 1;
  const host = (a: Command) => apply(room, 'host', true, a, ++time);
  for (const name of ['Ana [laughs]', 'Bia Lima', 'Caio', 'Davi', 'Eva'])
    host({ type: 'add', name });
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

test('rebuys somam os dois valores por jogador e escalam a narração, sem contar add-on', () => {
  const { s, run } = table();
  const [ana, bia] = s.players;
  const line = (id: string) => script(s, { kind: 'rebuy', id });
  const lines = [
    /perder mais dinheiro/,
    /rasgando dinheiro/,
    /estourou o limite/,
    /Dinheiro infinito/,
    /chave do Pix/,
    /patrocinar/,
  ];
  const first = run({ type: 'buy', id: bia.id, item: 'rebuys50' })[0];
  run({ type: 'buy', id: ana.id, item: 'addon' });
  assert.equal(line(ana.id), undefined);
  for (const [i, pattern] of lines.entries()) {
    const [event] = run({ type: 'buy', id: ana.id, item: i % 2 ? 'rebuys50' : 'rebuys25' });
    assert.equal(event.kind, 'rebuy');
    assert.equal(event.stamp, i + 1);
    assert.equal(rebuyTier(event.stamp!), Math.min(i + 1, 4));
    assert.ok(valid(event, s));
    assert.match(line(ana.id)!, pattern);
    assert.match(line(ana.id)!, /Ana/);
    assert.doesNotMatch(line(ana.id)!, /Ana \[laughs\]/);
  }
  assert.match(line(bia.id)!, /perder mais dinheiro/);
  assert.ok(valid(first, s));
  run({ type: 'buy', id: bia.id, item: 'rebuys25' });
  assert.ok(!valid(first, s));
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
  assert.throws(
    () => apply(room, 'a', false, { type: 'muteReactions', muted: true }, 20),
    RuleError,
  );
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

test('bolha com inscrições abertas avisa sem anunciar prêmio antes da hora', () => {
  const { s, run } = table();
  const out = (i: number) => run({ type: 'player', op: 'eliminate', id: s.players[i].id });
  const bubble = out(4)[1];
  assert.equal(bubble.kind, 'bubble');
  assert.ok(valid(bubble, s));
  const top = out(3)[1];
  assert.equal(top.kind, 'three');
  assert.ok(!('paid' in top && top.paid));
  assert.equal(valid(bubble, s), false);
});

test('o estouro acompanha o Top 3 ou o duelo e respeita o número de prêmios', () => {
  for (const percentages of [
    [50, 30, 20],
    [60, 40],
  ]) {
    const { s, host, run } = table();
    const out = (i: number) => run({ type: 'player', op: 'eliminate', id: s.players[i].id });
    host({ type: 'split', percentages });
    host({ type: 'toggle', field: 'registration' });
    const n = percentages.length;
    for (let i = 4; i > n + 1; i--) out(i);
    const bubble = out(n + 1)[1];
    assert.equal(bubble.kind, 'bubble');
    const events = out(n);
    assert.deepEqual(
      events.map((e) => e.kind),
      ['ko', n === 3 ? 'three' : 'duel'],
    );
    const scene = events[1];
    assert.ok('paid' in scene && scene.paid === n);
    assert.ok(valid(scene, s));
    assert.equal(valid(bubble, s), false);
    host({ type: 'player', op: 'restore', id: s.players[n].id });
    assert.equal(valid(scene, s), false);
  }
});

test('estouro independente fica inválido com a reabertura das inscrições', () => {
  const { s, host, run } = table();
  host({ type: 'split', percentages: [45, 25, 20, 10] });
  const bubble = run({ type: 'toggle', field: 'registration' });
  assert.equal(bubble[0].kind, 'bubble');
  const events = run({ type: 'player', op: 'eliminate', id: s.players[4].id });
  assert.deepEqual(
    events.map((e) => e.kind),
    ['ko', 'burst'],
  );
  assert.ok(valid(events[1], s));
  host({ type: 'toggle', field: 'registration' });
  assert.equal(valid(events[1], s), false);
});

test('a última mesa aparece depois da queda e é cancelada se a lista mudar', () => {
  const { s, host, run } = table();
  for (let i = 5; i < 10; i++) host({ type: 'add', name: 'Jogador ' + i });
  host({ type: 'clock', op: 'start' });
  const out = (i: number) => run({ type: 'player', op: 'eliminate', id: s.players[i].id });
  const events = out(9);
  assert.deepEqual(
    events.map((e) => e.kind),
    ['ko', 'tables'],
  );
  assert.ok(valid(events[1], s));
  assert.equal(s.seating!.update.kind, 'final');
  out(8);
  assert.equal(valid(events[1], s), false);
});

test('aviso de fim de rebuys só durante o jogo, cancelável ao reabrir', () => {
  const { s, host, run } = table();
  const toggle = () => run({ type: 'toggle', field: 'rebuys' });
  assert.deepEqual(toggle(), []);
  toggle();
  host({ type: 'clock', op: 'start' });
  const freeze = toggle();
  assert.equal(freeze[0].kind, 'freeze');
  assert.ok(valid(freeze[0], s));
  toggle();
  assert.equal(valid(freeze[0], s), false);
});
