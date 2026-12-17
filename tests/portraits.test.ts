import assert from 'node:assert/strict';
import test from 'node:test';
import jpeg from 'jpeg-js';
import { createStudio } from '../server/portraits';
import { apply, createRoom, type Room } from '../server/room';

const bytes = jpeg.encode({ width: 160, height: 160, data: Buffer.alloc(160 * 160 * 4, 170) }, 80).data;
const source = 'data:image/jpeg;base64,' + bytes.toString('base64');
const success = () => Response.json({ data: [{ b64_json: bytes.toString('base64') }] });

function fixture() {
  const studio = createStudio('fake');
  let room = createRoom();
  const access = (user: string) => studio.access(room, user, false);
  const generate = (user: string, input: unknown) =>
    studio.generate(
      () => room,
      (updated: Room) => {
        room = updated;
      },
      user,
      input,
    );
  return {
    get room() {
      return room;
    },
    access,
    generate,
  };
}

test('avatar exige sessão da sala, foto válida e um estilo ou prompt', async (t) => {
  const f = fixture();
  assert.equal(createStudio(undefined).access(f.room, 'a', false), undefined);
  const { ticket } = f.access('a')!;
  const options = { ticket, source, style: 'pix' };
  const mock = t.mock.method(globalThis, 'fetch', async () => success());
  await assert.rejects(f.generate('b', options), /não está disponível/);
  await assert.rejects(f.generate('a', { ...options, source: 'current' }), /sua foto/);
  await assert.rejects(
    f.generate('a', { ...options, source: 'data:image/jpeg;base64,YWJj' }),
    /inválida/,
  );
  await assert.rejects(f.generate('a', { ...options, prompt: 'texto' }), /estilo/);
  await assert.rejects(f.generate('a', { ticket, source, prompt: 'A'.repeat(351) }), /estilo/);
  assert.equal(mock.mock.callCount(), 0);
  await f.generate('a', options);
  const data = mock.mock.calls[0].arguments[1] as RequestInit;
  const form = data.body as FormData;
  assert.match(String(form.get('prompt')), /Rei do Pix/);
  assert.equal(form.get('model'), 'gpt-image-2.6-flare');
  assert.equal(String(form.get('prompt')).includes(ticket), false);
  assert.ok(form.get('image[]') instanceof Blob);
  assert.equal(f.access('a')?.remaining, 2);
  assert.deepEqual(f.room.photos, {});
});

test('prévia usa a foto do próprio jogador e não substitui a foto salva ou o progresso da mesa', async (t) => {
  const f = fixture();
  apply(f.room, 'a', false, { type: 'join', photo: source, name: 'Bia' }, 10);
  const id = f.room.state.players[0].photoId!;
  const input = { ticket: f.access('a')!.ticket, source: 'current', prompt: 'Terno de paetê' };
  let resolve!: (res: Response) => void;
  const pending = new Promise<Response>((r) => {
    resolve = r;
  });
  t.mock.method(globalThis, 'fetch', async () => (await pending).clone());
  const task = f.generate('a', input);
  await assert.rejects(f.generate('a', input), /já está/);
  apply(f.room, 'b', false, { type: 'join', name: 'Gui' }, 11);
  const revision = f.room.revision;
  resolve(success());
  await task;
  assert.equal(f.room.revision, revision);
  assert.equal(f.room.state.players.length, 2);
  assert.equal(f.room.state.players[0].photoId, id);
  assert.deepEqual(Object.keys(f.room.photos!), [id]);
  await f.generate('a', input);
  await f.generate('a', input);
  await assert.rejects(f.generate('a', input), /limite/);
  assert.equal(f.access('b')?.remaining, 3);
  assert.equal(f.access('b')?.roomLeft, 27);
});

test('bloqueio do organizador, limite por sala e falhas do provedor', async (t) => {
  const f = fixture();
  const input = { ticket: f.access('b')!.ticket, source, style: 'shark' };
  apply(f.room, 'host', true, { type: 'setPortraits', enabled: false }, 1);
  assert.equal(f.access('b'), undefined);
  await assert.rejects(f.generate('b', input), /disponível/);
  apply(f.room, 'host', true, { type: 'setPortraits', enabled: true }, 2);
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { code: 'moderation_blocked' } }, { status: 400 }),
  );
  await assert.rejects(f.generate('b', input), /bloqueada/);
  assert.equal(f.access('b')?.remaining, 3);
  f.room.portraitUsage = { previous: 30 };
  await assert.rejects(f.generate('b', input), /limite/);
  f.room.state.finished = true;
  assert.equal(f.access('b'), undefined);
});
