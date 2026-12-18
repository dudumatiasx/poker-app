import assert from 'node:assert/strict';
import test from 'node:test';
import { apply, createRoom, RuleError } from '../server/room';
import { initialState as initial } from '../src/data/initial';
import { command, type Command } from '../src/types';
import { schedule, scheduleTime, recommended, recommendedLevels, templates } from '../src/utils/blinds';
import {
  afterSwaps,
  forecastFor,
  amounts,
  autoSetup,
  blindError,
  blindPair,
  colorUps,
  defaultKit,
  exchangeReminder,
  remainingReserve,
  kitFor,
  issuedPieces,
  planKit,
  retirement,
  sum,
  usage,
  validatePieces,
} from '../src/utils/chipKit';
import { summary } from '../src/utils/game';
import { occupied, tableChips } from '../src/utils/tables';

function fixture() {
  const room = createRoom();
  const host = (a: Command) => apply(room, 'host', true, command.parse(a), room.revision * 100);
  for (let i = 0; i < 12; i++) host({ type: 'add', name: 'Jogador ' + i });
  return { room, host, s: room.state };
}
test('kit liso de 500 peças cobre 12 entradas, 60 rebuys e 12 add-ons', () => {
  const { kit, stacks, planned, error } = autoSetup(initial, initial.blinds, forecastFor(12));
  assert.equal(error, undefined);
  assert.deepEqual(kit, defaultKit);
  assert.deepEqual(amounts({ ...initial, ...stacks }), [5000, 2500, 5000, 5000]);
  assert.deepEqual(planned.packs, [
    [8, 8, 4, 2, 0],
    [0, 0, 1, 2, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
  ]);
  assert.deepEqual(planned.used, [96, 96, 72, 72, 48]);
  assert.equal(sum(kit.stock) - sum(planned.used!), 116);
  assert.equal(planned.required, 360000);
  assert.equal(scheduleTime(initial.blinds), '4h 50min');
  assert.equal(recommendedLevels(forecastFor(12)), 18);
  assert.ok(recommendedLevels([12, 0, 6, 0]) < 18);
  assert.ok(recommendedLevels(forecastFor(8)) < 18);
  assert.ok(recommendedLevels(forecastFor(16)) > 18);
});
test('o plano se adapta ao público, blinds, estoque e escala de valores', () => {
  for (const template of templates)
    for (const small of [5, 25, 50, 100])
      for (const n of [6, 9, 12, 13, 18, 21]) {
        const levels = schedule({ ...template, small });
        const { kit, planned, stacks, error } = autoSetup(initial, levels, forecastFor(n));
        assert.equal(error, undefined);
        assert.ok(planned.packs);
        const points = (pack: number[]) => sum(pack.map((q, i) => q * kit.values[i]));
        assert.deepEqual(planned.packs.map(points), amounts({ ...initial, ...stacks }));
        assert.ok(planned.packs[0].every((q, i) => q * n <= kit.stock[i]));
        assert.ok(planned.used.every((q, i) => q >= 0 && q <= kit.stock[i]));
        assert.deepEqual(afterSwaps(kit, usage(planned.packs, kit.orders), planned.swaps), planned.used);
        assert.equal(points(planned.used), planned.required);
        for (const level of levels.filter((l) => l.kind === 'level')) {
          const pair = blindPair(level, kit);
          assert.ok(pair);
          assert.equal(points(pair.small), level.smallBlind);
          assert.equal(points(pair.big), level.bigBlind);
          assert.ok(pair.small.every((v, i) => (v + pair.big[i]) * Math.ceil(n / 9) <= kit.stock[i]));
        }
      }
  assert.ok(autoSetup(initial, initial.blinds, forecastFor(30)).error);
  const unplanned = planKit(initial, { ...defaultKit, orders: [12, 0, 0, 0] });
  assert.deepEqual(unplanned.packs?.[1], [0, 0, 1, 2, 0]);
  assert.ok(planKit(initial, { ...defaultKit, values: [25, 90, 500, 1000, 5000] }).error);
  assert.ok(blindError([{ ...initial.blinds[0], bigBlind: 151 }], defaultKit));
  assert.ok(blindError([initial.blinds[0]], { ...defaultKit, stock: [5, 100, 100, 100, 100] }));
});
test('retiradas consideram todos os próximos small e big blinds, pausas e rebuys', () => {
  const s = structuredClone(initial);
  const stages = () => colorUps(s, defaultKit);
  assert.deepEqual(
    stages().map((x) => x.index),
    [7, 11, 14, -1],
  );
  s.currentLevel = 5;
  assert.equal(stages()[0].due, false);
  s.currentLevel = 6;
  assert.equal(stages()[0].due, true);
  s.currentLevel = 13;
  assert.equal(stages()[2].blocked, true);
  assert.equal(stages()[2].due, false);
  s.rebuys = false;
  assert.equal(stages()[2].due, true);
  s.blinds = schedule({ ...templates[1], small: 25 });
  assert.equal(stages()[0].index, 10);
  s.blinds[15].bigBlind = 4025;
  assert.equal(stages()[0].index, 16);
});
test('conferência de peças exige estoque, troco e conservação do total após compras e trocas', () => {
  const { s, host } = fixture();
  host({ type: 'kit', kit: defaultKit });
  const packs = planKit(s, defaultKit).packs!;
  const issued = () => issuedPieces(s, packs);
  assert.deepEqual(issued(), [96, 96, 48, 24, 0]);
  const swaps = retirement(defaultKit, issued(), 0);
  assert.deepEqual(swaps, [
    { from: 1, groups: 4 },
    { from: 0, groups: 24 },
  ]);
  const next = afterSwaps(defaultKit, issued(), swaps);
  assert.deepEqual(next, [0, 100, 52, 24, 0]);
  assert.throws(() => host({ type: 'countPieces', used: next }), /troco/);
  host({ type: 'goto', index: 6 });
  assert.ok(validatePieces(s, [0, 101, 52, 24, 0]));
  assert.ok(validatePieces(s, [0, 100, 51, 24, 0]));
  host({ type: 'countPieces', used: next });
  assert.deepEqual(issued(), next);
  host({ type: 'buy', item: 'rebuys25', id: s.players[0].id });
  assert.deepEqual(issued(), [0, 100, 53, 26, 0]);
  host({ type: 'goto', index: 11 });
  host({
    type: 'countPieces',
    used: afterSwaps(defaultKit, issued(), retirement(defaultKit, issued(), 1)),
  });
  assert.deepEqual(issued(), [0, 0, 73, 26, 0]);
  assert.equal(summary(s).issued, 62500);
});
test('só o organizador monta a estrutura antes do início, sem mudar valores em reais', () => {
  const { room, s, host } = fixture();
  const levels = schedule({ ...recommended, small: 50 });
  const setup = { type: 'structure', levels, restart: true, autoOrders: forecastFor(12) } as const;
  for (const action of [
    setup,
    { type: 'kit', kit: defaultKit },
    { type: 'countTables', totals: [30000, 30000] },
    { type: 'countPieces', used: [96, 96, 48, 24, 0] },
  ] as const)
    assert.throws(() => apply(room, 'x', false, command.parse(action), 5), RuleError);
  assert.throws(() => host({ ...setup, autoOrders: forecastFor(11) }), RuleError);
  host(setup);
  assert.equal(s.buyIn, 50);
  assert.equal(s.startingStack, 10000);
  assert.equal(s.kit?.values[4], 10000);
  assert.equal(summary(s).issued, 120000);
  host({ type: 'clock', op: 'start' });
  assert.throws(() => host(setup), RuleError);
});
test('fichas do eliminado ficam na mesa, com conferência após mudança e total único na final', () => {
  const { s, host } = fixture();
  host({ type: 'drawTables' });
  const [first, second, third] = occupied(s.seating!.tables[1]);
  const out = (id: string) => host({ type: 'player', op: 'eliminate', id });
  assert.deepEqual(tableChips(s), { totals: [30000, 30000], estimated: false });
  host({ type: 'buy', id: first, item: 'rebuys50' });
  host({ type: 'buy', id: first, item: 'addon' });
  out(first);
  assert.deepEqual(tableChips(s), { totals: [30000, 40000], estimated: false });
  out(second);
  assert.deepEqual(tableChips(s), { totals: [25000, 45000], estimated: true });
  assert.throws(() => host({ type: 'countTables', totals: [25000, 43000] }), RuleError);
  host({ type: 'countTables', totals: [27000, 43000] });
  assert.deepEqual(tableChips(s), { totals: [27000, 43000], estimated: false });
  out(third);
  assert.deepEqual(tableChips(s), { totals: [70000], estimated: false });
  host({ type: 'player', id: third, op: 'restore' });
  assert.deepEqual(tableChips(s), { totals: [27000, 43000], estimated: false });
});

test('60 rebuys confirmados, 12 add-ons, 3 retiradas de cores e troco até o último blind', () => {
  const { host, s } = fixture();
  host({ type: 'clock', op: 'start' });
  const packs = planKit(s, defaultKit).packs!;
  for (const p of s.players) {
    for (let i = 0; i < 5; i++) host({ type: 'buy', id: p.id, item: i < 2 ? 'rebuys25' : 'rebuys50' });
    host({ type: 'buy', id: p.id, item: 'addon' });
  }
  assert.deepEqual(issuedPieces(s, packs), [96, 96, 72, 72, 48]);
  assert.equal(summary(s).issued, 360000);
  const exchange = (index: number, from: number) => {
    host({ type: 'goto', index });
    assert.ok(exchangeReminder(s));
    const used = issuedPieces(s, packs);
    const next = afterSwaps(defaultKit, used, retirement(defaultKit, used, from));
    host({ type: 'countPieces', used: next });
    assert.deepEqual(remainingReserve(s, packs)?.used, next);
    assert.equal(summary(s).issued, 360000);
    assert.equal(exchangeReminder(s), undefined);
  };
  exchange(6, 0);
  exchange(11, 1);
  host({ type: 'goto', index: 13 });
  assert.equal(exchangeReminder(s), undefined);
  host({ type: 'toggle', field: 'rebuys' });
  exchange(13, 2);
  assert.deepEqual(issuedPieces(s, packs), [0, 0, 0, 100, 52]);
  for (let index = 14; index < s.blinds.length; index++) {
    host({ type: 'goto', index });
    assert.equal(validatePieces(s, issuedPieces(s, packs)), undefined);
  }
});
test('antes de iniciar, a 13ª entrada ajusta os pacotes. Depois do início, a receita fica estável', () => {
  const { host, s } = fixture();
  host({ type: 'add', name: 'Pessoa 13' });
  const kit = kitFor(s);
  assert.deepEqual(kit.orders, forecastFor(13));
  assert.ok(planKit(s, kit).packs);
  host({ type: 'clock', op: 'start' });
  host({ type: 'add', name: 'Pessoa 14' });
  assert.deepEqual(kitFor(s), kit);
});

test('as 61 divisões de 60 rebuys entre os dois pacotes cabem no kit com as trocas previstas', () => {
  for (let half = 0; half <= 60; half++) {
    const { kit, planned, error } = autoSetup(initial, initial.blinds, [12, half, 60 - half, 12]);
    assert.equal(error, undefined);
    assert.ok(planned.packs);
    const onTables = afterSwaps(kit, usage(planned.packs, kit.orders), planned.swaps);
    assert.deepEqual(onTables, planned.used);
    assert.ok(onTables.every((n, i) => n >= 0 && n <= kit.stock[i]));
    assert.equal(sum(onTables.map((n, i) => n * kit.values[i])), planned.required);
  }
});
