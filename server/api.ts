import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createStudio } from './portraits';
import { liveTable } from './live';
import { narrator, script } from './narrator';
import { z } from 'zod';
import { command } from '../src/types';
import { advance, apply, createRoom, migrateRegistrations, present, RuleError, type Room } from './room';

const input = z.object({
  code: z.string().max(12).default(''),
  login: z.string().max(256).optional(),
  logout: z.boolean().optional(),
  action: command.optional(),
  revision: z.int().optional(),
  known: z.string().max(128).optional(),
});
const hash = (value: string) => createHash('sha256').update(value).digest();

export function createApi(
  dev = false,
  key = process.env.ELEVENLABS_KEY,
  voice = process.env.ELEVENLABS_VOICE_ID,
  openaiKey = process.env.OPENAI_KEY || process.env.OPENAI_API_KEY,
) {
  const live = liveTable();
  const studio = createStudio(openaiKey?.trim());
  const speak = narrator(key?.trim(), voice || undefined);
  const password = process.env.ADMIN_PASSWORD;
  if (!dev && (!password || password.length < 12 || password.length > 256))
    throw Error('Defina ADMIN_PASSWORD com 12 a 256 caracteres.');
  const dir = process.env.DATA_DIR || join(homedir(), '.gransenzala', dev ? 'dev' : 'poker');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, 'room.json');
  let room: Room = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : createRoom();
  function commit(draft: Room) {
    writeFileSync(path + '.tmp', JSON.stringify(draft), { mode: 0o600, flush: true });
    renameSync(path + '.tmp', path);
    room = draft;
  }
  if (!existsSync(path) || migrateRegistrations(room, Date.now())) commit(room);
  const admins = new Map<string, number>();
  const attempts = new Map<string, number>();
  let minute = 0;
  function limit(key: string, max: number) {
    const count = (attempts.get(key) ?? 0) + 1;
    attempts.set(key, count);
    if (count > max) throw new RuleError('Muitas tentativas. Aguarde um minuto.');
  }

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const avatar = req.url?.match(/^\/api\/avatar\/([a-f0-9-]{36})$/)?.[1];
    const reacting = req.url === '/api/reactions';
    const speaking = req.url === '/api/voice';
    const portrait = req.url === '/api/avatar/edit';
    if (!portrait && !reacting && !speaking && req.url !== '/api/room' && !avatar) return next();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    function reply(data: unknown, status = 200) {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    }
    try {
      const token = /(?:^|; *)poker=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
      if (reacting && req.method === 'GET') {
        const code = room.code;
        const user = hash(token || '').toString('hex');
        return live.watch(
          res,
          () =>
            code === room.code && (Boolean(room.links[user]) || (admins.get(user) ?? 0) > Date.now()),
        );
      }
      if (avatar) {
        const user = hash(token || '').toString('hex');
        const allowed =
          (admins.get(user) ?? 0) > Date.now() ||
          (!!room.links[user] && room.state.players.some((p) => p.photoId === avatar));
        const data = room.photos?.[avatar];
        if (!allowed || !data || req.method !== 'GET')
          return reply({ error: 'Foto indisponível.' }, 404);
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
        res.end(Buffer.from(data, 'base64'));
        return;
      }
      if (
        req.method !== 'POST' ||
        req.headers['content-type'] !== 'application/json' ||
        (req.headers.origin &&
          !['http://' + req.headers.host, 'https://' + req.headers.host].includes(req.headers.origin))
      )
        return reply({ error: 'Origem inválida.' }, 403);
      const now = Date.now();
      if (Math.floor(now / 60000) !== minute) {
        minute = Math.floor(now / 60000);
        attempts.clear();
        for (const [key, end] of admins) if (end <= now) admins.delete(key);
      }
      const remote = req.socket.remoteAddress || '';
      const ip = process.env.TRUST_PROXY === '1' ? String(req.headers['x-real-ip'] || remote) : remote;
      if (portrait) {
        if (!token) return reply({ error: 'Entre na sala primeiro.' }, 403);
        limit('studio' + ip, 45);
        limit('studio-user' + token, 6);
      }
      let body = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        body += chunk;
        if (body.length > (portrait ? 705000 : 65536))
          return reply({ error: 'Dados muito grandes.' }, 413);
      }
      const payload: unknown = JSON.parse(body);
      if (portrait) {
        // Once submitted, count a successful generation even if the phone disconnects.
        if (res.destroyed) return;
        const image = await studio.generate(() => room, commit, hash(token!).toString('hex'), payload);
        if (res.destroyed) return;
        res.setHeader('Content-Type', 'image/jpeg');
        res.end(image);
        return;
      }
      if (reacting || speaking) {
        const user = hash(token || '').toString('hex');
        if (reacting) {
          const error = live.send(room, user, payload);
          return error ? reply({ error }, 409) : reply({ ok: true });
        }
        if ((admins.get(user) ?? 0) <= Date.now()) return reply({}, 403);
        const line = script(room.state, payload);
        if (!line) return reply({}, 400);
        const code = room.code;
        const clip = await speak(line).catch(() => undefined);
        if (!clip || code !== room.code) return reply({}, 503);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.end(clip);
        return;
      }
      const result = input.safeParse(payload);
      if (!result.success)
        return reply({ error: 'Confira os nomes, valores e a estrutura de blinds.' }, 400);
      const { code, login, logout, action, revision, known } = result.data;
      const localAccess =
        dev &&
        !password &&
        ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote) &&
        /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '');
      const session = token || randomBytes(32).toString('hex');
      const user = hash(session).toString('hex');
      if (!token)
        res.setHeader(
          'Set-Cookie',
          'poker=' +
            session +
            '; Max-Age=2592000; Path=/; HttpOnly; SameSite=Lax' +
            (process.env.SECURE_COOKIE === '1' ? '; Secure' : ''),
        );
      if (login !== undefined) {
        limit('auth' + ip, 8);
        if (!localAccess && (!password || !timingSafeEqual(hash(login), hash(password))))
          return reply({ error: 'Senha incorreta.' }, 403);
        admins.set(user, now + 86400000);
      }
      if (logout) admins.delete(user);
      const host = !code && (admins.get(user) ?? 0) > now;
      if (code && code !== room.code) {
        limit('code' + ip, 30);
        return reply({ error: 'Código inválido ou torneio arquivado.' }, 404);
      }
      if (room.state.timer.endsAt && room.state.timer.endsAt <= now) {
        const draft = structuredClone(room);
        advance(draft, now);
        commit(draft);
      }
      if (action) {
        limit('write' + ip, 180);
        if ((action.type === 'photo' || action.type === 'join') && action.photo)
          limit('photo' + user, 12);
        if (!host && !room.links[user] && !code) throw new RuleError('Entre na sala novamente.');
        // Pix validates the room and previous key separately so chip requests don't block edits.
        if (host && action.type !== 'decide' && action.type !== 'setPix' && revision !== room.revision)
          throw new RuleError('A sala mudou. Confira os dados e tente novamente.');
        const draft = structuredClone(room);
        apply(draft, user, host, action, now);
        commit(draft);
      }
      const portraitAccess =
        host || room.links[user] || code === room.code ? studio.access(room, user, host) : undefined;
      const tag = hash(
        [
          room.revision,
          host,
          room.links[user],
          code,
          user,
          portraitAccess?.ticket,
          portraitAccess?.roomLeft,
        ].join('-'),
      ).toString('hex');
      if (known === tag && !action && !logout && login === undefined) return reply({ now, tag });
      const view = present(room, user, host, code, now);
      reply({
        ...view,
        portraitAccess,
        localAccess,
        tag,
        narrator: (host || view.role === 'guest') && !!key?.trim(),
      });
    } catch (error) {
      if (error instanceof RuleError) return reply({ error: error.message }, 409);
      if (error instanceof SyntaxError) return reply({ error: 'Dados inválidos.' }, 400);
      console.error(error);
      reply({ error: 'Falha no servidor. Confira a conexão e o armazenamento.' }, 500);
    }
  };
}
