import { StageFX } from './StageFX';
import { TableSpotlight } from './Spotlight';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ChevronRight, Crown, LockKeyhole, Mic, Music2, Radio, Undo2 } from 'lucide-react';
import { brl, chips, mmss } from '../utils/format';
import { total, prizeSplit, prizes, summary, blinds } from '../utils/game';
import { SeatAnnouncement } from './Seating';
import { moments, rebuys, valid, type Moment, type SceneMoment } from '../utils/moments';
import {
  sceneNames,
  scenes,
  reactions,
  reactionNames,
  rebuyNames,
  type Reaction,
  type Scene,
} from '../utils/show';
import { playCue, type Mix } from '../utils/mixer';
import { Avatar } from './ProfilePhoto';
import { LiveReactions, ReactionPreview } from './Reactions';
import { Modal, type GameProps } from './Common';
import type { Player } from '../types';
const Casino = lazy(() => import('./Casino').catch(() => ({ default: () => <></> })));

type Props = GameProps & {
  seconds: number;
  sound: boolean;
  fun: boolean;
  settings: boolean;
  close: () => void;
};
const duration: Record<Scene, number> = {
  ko: 6800,
  three: 5500,
  duel: 5400,
  champ: 7100,
  start: 4800,
  bubble: 5700,
  burst: 4900,
  freeze: 3800,
  pause: 4000,
  back: 3800,
  rebuy: 4650,
  addon: 3200,
};
const demoPlayers: Player[] = [
  'Dudu',
  'Rafa',
  'Bia',
  'Leo',
  'Carol',
  'Gui',
  'Nina',
  'Luan',
  'Mari',
].map((name, i) => ({
  name,
  id: String(i),
  active: true,
  boughtIn: true,
  rebuys25: 0,
  rebuys50: 0,
  addon: false,
}));

function Settings({
  s,
  view,
  close,
  send,
  mix,
  change,
  preview,
  reaction,
}: Props & {
  mix: Mix;
  change: (k: keyof Mix) => void;
  preview: (kind: Scene | 'final', stamp?: number) => void;
  reaction: (kind: Reaction) => void;
}) {
  return (
    <Modal close={close} title="Som e efeitos">
      <div className="show-settings">
        <label>
          <Music2 /> Música das vinhetas
          <input type="checkbox" checked={mix.music} onChange={() => change('music')} />
        </label>
        <label>
          <Mic /> Locutor e vozes das reações
          <input type="checkbox" checked={mix.voice} onChange={() => change('voice')} />
        </label>
        {view.role === 'host' && (
          <>
            <label>
              <Mic /> Narrar apelidos com ElevenLabs V4
              <input
                type="checkbox"
                disabled={!view.narrator || !mix.voice}
                checked={!!view.narrator && mix.personal}
                onChange={() => change('personal')}
              />
            </label>
            <p>
              {view.narrator
                ? 'Envia os apelidos citados à ElevenLabs. Cada fala nova usa créditos. A prévia usa áudios prontos.'
                : 'Configure ELEVENLABS_KEY no servidor para narrar apelidos. As falas prontas já funcionam.'}
            </p>
            {!s.finished && (
              <label>
                <Radio /> Permitir reações dos celulares
                <input
                  type="checkbox"
                  checked={!s.reactionsMuted}
                  onChange={() => send({ type: 'muteReactions', muted: !s.reactionsMuted })}
                />
              </label>
            )}
          </>
        )}
      </div>
      <div>
        <h3>Testar na TV</h3>
        <p>Prévia com jogadores fictícios. A partida continua.</p>
      </div>
      <div className="scene-menu">
        <button onClick={() => preview('final')}>
          Mesa final <Crown />
        </button>
        {scenes
          .filter((kind) => kind !== 'rebuy')
          .map((kind) => (
            <button key={kind} onClick={() => preview(kind)}>
              {sceneNames[kind]} <ChevronRight />
            </button>
          ))}
      </div>
      <div>
        <h3>Testar rebuys</h3>
        <p>O efeito aumenta a cada rebuy do mesmo jogador.</p>
      </div>
      <div className="scene-menu test-rebuys">
        {rebuyNames.map((label, i) => (
          <button key={label} onClick={() => preview('rebuy', i + 1)}>
            {i + 1}º rebuy <ChevronRight />
          </button>
        ))}
      </div>
      <div>
        <h3>Testar reações</h3>
        <p>Prévia só nesta TV, sem enviar para a mesa.</p>
      </div>
      <div className="scene-menu test-reactions">
        {reactions.map((kind) => (
          <button key={kind} data-reaction={kind} onClick={() => reaction(kind)}>
            {reactionNames[kind]}
            <ChevronRight />
          </button>
        ))}
      </div>
    </Modal>
  );
}

