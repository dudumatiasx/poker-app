import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApi } from '../server/api';

test('API exige senha e sessão, isola permissões e recupera dados após reinício', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'poker-'));
  process.env.DATA_DIR = dir;
  process.env.ADMIN_PASSWORD = 'senha-do-teste';
  let api = createApi();
  const server = createServer((req, res) => api(req, res, () => res.end()));
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error();
  const url = 'http://127.0.0.1:' + address.port;
  function client() {
    let cookie = '';
    return async (body: unknown, status = 200, origin = url, endpoint = 'room') => {
      const res = await fetch(url + '/api/' + endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { cookie, origin, 'Content-Type': 'application/json' },
      });
      cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie;
      assert.equal(res.status, status);
      return res.json();
    };
  }
  const host = client(),
    player = client();
  assert.equal((await host({})).role, 'outside');
  await host({ login: 'incorreta' }, 403);
  const login = process.env.ADMIN_PASSWORD;
  const { code, revision } = await host({ login });
  await player({ code, action: { type: 'add', name: 'Ana' } }, 409);
  await player({ code, action: { type: 'join', name: 'Ana' } }, 403, 'https://outro.example');
  await player({ action: { type: 'join', name: 'Ana' } }, 409);
  await player({ code: '000000', action: { type: 'join', name: 'Ana' } }, 404);
  const joined = await player({ code, action: { type: 'join', name: 'Ana' } });
  assert.equal(joined.role, 'player');
  assert.deepEqual(joined.queue, []);
  assert.equal(joined.me, joined.state.players[0].id);
  await player({ code, action: { type: 'join', name: 'Ana' } }, 409);
  const { queue } = await player({ code, action: { type: 'request', item: 'rebuys25' } });
  await host({ revision, action: { type: 'clock', op: 'start' } }, 409);
  const action = { type: 'decide', id: queue[0].id, accept: true };
  await host({ action, revision });
  await host({ action, revision }, 409);
  await player({ kind: 'ko', id: joined.me }, 403, url, 'voice');
  await host({ kind: 'ko', id: joined.me, text: 'injetado' }, 400, url, 'voice');
  await player({ kind: 'bluff' }, 409, url, 'reactions');
  await player({ kind: 'var' }, 403, 'https://outro.example', 'reactions');
  const pix = { type: 'setPix', roomCode: code, key: 'mesa@example.com', previous: null };
  await host({ revision, action: pix });
  await host({ revision, action: { ...pix, key: 'outra@example.com' } }, 409);
  const before = await player({ code });
  assert.equal(before.role, 'player');
  api = createApi();
  assert.equal((await host({})).role, 'outside');
  assert.equal((await host({ login })).state.players.length, 1);
  assert.equal((await player({ code })).me, before.me);
  assert.equal((await player({ code })).pixKey, pix.key);
});
