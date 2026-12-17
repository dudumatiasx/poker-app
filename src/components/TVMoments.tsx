import { useEffect, useRef, useState } from 'react';
import { Coins, Undo2 } from 'lucide-react';
import type { Player, TournamentState } from '../types';
import { mmss } from '../utils/format';
import { playEliminationBeep } from '../utils/sound';
import { Avatar } from './ProfilePhoto';
import type { GameProps } from './Common';

const jokes = [
  'Promovido a comentarista oficial da mesa.',
  'Foi de all-in e voltou de Uber.',
  'O blefe era bom. A plateia não comprou.',
  'Acabaram as fichas. Sobraram as desculpas.',
  'Agora vale espiar a mão de todo mundo.',
  'O baralho pediu um tempo na relação.',
  'A próxima mão é pra pegar o salgadinho.',
];

type Moment = { id: string; out?: number; line: string };
const rebuys = (p: Player) => p.rebuys25 + p.rebuys50;

// Compare snapshots so opening the TV never replays old eliminations.
function changes(old: TournamentState, s: TournamentState, ranking: Player[]): Moment[] {
  const moments: Moment[] = [];
  for (const p of s.players) {
    const before = old.players.find((o) => o.id === p.id);
    if (!before) continue;
    if (before.active && !p.active) {
      const position = ranking.indexOf(p) + 1;
      const line =
        position === 2
          ? 'Bateu na trave. E a trave deu call.'
          : position === s.percentages.length + 1 && !s.registration
            ? 'Estourou a bolha. Trouxe o sabão?'
            : jokes[(s.players.length - position) % jokes.length];
      moments.push({ id: p.id, out: p.eliminatedAt, line });
    } else if (p.active && rebuys(p) > rebuys(before)) {
      moments.push({
        id: p.id,
        line: rebuys(p) === 1 ? 'Rebuy! A segunda vida chegou.' : 'Mais um rebuy! Já pode pedir música.',
      });
    }
  }
  return moments.sort((a, b) => (a.out ?? Infinity) - (b.out ?? Infinity));
}

export function TVMoments({
  s,
  send,
  view,
  seconds,
  fun,
  sound,
  ranking,
}: GameProps & {
  seconds: number;
  fun: boolean;
  sound: boolean;
  ranking: Player[];
}) {
  const previous = useRef(s);
  const [queue, setQueue] = useState<Moment[]>([]);
  const moment = queue[0];
  const sounded = useRef<Moment>();
  useEffect(() => {
    const updates = changes(previous.current, s, ranking);
    previous.current = s;
    setQueue((q) =>
      s.finished
        ? []
        : [...q, ...updates].filter((m) =>
            s.players.some((p) => p.id === m.id && p.eliminatedAt === m.out),
          ),
    );
  }, [s]);
  useEffect(() => {
    if (!moment) return;
    const timeout = setTimeout(
      () => setQueue((q) => q.filter((m) => m !== moment)),
      moment.out && fun ? 5000 : 3000,
    );
    return () => clearTimeout(timeout);
  }, [moment, fun]);
  useEffect(() => {
    if (!moment || sounded.current === moment) return;
    sounded.current = moment;
    if (moment.out && fun && sound) playEliminationBeep();
  }, [moment, sound, fun]);

  const player = ranking.find((p) => p.id === moment?.id);
  if (!moment || !player || s.finished || player.eliminatedAt !== moment.out) return null;
  const by = ranking.find((p) => p.id === player.knockedOutBy);
  const skip = () => setQueue((q) => q.filter((m) => m !== moment));
  if (!fun || !moment.out)
    return (
      <div className="tv-flash" role="status">
        {!moment.out && <Coins />} {player.name} ·{' '}
        {fun ? moment.line : moment.out ? 'Eliminado' : 'Rebuy'}
        <button onClick={skip}>Fechar</button>
      </div>
    );
  return (
    <div className="tv-out" key={moment.out + player.id}>
      <div className="tv-now">{mmss(seconds)}</div>
      <div className="tv-card" aria-hidden="true">
        <Avatar {...player} />
        <b>Eliminado</b>
      </div>
      <div role="status">
        <strong>{player.name}</strong>
        <p>{moment.line}</p>
        <small>
          {ranking.indexOf(player) + 1}º lugar{by && ' · ' + by.name + ' levou as fichas'}
        </small>
      </div>
      <div className="cluster">
        {view.role === 'host' && (
          <button onClick={() => send({ type: 'player', id: player.id, op: 'restore' })}>
            <Undo2 /> Desfazer
          </button>
        )}
        <button onClick={skip}>Pular</button>
      </div>
    </div>
  );
}