function Lineup({
  players,
  podium = false,
  payouts = [],
}: {
  players: Player[];
  podium?: boolean;
  payouts?: number[];
}) {
  return (
    <div className={'show-lineup' + (podium ? ' podium' : '')}>
      {players.map((p, i) => (
        <div key={p.id}>
          <Avatar {...p} />
          <b>{p.name}</b>
          {podium && (
            <small>
              {i + 1}º{payouts[i] !== undefined ? ' · ' + brl(payouts[i]) : ''}
            </small>
          )}
        </div>
      ))}
    </div>
  );
}

function Content({ m, s, bursting }: { m: SceneMoment; bursting: boolean; s: Props['s'] }) {
  const { kind, demo } = m;
  const { pool, ranking } = summary(s);
  const players = demo ? demoPlayers : ranking;
  const p = demo ? players[0] : players.find((o) => o.id === m.id);
  const by = demo ? players[1] : players.find((o) => o.id === p?.knockedOutBy);
  const label = sceneNames[kind];
  const pot = demo ? 900 : pool;
  const payout = prizes(pot, demo ? [50, 30, 20] : prizeSplit(s));
  const count = demo ? 4 : ranking.filter((o) => o.active).length;
  if (kind === 'bubble')
    return (
      <>
        <small>
          {count === 3 ? 'Top 3' : count === 2 ? 'Heads-up' : count + ' em jogo'} ·{' '}
          {payout.length === 1 ? '1 prêmio' : payout.length + ' prêmios'}
        </small>
        <h2>
          Na <em>bolha</em>
        </h2>
        {count <= 3 && (
          <div className="bubble-faces">
            {players.slice(0, count).map((person) => (
              <Avatar key={person.id} {...person} />
            ))}
          </div>
        )}
        <p>{s.registration && !demo ? 'Inscrições abertas' : 'Só falta uma queda.'}</p>
      </>
    );
  if (kind === 'burst')
    return (
      <>
        <small>{brl(pot)} em jogo</small>
        <h2>
          A bolha <em>estourou!</em>
        </h2>
        <p>{demo ? 3 : count} jogadores na premiação</p>
      </>
    );
  if (kind === 'ko' && p)
    return (
      <>
        <div className="target">
          <Avatar {...p} />
        </div>
        <h2>
          Se <em>fodeu!</em>
        </h2>
        <strong>{p.name}</strong>
        <p>
          {demo ? 4 : ranking.indexOf(p) + 1}º lugar{by && ' · ' + by.name + ' levou as fichas'}
        </p>
        <small>
          {brl(demo ? 150 : total(s, p))} investidos · {demo ? 2 : rebuys(p)}{' '}
          {!demo && rebuys(p) === 1 ? 'rebuy' : 'rebuys'}
        </small>
      </>
    );
  if (kind === 'champ')
    return (
      <>
        <Crown />
        <h2>{label}</h2>
        <Lineup players={players.slice(0, 3)} podium payouts={payout} />
      </>
    );
  if (kind === 'three' || kind === 'duel')
    return (
      <>
        <small>
          {bursting ? 'A bolha estourou!' : kind === 'three' ? 'Reta final' : 'Heads-up'}
        </small>
        <h2>{label}</h2>
        <Lineup players={players.slice(0, kind === 'three' ? 3 : 2)} />
        <p>
          {bursting ? 'Todos na premiação · ' : ''}
          {brl(pot)} em jogo
        </p>
      </>
    );
  const level = s.blinds[s.currentLevel];
  return (
    <>
      <small>♠　♥　♣　♦</small>
      <h2>{label}</h2>
      <p>
        {kind === 'start'
          ? (demo ? 9 : players.length) + ' jogadores · ' + brl(pot)
          : kind === 'pause'
            ? (demo ? 10 : level.durationMinutes) +
              ' minutos · Depois ' +
              blinds(s.blinds[s.currentLevel + 1])
            : 'Blinds ' + blinds(level)}
      </p>
      {kind === 'start' && <small>{chips(s.startingStack)} fichas por jogador</small>}
    </>
  );
}

