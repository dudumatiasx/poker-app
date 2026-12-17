import type { ServerResponse } from 'node:http';
import { z } from 'zod';
import { reactions, reactionDelay } from '../src/utils/show';
import type { Room } from './room';

const reaction = z.object({ kind: z.enum(reactions) }).strict();

// Ephemeral TV traffic must not change the room revision or enter tournament history.
export function liveTable() {
  const screens = new Map<ServerResponse, () => boolean>();
  const sent = new Map<string, number>();
  function watch(res: ServerResponse, allowed: () => boolean) {
    if (!allowed() || screens.size >= 100) {
      res.writeHead(403).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    });
    screens.set(res, allowed);
    res.write(': connected\n\n');
    const heartbeat = setInterval(() => {
      if (!allowed()) res.end();
      else res.write(': ping\n\n');
    }, 15000);
    res.on('close', () => {
      clearInterval(heartbeat);
      screens.delete(res);
    });
  }
  function send(room: Room, user: string, data: unknown) {
    const parsed = reaction.safeParse(data);
    if (!parsed.success) return 'Reação desconhecida.';
    const p = room.state.players.find((p) => p.id === room.links[user]);
    if (!p || room.state.finished || room.state.reactionsMuted)
      return 'Reações indisponíveis nesta mesa.';
    const { kind } = parsed.data;
    if (!p.active && kind === 'allin') return 'Só quem está em jogo pode anunciar all-in.';
    const now = Date.now();
    for (const [id, time] of sent) if (now - time >= reactionDelay) sent.delete(id);
    if (sent.has(p.id)) return 'Espere alguns segundos pra reagir de novo.';
    let count = 0;
    for (const [res, allowed] of screens) {
      if (!allowed()) {
        res.end();
        continue;
      }
      res.write('data: ' + JSON.stringify({ kind, id: p.id }) + '\n\n');
      count++;
    }
    if (!count) return 'Abra o modo TV com as reações ligadas.';
    sent.set(p.id, now);
  }
  return { watch, send };
}
