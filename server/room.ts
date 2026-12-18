import { randomInt, randomUUID } from 'node:crypto';
import jpeg from 'jpeg-js';
import { capacity, occupied, seatLabel, seatOf, tableChips, type Seating } from '../src/utils/tables';
import { drawTables, updateSeating } from './tables';
import {
  autoSetup,
  defaultKit,
  planKit,
  sum,
  blindError,
  kitFor,
  amounts,
  usage,
  issuedPacks,
  validatePieces,
} from '../src/utils/chipKit';
import { initialState } from '../src/data/initial';
import { available, describe, total, summary } from '../src/utils/game';
import { brl } from '../src/utils/format';
import type { Archive, Command, Entry, Item, Player, Ticket, TournamentState, View } from '../src/types';

export type Room = {
  revision: number;
  code: string;
  pixKey?: string;
  state: TournamentState;
  history: Entry[];
  archives: Archive[];
  queue: (Ticket & { owner: string })[];
  links: Record<string, string>;
  notices: Record<string, string>;
  portraitUsage?: Record<string, number>;
  photos?: Record<string, string>;
  beforeElimination?: { id: string; seating: Seating };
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
    portraitUsage: {},
    photos: {},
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
    pixKey:
      host || me || (allowed && r.state.registration && !r.state.finished && r.state.buyIn > 0)
        ? r.pixKey
        : undefined,
    state: !allowed
      ? undefined
      : host
        ? r.state
        : {
            ...r.state,
            seating: me ? r.state.seating : undefined,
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
// Only IDs go into the polling response. Keep the small JPEGs in the private room backup.
function savePhoto(r: Room, data: string) {
  try {
    const image = jpeg.decode(Buffer.from(data.split(',')[1], 'base64'), {
      maxResolutionInMP: 0.04,
      maxMemoryUsageInMB: 8,
      tolerantDecoding: false,
    });
    if (image.width !== 160 || image.height !== 160) throw Error();
    const id = randomUUID();
    const { width, height, data: pixels } = image;
    (r.photos ??= {})[id] = jpeg.encode({ width, height, data: pixels }, 80).data.toString('base64');
    return id;
  } catch {
    throw new RuleError('Foto inválida. Escolha outra imagem.');
  }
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
  return r.state.players.some((p) => p.id !== except && normalized(p.name) === normalized(name));
}

function enroll(r: Room, user: string, name: string, now: number, photoId?: string) {
  const player = add(r.state, name);
  player.photoId = photoId;
  r.links[user] = player.id;
  delete r.notices[user];
  log(r, now, name + ' · Entrada de ' + brl(r.state.buyIn));
}

// Older room files may still contain sign-ups mixed in with purchases and transfers.
export function migrateRegistrations(r: Room, now: number) {
  const previous: Array<{
    id: string;
    owner: string;
    name: string;
    playerId?: string;
    photoId?: string;
  }> = r.queue;
  const pending = previous.filter((t) => !t.playerId);
  if (!pending.length) return false;
  r.queue = r.queue.filter((t) => t.playerId);
  for (const t of pending) {
    if (
      !r.state.finished &&
      r.state.registration &&
      !r.links[t.owner] &&
      !taken(r, t.name) &&
      r.state.players.length < 100
    ) {
      enroll(r, t.owner, t.name, now, t.photoId);
    } else {
      r.notices[t.owner] = 'Não foi possível concluir sua inscrição. Confira a sala e tente novamente.';
    }
  }
  updateSeating(r.state, r.revision + 1);
  delete r.beforeElimination;
  r.revision++;
  return true;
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
  check(
    host || ['join', 'request', 'cancel', 'photo'].includes(a.type),
    'Apenas o organizador pode fazer isso.',
  );
  check(
    !s.finished ||
      ['toggle', 'new', 'import', 'photo', 'setPix'].includes(a.type) ||
      (a.type === 'player' && ['paid', 'unpaid'].includes(a.op)),
    'Torneio encerrado.',
  );
  switch (a.type) {
    case 'photo': {
      const p = find(r.links[user]);
      p.photoId = a.photo ? savePhoto(r, a.photo) : undefined;
      break;
    }
    case 'join':
    case 'request': {
      check(!r.queue.some((t) => t.owner === user), 'Você já tem um pedido pendente.');
      if (a.type === 'join') {
        check(!r.links[user], 'Você já está inscrito.');
        if (!a.recover) {
          check(s.registration, 'Inscrições fechadas.');
          check(
            !taken(r, a.name),
            'Esse nome já está na sala. Se é você, toque em “Já estou inscrito”.',
          );
          check(s.players.length < 100, 'Sala cheia.');
          enroll(r, user, a.name, now, a.photo ? savePhoto(r, a.photo) : undefined);
          break;
        }
      }
      check(r.queue.length < 100, 'Muitos pedidos. Tente novamente em instantes.');
      const ticket = { id: randomUUID(), owner: user };
      if (a.type === 'join') {
        const player = s.players.find((p) => normalized(p.name) === normalized(a.name));
        check(player, 'Cadastro não encontrado. Confira o nome usado na inscrição.');
        check(!r.queue.some((t) => t.playerId === player.id), 'Já há um pedido para este jogador.');
        r.queue.push({
          ...ticket,
          name: player.name,
          playerId: player.id,
          pin: String(randomInt(1000, 10000)),
        });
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
      const label = t.item ? describe(s, t.item) : 'Reconexão';
      if (a.accept) {
        if (t.item) buy(s, find(t.playerId), t.item);
        else {
          for (const [key, id] of Object.entries(r.links))
            if (id === t.playerId) {
              delete r.links[key];
              r.notices[key] = 'Cadastro transferido para outro dispositivo.';
            }
          dismiss(r, (q) => q.id !== t.id && q.playerId === t.playerId);
          r.links[t.owner] = t.playerId;
        }
      }
      const status = a.accept ? 'aprovado' : 'recusado';
      r.notices[t.owner] = label + ' ' + (t.item ? status : status.slice(0, -1) + 'a') + '.';
      record(t.name + ' · ' + r.notices[t.owner]);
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
    case 'kit': {
      const plan = planKit(s, a.kit);
      check(plan.packs, plan.error || 'Plano inválido.');
      check(
        !issuedPacks(s).some((n, i) => n > a.kit.orders[i]),
        'Inclua todos os pacotes já entregues na previsão.',
      );
      const incompatible = blindError(s.blinds, a.kit);
      check(!incompatible, incompatible || 'Confira os blinds.');
      const old = planKit(s, kitFor(s)).packs;
      if (
        !old ||
        JSON.stringify(old) !== JSON.stringify(plan.packs) ||
        a.kit.values.some((v, i) => v !== kitFor(s).values[i])
      )
        delete s.pieceDelta;
      s.kit = a.kit;
      record('Plano de fichas atualizado · ' + sum(a.kit.stock) + ' peças');
      break;
    }
    case 'countPieces': {
      const plan = planKit(s, kitFor(s));
      check(plan.packs, plan.error || 'Confira o kit.');
      const error = validatePieces(s, a.used);
      check(!error, error || 'Contagem inválida.');
      s.kit ??= kitFor(s);
      const sold = usage(plan.packs, issuedPacks(s));
      s.pieceDelta = a.used.map((qty, i) => qty - sold[i]);
      record('Conferência de peças em jogo · ' + a.used.join(' / '));
      break;
    }
    case 'countTables': {
      const seating = s.seating;
      check(seating && seating.tables.length === a.totals.length, 'Confira as mesas em jogo.');
      check(sum(a.totals) === summary(s).issued, 'A soma das mesas precisa bater com o total emitido.');
      delete seating.offsets;
      const { totals } = tableChips(s);
      seating.offsets = a.totals.map((v, i) => v - totals[i]);
      seating.estimated = false;
      record('Contagem de fichas · ' + a.totals.join(' + '));
      break;
    }
    case 'drawTables': {
      const ids = s.players.filter((p) => p.active).map((p) => p.id);
      check(ids.length > capacity, 'Com até 9 jogadores, todos cabem na mesma mesa.');
      check(
        !s.seating || s.startedAt === undefined,
        'O torneio já começou. Os lugares estão definidos.',
      );
      s.seating = drawTables(ids, r.revision + 1);
      delete r.beforeElimination;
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
        const by = a.op === 'eliminate' && a.by ? find(a.by) : undefined;
        check(!by || (by.active && by.id !== p.id), 'Escolha outro jogador que esteja em jogo.');
        p.outTable = p.active ? seatOf(s, p.id)?.table : undefined;
        p.active = !p.active;
        p.eliminatedAt = p.active ? undefined : now;
        p.knockedOutBy = by?.id;
        dismiss(r, (t) => t.playerId === p.id);
        record(
          by
            ? by.name + ' eliminou ' + p.name
            : p.name + (p.active ? ' voltou ao jogo' : ' saiu do jogo'),
        );
      } else {
        dismiss(r, (t) => t.playerId === p.id);
        for (const [key, id] of Object.entries(r.links))
          if (id === p.id) {
            delete r.links[key];
            r.notices[key] = 'O organizador removeu seu cadastro.';
          }
        s.players = s.players.filter((player) => player.id !== p.id);
        for (const other of s.players) if (other.knockedOutBy === p.id) delete other.knockedOutBy;
        record(p.name + ' · Cadastro removido · ' + brl(total(s, p)));
      }
      break;
    }
    case 'adjust': {
      const running = s.timer.endsAt !== null;
      const remaining = running ? s.timer.endsAt! - now : s.timer.remainingMs;
      const adjusted = remaining + a.minutes * 60000;
      check(
        adjusted > 0 && adjusted <= 180 * 60000,
        'O tempo restante deve ficar entre 1 segundo e 180 minutos.',
      );
      s.timer = { remainingMs: adjusted, endsAt: running ? now + adjusted : null };
      record('Relógio · ' + (a.minutes > 0 ? '+1' : '−1') + ' minuto');
      break;
    }
    case 'setPix':
      check(
        a.roomCode === r.code && a.previous === (r.pixKey ?? null),
        'A sala ou a chave mudou. Reabra as configurações do Pix.',
      );
      r.pixKey = a.key ?? undefined;
      record(a.key ? 'Chave Pix atualizada' : 'Chave Pix removida');
      break;
    case 'setPortraits':
      s.portraitsOff = !a.enabled;
      break;
    case 'muteReactions':
      s.reactionsMuted = a.muted;
      break;
    case 'clock':
      if (a.op === 'start') {
        check(!s.timer.endsAt && s.timer.remainingMs, 'Reinicie o nível para iniciar.');
        if (!s.kit && s.players.length > defaultKit.orders[0] && s.startedAt === undefined)
          s.kit = kitFor(s);
        s.startedAt ??= now;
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
        if (a.autoOrders) {
          check(
            s.startedAt === undefined && a.restart && !r.queue.length,
            'Monte o torneio antes de iniciar e sem pedidos pendentes.',
          );
          const setup = autoSetup(s, a.levels, a.autoOrders);
          check(!setup.error, setup.error || 'Confira as fichas.');
          Object.assign(s, setup.stacks, { kit: setup.kit });
          delete s.pieceDelta;
          record(
            'Fichas automáticas · ' + a.autoOrders[0] + ' lugares · ' + s.startingStack + ' por entrada',
          );
        }
        const incompatible = blindError(a.levels, kitFor(s));
        check(!incompatible, incompatible || 'Confira os blinds.');
        const current = s.blinds[s.currentLevel];
        s.blinds = a.levels;
        const index = a.restart ? -1 : s.blinds.findIndex((l) => l.id === current.id);
        s.currentLevel = Math.max(0, index);
        if (
          index >= 0 &&
          s.blinds[index].durationMinutes === current.durationMinutes &&
          s.blinds[index].kind === current.kind
        ) {
          record('Blinds editados · ' + s.blinds[index].label);
          break;
        }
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
        if (!s[field] && field !== 'registration')
          dismiss(r, (t) => !!t.item && (t.item === 'addon' ? field === 'addons' : field === 'rebuys'));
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
      record(
        s.buyIn === a.settings.buyIn
          ? 'Configurações atualizadas'
          : 'Buy-in · ' + brl(s.buyIn) + ' → ' + brl(a.settings.buyIn),
      );
      if (amounts(s).some((v, i) => v !== amounts(a.settings)[i])) {
        if (s.kit) {
          const plan = planKit(a.settings, s.kit);
          check(plan.packs, plan.error || 'Confira o plano de fichas.');
        }
        delete s.pieceDelta;
      }
      Object.assign(s, a.settings);
      break;
    case 'import':
    case 'new': {
      check(!r.queue.length, 'Resolva os pedidos antes de trocar de torneio.');
      pause(s, now);
      for (const p of s.players) delete p.photoId;
      if (s.players.length || r.history.length)
        r.archives.unshift({ time: now, state: s, history: r.history });
      const next = createRoom();
      if (a.type === 'new') {
        Object.assign(next.state, a.settings);
        if (a.reuseStructure) {
          next.state.blinds = s.blinds;
          next.state.kit = s.kit;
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
      delete r.beforeElimination;
      next.pixKey = a.type === 'new' ? a.pixKey : undefined;
      next.state.portraitsOff = s.portraitsOff;
      Object.assign(r, next, { revision: r.revision, archives: r.archives });
      record(a.type === 'new' ? 'Novo torneio' : 'Torneio importado');
      break;
    }
  }
  const rosterChanged =
    a.type === 'add' ||
    (a.type === 'join' && !a.recover) ||
    (a.type === 'player' && ['eliminate', 'restore', 'remove'].includes(a.op));
  if (rosterChanged || (a.type === 'clock' && a.op === 'start')) {
    const undo =
      a.type === 'player' && a.op === 'restore' && r.beforeElimination?.id === a.id
        ? r.beforeElimination.seating
        : undefined;
    if (rosterChanged) {
      r.beforeElimination =
        a.type === 'player' && a.op === 'eliminate' && s.seating
          ? { id: a.id, seating: s.seating }
          : undefined;
    }
    updateSeating(s, r.revision + 1, undo);
  }
  const layout = r.state.seating;
  if (layout && layout.update.version === r.revision + 1) {
    const { kind, moves } = layout.update;
    if (kind === 'draw')
      record('Sorteio de mesas · ' + layout.tables.map((t) => occupied(t).length).join(' + '));
    if (kind === 'final') record('Mesa final · Todos na Mesa 1');
    if (kind === 'undo') record('Distribuição anterior restaurada');
    for (const move of moves)
      record(find(move.id).name + ' · Mesa ' + move.from + ' → ' + seatLabel(s, move.id));
  }
  if (r.photos) {
    const used = new Set(r.state.players.map((v) => v.photoId));
    for (const id of Object.keys(r.photos)) if (!used.has(id)) delete r.photos[id];
  }
  r.revision++;
}