function Play({
  m,
  skip,
  mix,
  props,
}: {
  m: SceneMoment;
  skip: () => void;
  mix: Mix;
  props: Props;
}) {
  const { s, seconds, sound, view, send, fun } = props;
  const { kind, demo } = m;
  const active = fun || !!demo;
  const player =
    kind === 'freeze' ? undefined : demo ? demoPlayers[0] : s.players.find((p) => p.id === m.id);
  const bursting =
    kind === 'burst' || (!!m.paid && !s.registration && m.paid === s.percentages.length);
  const fx = bursting
    ? 'burst'
    : kind === 'bubble' || kind === 'ko' || kind === 'three' || kind === 'champ' || kind === 'duel'
      ? kind
      : null;
  const count = kind === 'rebuy' ? (m.stamp ?? 1) : 0;
  const spotlight = active && (kind === 'rebuy' || kind === 'addon' || kind === 'freeze');
  const [leaving, setLeaving] = useState(false);
  const skipRef = useRef(skip);
  skipRef.current = skip;
  useEffect(() => {
    let timer: number, fade: number;
    let longest = 0;
    const closeAfter = (ms: number) => {
      if (ms <= longest) return;
      longest = ms;
      clearTimeout(timer);
      const remaining = Math.min(11000, ms) - (performance.now() - started);
      if (spotlight) {
        clearTimeout(fade);
        setLeaving(false);
        fade = window.setTimeout(() => setLeaving(true), remaining - 260);
      }
      timer = window.setTimeout(() => skipRef.current(), remaining);
    };
    const base = active ? duration[kind] : 2600;
    const started = performance.now();
    closeAfter(base);
    const stop =
      sound && active
        ? playCue(kind, mix, { id: m.id, demo, burst: bursting, rebuy: count, hold: closeAfter })
        : undefined;
    return () => {
      clearTimeout(timer);
      clearTimeout(fade);
      stop?.();
    };
  }, [
    m,
    sound,
    active,
    mix.music,
    mix.voice,
    mix.personal,
    kind,
    demo,
    bursting,
    count,
    spotlight,
  ]);
  if (spotlight) {
    const person =
      demo && player ? { ...player, rebuys50: count, addon: kind === 'addon' } : player;
    return (
      <TableSpotlight
        kind={kind}
        player={person}
        count={count}
        amount={person ? brl(total(s, person)) : ''}
        skip={skip}
        demo={demo}
        leaving={leaving}
      />
    );
  }
  if (!active)
    return (
      <div className="tv-flash" data-scene={kind} role="status">
        {kind === 'freeze' && <LockKeyhole />}
        {player && <Avatar {...player} />}
        <div>
          <strong>{kind === 'ko' ? 'Eliminado' : sceneNames[kind]}</strong>
          <p>
            {kind === 'freeze' ? 'Agora é uma vida só.' : player?.name}
            {player && kind !== 'ko' && ' · ' + brl(demo ? 150 : total(s, player))}
          </p>
        </div>
        <button onClick={skip}>Fechar</button>
      </div>
    );
  return (
    <div className={'showtime ' + (kind === 'ko' ? 'tv-out' : '')} data-scene={kind}>
      {kind !== 'bubble' && kind !== 'burst' && (
        <Suspense fallback={null}>
          <Casino gold={kind === 'champ' || kind === 'three'} />
        </Suspense>
      )}
      {fx && <StageFX kind={fx} />}
      <div className="show-body" role="status" data-burst={bursting}>
        <Content m={m} s={s} bursting={bursting} />
      </div>
      <div className="show-corner">
        {demo ? 'Prévia' : s.finished ? 'Resultado' : s.blinds[s.currentLevel].label}{' '}
        {!s.finished && <b>{mmss(seconds)}</b>}
      </div>
      <div className="show-controls">
        {!demo && kind === 'ko' && view.role === 'host' && player && (
          <button onClick={() => send({ type: 'player', id: player.id, op: 'restore' })}>
            <Undo2 />
            Desfazer
          </button>
        )}
        <button onClick={skip}>
          Pular <ChevronRight />
        </button>
      </div>
    </div>
  );
}

