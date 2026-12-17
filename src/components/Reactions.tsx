import { useEffect, useRef, useState } from 'react';
import { AlarmClock, Drama, Flame, HandCoins, Radio, Spade, Video } from 'lucide-react';
import { reactionDelay, reactionNames, reactions, type Reaction } from '../utils/show';
import type { Player } from '../types';
import { Avatar } from './ProfilePhoto';
import { playCue } from '../utils/mixer';

const icons = { call: HandCoins, bluff: Drama, var: Video, allin: Spade, slow: AlarmClock, nice: Flame };
export function ReactionPad({ active }: { active: boolean }) {
  const [until, setUntil] = useState(0);
  const [message, setMessage] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (!seconds) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [until, seconds]);
  async function press(kind: Reaction) {
    setWaiting(true);
    try {
      const res = await fetch('/api/reactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind }),
        signal: AbortSignal.timeout(4000),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setMessage(data.error || 'TV indisponível.');
        return;
      }
      setMessage('');
      setNow(Date.now());
      setUntil(Date.now() + reactionDelay);
      navigator.vibrate?.(24);
    } catch {
      setMessage('Falha ao enviar pra TV.');
    } finally {
      setWaiting(false);
    }
  }
  return (
    <div className="reaction-pad">
      <div className="row">
        <strong>
          <Radio /> Reagir na TV
        </strong>
        <small role="status">{seconds ? 'Enviado · ' + seconds + 's' : 'Ao vivo'}</small>
      </div>
      <div className="reaction-keys">
        {reactions.map((kind) => {
          const Icon = icons[kind];
          return (
            <button
              key={kind}
              data-reaction={kind}
              disabled={waiting || !!seconds || (!active && kind === 'allin')}
              onClick={() => press(kind)}
            >
              <Icon />
              {reactionNames[kind]}
            </button>
          );
        })}
      </div>
      {message && <p role="alert">{message}</p>}
      <small>As reações não registram apostas.</small>
    </div>
  );
}

type Chorus = { kind: Reaction; ids: string[]; at: number };
export function LiveReactions({
  players,
  audible,
  blocked,
  duringScene,
}: {
  players: Player[];
  audible: boolean;
  blocked: boolean;
  duringScene: boolean;
}) {
  const [chorus, setChorus] = useState<Chorus[]>([]);
  const current = chorus[0];
  const heard = useRef<number>();
  const paused = useRef(blocked);
  paused.current = blocked;
  useEffect(() => {
    const feed = new EventSource('/api/reactions');
    feed.onmessage = (event) => {
      if (paused.current) return;
      const { kind, id } = JSON.parse(event.data);
      if (!reactions.includes(kind)) return;
      const at = Date.now();
      setChorus((queue) => {
        const same = queue.find((q) => q.kind === kind);
        if (same)
          return queue.map((q) => (q !== same ? q : { ...q, ids: [...new Set([...q.ids, id])] }));
        return queue.length >= 2 ? queue : [...queue, { kind, ids: [id], at }];
      });
    };
    return () => feed.close();
  }, []);
  useEffect(() => {
    if (blocked) setChorus([]);
  }, [blocked]);
  useEffect(() => {
    if (!current) return;
    const timeout = setTimeout(() => setChorus((q) => q.slice(1)), 3400);
    return () => clearTimeout(timeout);
  }, [current?.at]);
  useEffect(() => {
    if (!current || blocked || !audible || heard.current === current.at) return;
    heard.current = current.at;
    return playCue(current.kind, { music: false, personal: false, voice: true });
  }, [current?.at, audible, blocked]);
  if (!current || blocked) return null;
  const group = players.filter((p) => current.ids.includes(p.id));
  if (!group.length) return null;
  const Icon = icons[current.kind];
  return (
    <div
      className={duringScene ? 'chorus side' : 'chorus'}
      key={current.at}
      data-reaction={current.kind}
      role="status"
    >
      <div className="chorus-faces">
        {group.slice(0, 3).map((p) => (
          <Avatar {...p} key={p.id} />
        ))}
      </div>
      <div>
        <small>
          {group
            .slice(0, 3)
            .map((p) => p.name)
            .join(' + ')}
          {group.length > 3 ? ' + ' + (group.length - 3) : ''}
        </small>
        <b>{reactionNames[current.kind]}</b>
      </div>
      {group.length > 1 ? <strong key={group.length}>×{group.length}</strong> : <Icon />}
    </div>
  );
}
