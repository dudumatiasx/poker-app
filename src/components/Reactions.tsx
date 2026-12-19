import { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  Bomb,
  Clover,
  Drama,
  Flame,
  HandCoins,
  Laugh,
  LifeBuoy,
  Radio,
  Spade,
  Stamp,
  Video,
} from 'lucide-react';
import { reactionDelay, reactionMs, reactionNames, reactions, type Reaction } from '../utils/show';
import type { TournamentState, Player } from '../types';
import { seatOf } from '../utils/tables';
import { ReactionBanner } from './Spotlight';
import { playCue } from '../utils/mixer';

const icons = {
  call: HandCoins,
  bluff: Drama,
  var: Video,
  allin: Spade,
  slow: AlarmClock,
  nice: Flame,
  lucky: Clover,
  tilt: Bomb,
  river: LifeBuoy,
  stamp: Stamp,
  laugh: Laugh,
};
export function ReactionPad({ active }: { active: boolean }) {
  const [until, setUntil] = useState(0);
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState<Reaction>();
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
      setSent(kind);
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
              data-sent={!!seconds && sent === kind}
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

type Chorus = { kind: Reaction; ids: string[]; serial: number };
export function LiveReactions({
  s,
  audible,
  blocked,
  duringScene,
}: {
  s: TournamentState;
  audible: boolean;
  blocked: boolean;
  duringScene: boolean;
}) {
  const [chorus, setChorus] = useState<Chorus[]>([]);
  const current = chorus[0];
  const sequence = useRef(0);
  // A scene takes priority over a running reaction. Queue new arrivals until
  // the centre is free, without restarting a cut-off voice or animation.
  const playing = useRef<number>();
  useEffect(() => {
    if (duringScene && playing.current !== undefined) {
      const interrupted = playing.current;
      setChorus((q) => q.filter((item) => item.serial !== interrupted));
    }
    playing.current = !duringScene ? current?.serial : undefined;
  }, [duringScene, current?.serial]);
  const heard = useRef<number>();
  const paused = useRef(blocked);
  paused.current = blocked;
  useEffect(() => {
    const feed = new EventSource('/api/reactions');
    feed.onmessage = (event) => {
      if (paused.current) return;
      const { kind, id } = JSON.parse(event.data);
      if (!reactions.includes(kind)) return;
      // Separate reactions can arrive within the same millisecond.
      const serial = ++sequence.current;
      setChorus((queue) => {
        const same = queue.find((q) => q.kind === kind);
        if (same)
          return queue.map((q) => (q !== same ? q : { ...q, ids: [...new Set([...q.ids, id])] }));
        return queue.length >= 2 ? queue : [...queue, { kind, ids: [id], serial }];
      });
    };
    return () => feed.close();
  }, []);
  useEffect(() => {
    if (blocked) setChorus([]);
  }, [blocked]);
  useEffect(() => {
    if (!current || duringScene) return;
    const timeout = setTimeout(() => setChorus((q) => q.slice(1)), reactionMs);
    return () => clearTimeout(timeout);
  }, [current?.serial, duringScene]);
  useEffect(() => {
    if (!current || blocked || !audible || heard.current === current.serial) return;
    heard.current = current.serial;
    return playCue(current.kind, { music: false, personal: false, voice: true });
  }, [current?.serial, audible, blocked]);
  if (!current || blocked || duringScene) return null;
  const group = s.players.filter((p) => current.ids.includes(p.id));
  if (!group.length) return null;
  const tables =
    s.seating && s.seating.tables.length > 1
      ? [...new Set(group.map((p) => seatOf(s, p.id)?.table).filter(Boolean))]
      : [];
  return (
    <ReactionBanner
      key={current.serial}
      kind={current.kind}
      group={group}
      origin={tables.length ? (tables.length === 1 ? 'Mesa ' : 'Mesas ') + tables.join(' + ') : ''}
    />
  );
}

export function ReactionPreview({
  players,
  kind,
  audible,
  done,
}: {
  players: Player[];
  kind: Reaction;
  audible: boolean;
  done: () => void;
}) {
  const close = useRef(done);
  close.current = done;
  useEffect(() => {
    const timer = window.setTimeout(() => close.current(), reactionMs);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (audible) return playCue(kind, { voice: true, music: false, personal: false });
  }, [audible, kind]);
  return <ReactionBanner kind={kind} group={players} origin="Prévia" />;
}