export function TVMoments(props: Props) {
  const { s, fun, settings, close, sound, view, seconds } = props;
  const [mix, setMix] = useState<Mix>(() => ({
    music: localStorage.getItem('tv-music') !== 'off',
    voice: localStorage.getItem('tv-voice') !== 'off',
    personal: localStorage.getItem('tv-personal') !== 'off',
  }));
  const [queue, setQueue] = useState<Moment[]>([]);
  const [sample, setSample] = useState<Reaction>();
  const prev = useRef(s);
  const m = queue[0];
  useEffect(() => {
    if (settings) {
      setSample(undefined);
      setQueue((q) => q.filter((event) => !event.demo));
    }
  }, [settings]);
  useEffect(() => {
    const updates = moments(prev.current, s);
    prev.current = s;
    if (updates.length) setSample(undefined);
    setQueue((q) =>
      [
        ...q.filter((event) => valid(event, s) && (!event.demo || !updates.length)),
        ...updates,
      ].filter(
        (event) =>
          fun ||
          event.kind === 'tables' ||
          event.kind === 'ko' ||
          event.kind === 'rebuy' ||
          event.kind === 'addon' ||
          event.demo,
      ),
    );
  }, [s, fun]);
  useEffect(() => {
    if (fun) void import('./Casino').catch(() => {});
  }, [fun]);
  const change = (key: keyof Mix) => {
    localStorage.setItem('tv-' + key, mix[key] ? 'off' : 'on');
    setMix({ ...mix, [key]: !mix[key] });
  };
  return (
    <>
      {settings && (
        <Settings
          {...props}
          mix={mix}
          change={change}
          preview={(kind, stamp) => {
            close();
            setSample(undefined);
            setQueue((q) => [
              kind === 'final'
                ? { kind: 'tables', stamp: -1, demo: true }
                : { kind, stamp, demo: true },
              ...q.filter((o) => !o.demo),
            ]);
          }}
          reaction={(kind) => {
            close();
            setQueue((q) => q.filter((o) => !o.demo));
            setSample(kind);
          }}
        />
      )}
      {sample && !settings && !m && (
        <ReactionPreview
          key={sample}
          players={demoPlayers.slice(0, 2)}
          kind={sample}
          audible={sound && mix.voice}
          done={() => setSample(undefined)}
        />
      )}
      {fun && !s.finished && !s.reactionsMuted && (
        <LiveReactions
          s={s}
          audible={sound && mix.voice && !m}
          blocked={settings || !!sample}
          duringScene={!!m}
        />
      )}
      {m?.kind === 'tables' && valid(m, s) && (
        <SeatAnnouncement
          key={m.stamp}
          s={
            m.demo
              ? {
                  ...s,
                  players: demoPlayers,
                  seating: {
                    tables: [demoPlayers.map((p) => p.id)],
                    update: { version: -1, kind: 'final', moves: [] },
                  },
                }
              : s
          }
          demo={m.demo}
          celebrate={fun || !!m.demo}
          music={sound && mix.music}
          seconds={seconds}
          skip={() => setQueue((q) => q.filter((o) => o !== m))}
        />
      )}
      {m && m.kind !== 'tables' && valid(m, s) && (
        <Play
          key={m.kind + (m.id || '') + ':' + m.stamp}
          m={m}
          props={props}
          mix={{ ...mix, personal: mix.personal && !!view.narrator }}
          skip={() => setQueue((q) => q.filter((o) => o !== m))}
        />
      )}
    </>
  );
}
