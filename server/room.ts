import { randomInt, randomUUID } from 'node:crypto';
import { initialState } from '../src/data/initial';
import { available, describe, total } from '../src/utils/game';
import { brl } from '../src/utils/format';
import type { Archive, Command, Entry, Item, Player, Ticket, TournamentState, View } from '../src/types';

export type Room = {
  revision: number;
  code: string;
  state: TournamentState;
  history: Entry[];
  archives: Archive[];
  queue: (Ticket & { owner: string })[];
  links: Record<string, string>;
  notices: Record<string, string>;
};

export function createRoom(): Room {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return {
    revision: 1,
    code: Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(''),
    state: structuredClone(initialState),
    queue: [],
    links: {},
    notices: {},
    history: [],
    archives: [],
  };
}

export class RuleError extends Error {}
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new RuleError(message);
}

export function present(r: Room, user: string, host: boolean, code: string, now: number): View {
  const me = r.links[user];
  const allowed = host || !!me || code === r.code;
  return {
    revision: r.revision,
    now,
    localAccess: false,
    role: host ? 'host' : me ? 'player' : allowed ? 'guest' : 'outside',
    code: allowed ? r.code : undefined,
    state: !allowed
      ? undefined
      : host
        ? r.state
        : {
            ...r.state,
            players: me
              ? r.state.players.map((p) => ({ ...p, paid: p.id === me ? p.paid : undefined }))
              : [],
          },
    me: host ? undefined : me,
    notice: allowed && !host ? r.notices[user] : undefined,
    queue: r.queue.filter((t) => host || t.owner === user).map(({ owner, ...ticket }) => ticket),
    linked: host ? Object.values(r.links) : [],
    history: host ? r.history : [],
    archives: host ? r.archives : [],
  };
}

function duration(s: TournamentState) {
  return s.blinds[s.currentLevel].durationMinutes * 60000;
}
function pause(s: TournamentState, now: number) {
  if (s.timer.endsAt) s.timer = { endsAt: null, remainingMs: Math.max(0, s.timer.endsAt - now) };
}
function log(r: Room, time: number, text: string) {
  r.history.unshift({ time, text });
}

// A deadline survives background tabs, server restarts and multiple missed levels.
export function advance(r: Room, now: number) {
  const s = r.state;
  while (s.timer.endsAt && s.timer.endsAt <= now) {
    const time = s.timer.endsAt;
    if (s.currentLevel + 1 === s.blinds.length) {
      pause(s, now);
      log(r, time, 'Fim da estrutura de blinds');
    } else {
      s.currentLevel++;
      s.timer = { endsAt: time + duration(s), remainingMs: duration(s) };
      log(r, time, s.blinds[s.currentLevel].label);
    }
    r.revision++;
  }
}

function add(s: TournamentState, name: string) {
  check(s.players.length < 100, 'Sala cheia.');
  const player: Player = {
    id: randomUUID(),
    name,
    boughtIn: true,
    active: true,
    addon: false,
    rebuys25: 0,
    rebuys50: 0,
  };
  s.players.push(player);
  return player;
}
function buy(s: TournamentState, p: Player, item: Item) {
  check(available(s, p, item), 'Este pedido não está disponível.');
  if (item === 'addon') p.addon = true;
  else p[item]++;
}
function normalized(name: string) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').toLowerCase();
}
function taken(r: Room, name: string, except?: string) {
  const same = (p: { name: string }) => normalized(p.name) === normalized(name);
  return (
    r.state.players.some((p) => p.id !== except && same(p)) || r.queue.some((t) => !t.item && same(t))
  );
}
function dismiss(r: Room, condition: (ticket: Ticket) => boolean) {
  r.queue = r.queue.filter((t) => {
    if (!condition(t)) return true;
    r.notices[t.owner] = 'Pedido cancelado pelo organizador.';
    return false;
  });
}

// Mutate a private draft. The API commits it only if validation and the disk write succeed.
export function apply(r: Room, user: string, host: boolean, a: Command, now: number) {
  const s = r.state;
  const record = (text: string) => log(r, now, text);
  const find = (id: string) => {
    const p = s.players.find((p) => p.id === id);
    check(p, 'Jogador não encontrado.');
    return p;
  };
  check(host || ['join', 'request', 'cancel'].includes(a.type), 'Apenas o organizador pode fazer isso.');
  check(
    !s.finished ||
      ['toggle', 'new', 'import'].includes(a.type) ||
      (a.type === 'player' && ['paid', 'unpaid'].includes(a.op)),
    'Torneio encerrado.',
  );
  switch (a.type) {
    case 'join':
    case 'request': {
      check(!r.queue.some((t) => t.owner === user), 'Você já tem um pedido pendente.');
      check(r.queue.length < 100, 'Muitos pedidos. Tente novamente em instantes.');
      const ticket = { id: randomUUID(), owner: user };
      if (a.type === 'join') {
        check(!r.links[user], 'Você já está inscrito.');
        if (a.recover) {
          const player = s.players.find((p) => normalized(p.name) === normalized(a.name));
          check(player, 'Cadastro não encontrado. Confira o nome usado na inscrição.');
          check(!r.queue.some((t) => t.playerId === player.id), 'Já há um pedido para este jogador.');
          r.queue.push({
            ...ticket,
            name: player.name,
            playerId: player.id,
            pin: String(randomInt(1000, 10000)),
          });
          delete r.notices[user];
          break;
        }
        check(s.registration, 'Inscrições fechadas.');
        check(!taken(r, a.name), 'Esse nome já está na sala. Use outro nome ou fale com o organizador.');
        check(s.players.length < 100, 'Sala cheia.');
        r.queue.push({ ...ticket, name: a.name });
      } else {
        const p = find(r.links[user]);
        check(available(s, p, a.item), 'Este pedido não está disponível.');
        r.queue.push({ ...ticket, name: p.name, playerId: p.id, item: a.item });
      }
      delete r.notices[user];
      break;
    }
    case 'cancel':
      check(
        r.queue.some((t) => t.id === a.id && t.owner === user),
        'Pedido já resolvido.',
      );
      r.queue = r.queue.filter((t) => t.id !== a.id);
      break;
    case 'decide': {
      const t = r.queue.find((t) => t.id === a.id);
      check(t, 'Pedido já resolvido.');
      const label = t.item ? describe(s, t.item) : t.pin ? 'Reconexão' : 'Inscrição';
      if (a.accept) {
        if (t.item) buy(s, find(t.playerId!), t.item);
        else if (t.pin && t.playerId) {
          for (const [key, id] of Object.entries(r.links))
            if (id === t.playerId) {
              delete r.links[key];
              r.notices[key] = 'Cadastro transferido para outro dispositivo.';
            }
          dismiss(r, (q) => q.id !== t.id && q.playerId === t.playerId);
          r.links[t.owner] = t.playerId;
        } else {
          check(s.registration, 'Inscrições fechadas.');
          r.links[t.owner] = add(s, t.name).id;
        }
      }
      const status = a.accept ? 'aprovado' : 'recusado';
      r.notices[t.owner] = label + ' ' + (t.item ? status : status.slice(0, -1) + 'a') + '.';
      record(t.name + ' · ' + r.notices[t.owner] + (!t.playerId && a.accept ? ' ' + brl(s.buyIn) : ''));
      r.queue = r.queue.filter((q) => q.id !== t.id);
      break;
    }
    case 'buy': {
      const p = find(a.id);
      check(
        !r.queue.some((q) => q.playerId === p.id),
        'Resolva o pedido pendente deste jogador primeiro.',
      );
      buy(s, p, a.item);
      record(p.name + ' · ' + describe(s, a.item));
      break;
    }
    case 'add':
      check(!taken(r, a.name), 'Esse nome já está em uso.');
      add(s, a.name);
      record(a.name + ' · Entrada manual de ' + brl(s.buyIn));
      break;
    case 'edit': {
      const p = find(a.id);
      check(!taken(r, a.details.name, p.id), 'Esse nome já está em uso.');
      check(!r.queue.some((q) => q.playerId === p.id), 'Resolva o pedido deste jogador primeiro.');
      record(
        p.name +
          ' · Cadastro ajustado para ' +
          a.details.name +
          ' · ' +
          brl(total(s, p)) +
          ' → ' +
          brl(total(s, { ...p, ...a.details })),
      );
      Object.assign(p, a.details);
      break;
    }
    case 'player': {
      const p = find(a.id);
      if (a.op === 'paid' || a.op === 'unpaid') {
        p.paid = a.op === 'paid' ? total(s, p) : 0;
        record(p.name + ' · Total recebido atualizado para ' + brl(p.paid));
      } else if (a.op === 'eliminate' || a.op === 'restore') {
        check(p.active === (a.op === 'eliminate'), 'O jogador já está nesse estado.');
        p.active = !p.active;
        p.eliminatedAt = p.active ? undefined : now;
        dismiss(r, (t) => t.playerId === p.id);
        record(p.name + (p.active ? ' voltou ao jogo' : ' saiu do jogo'));
      } else {
        dismiss(r, (t) => t.playerId === p.id);
        for (const [key, id] of Object.entries(r.links))
          if (id === p.id) {
            delete r.links[key];
            r.notices[key] = 'O organizador removeu seu cadastro.';
          }
        s.players = s.players.filter((player) => player.id !== p.id);
        record(p.name + ' · Cadastro removido · ' + brl(total(s, p)));
      }
      break;
    }
    case 'clock':
      if (a.op === 'start') {
        check(!s.timer.endsAt && s.timer.remainingMs, 'Reinicie o nível para iniciar.');
        s.timer.endsAt = now + s.timer.remainingMs;
        record('Relógio iniciado');
      } else {
        pause(s, now);
        if (a.op === 'reset') s.timer.remainingMs = duration(s);
        record(a.op === 'pause' ? 'Relógio pausado' : 'Relógio reiniciado');
      }
      break;
    case 'goto':
    case 'structure': {
      const running = a.type === 'goto' && !!s.timer.endsAt;
      if (a.type === 'structure') {
        const current = s.blinds[s.currentLevel].id;
        s.blinds = a.levels;
        s.currentLevel = Math.max(
          0,
          s.blinds.findIndex((l) => l.id === current),
        );
      } else {
        check(s.blinds[a.index], 'Nível inválido.');
        s.currentLevel = a.index;
      }
      s.timer = { remainingMs: duration(s), endsAt: running ? now + duration(s) : null };
      record((a.type === 'structure' ? 'Blinds editados · ' : '') + s.blinds[s.currentLevel].label);
      break;
    }
    case 'toggle': {
      check(!s.finished || a.field === 'finished', 'Torneio encerrado.');
      s[a.field] = !s[a.field];
      if (a.field === 'finished') {
        check(!r.queue.length, 'Resolva todos os pedidos antes de encerrar.');
        pause(s, now);
        record(s.finished ? 'Torneio encerrado' : 'Torneio reaberto');
      } else {
        const field = a.field;
        const title = { registration: 'Inscrições', rebuys: 'Rebuys', addons: 'Add-ons' }[field];
        if (!s[field])
          dismiss(r, (t) =>
            !t.item
              ? !t.pin && field === 'registration'
              : t.item === 'addon'
                ? field === 'addons'
                : field === 'rebuys',
          );
        record(
          title +
            (field === 'registration'
              ? s[field]
                ? ' abertas'
                : ' fechadas'
              : s[field]
                ? ' liberados'
                : ' bloqueados'),
        );
      }
      break;
    }
    case 'split':
      s.percentages = a.percentages;
      record('Premiação · ' + s.percentages.join(' / ') + '%');
      break;
    case 'configure':
      check(!r.queue.length, 'Resolva os pedidos antes de alterar as configurações.');
      Object.assign(s, a.settings);
      record('Configurações atualizadas');
      break;
    case 'import':
    case 'new': {
      check(!r.queue.length, 'Resolva os pedidos antes de trocar de torneio.');
      pause(s, now);
      if (s.players.length || r.history.length)
        r.archives.unshift({ time: now, state: s, history: r.history });
      const next = createRoom();
      if (a.type === 'new') {
        Object.assign(next.state, a.settings);
        if (a.reuseStructure) {
          next.state.blinds = s.blinds;
          next.state.percentages = s.percentages;
        }
        next.state.timer.remainingMs = duration(next.state);
      } else {
        check(
          a.data.blinds[a.data.currentLevel] &&
            new Set(a.data.players.map((p) => p.id)).size === a.data.players.length,
          'Dados antigos inválidos.',
        );
        next.state = {
          ...next.state,
          ...a.data,
          timer: { endsAt: null, remainingMs: a.data.timer.remainingSeconds * 1000 },
        };
      }
      Object.assign(r, next, { revision: r.revision, archives: r.archives });
      record(a.type === 'new' ? 'Novo torneio' : 'Torneio importado');
      break;
    }
  }
  r.revision++;
}
