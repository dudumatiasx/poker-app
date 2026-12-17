import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ChevronRight, Crown, Mic, Music2, Radio, Undo2 } from 'lucide-react';
import { brl, chips, mmss } from '../utils/format';
import { total, prizeSplit, prizes, summary, blinds } from '../utils/game';
import { moments, rebuys, valid, type Moment } from '../utils/moments';
import { sceneNames, scenes, type Scene } from '../utils/show';
import { playCue, type Mix } from '../utils/mixer';
import { Avatar } from './ProfilePhoto';
import { LiveReactions } from './Reactions';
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
  bubble: 5100,
  pause: 4000,
  back: 3800,
  rebuy: 4200,
  addon: 3200,
};
const demoPlayers: Player[] = ['Dudu', 'Rafa', 'Bia', 'Leo'].map((name, i) => ({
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
}: Props & { mix: Mix; change: (k: keyof Mix) => void; preview: (kind: Scene) => void }) {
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
        {scenes.map((kind) => (
          <button key={kind} onClick={() => preview(kind)}>
            {sceneNames[kind]} <ChevronRight />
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

function Content({ m, s }: { m: Moment; s: Props['s'] }) {
  const { kind, demo } = m;
  const { pool, ranking } = summary(s);
  const players = demo ? demoPlayers : ranking;
  const p = demo ? players[0] : players.find((o) => o.id === m.id);
  const by = demo ? players[1] : players.find((o) => o.id === p?.knockedOutBy);
  const label = sceneNames[kind];
  const pot = demo ? 900 : pool;
  const payout = prizes(pot, prizeSplit(s));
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
        <small>{kind === 'three' ? 'Reta final' : 'Heads-up'}</small>
        <h2>{label}</h2>
        <Lineup players={players.slice(0, kind === 'three' ? 3 : 2)} />
        <p>{brl(pot)} em jogo</p>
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
          : kind === 'bubble'
            ? 'Mais uma queda e todo mundo entra na premiação.'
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

function Play({ m, skip, mix, props }: { m: Moment; skip: () => void; mix: Mix; props: Props }) {
  const { s, seconds, sound, view, send, fun } = props;
  const { kind, demo } = m;
  const active = fun || !!demo;
  const player = demo ? demoPlayers[0] : s.players.find((p) => p.id === m.id);
  const compact = !active || kind === 'rebuy' || kind === 'addon';
  const skipRef = useRef(skip);
  skipRef.current = skip;
  useEffect(() => {
    let timer: number;
    let longest = 0;
    const closeAfter = (ms: number) => {
      if (ms <= longest) return;
      longest = ms;
      clearTimeout(timer);
      timer = window.setTimeout(
        () => skipRef.current(),
        Math.min(11000, ms) - (performance.now() - started),
      );
    };
    const base = active ? duration[kind] : 2600;
    const started = performance.now();
    closeAfter(base);
    const stop = sound && active ? playCue(kind, mix, { id: m.id, demo, hold: closeAfter }) : undefined;
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [m, sound, active, mix.music, mix.voice, mix.personal, kind, demo]);
  if (compact)
    return (
      <div className="tv-flash" data-scene={kind} role="status">
        {player && <Avatar {...player} />}
        <div>
          <strong>
            {kind === 'ko' ? 'Eliminado' : sceneNames[kind]}{' '}
            {active && kind === 'rebuy' && '×' + (demo ? 2 : player ? rebuys(player) : 1)}
          </strong>
          <p>
            {player?.name}
            {player && kind !== 'ko' && ' · ' + brl(demo ? 150 : total(s, player))}
          </p>
        </div>
        <button onClick={skip}>Fechar</button>
      </div>
    );
  return (
    <div className={'showtime ' + (kind === 'ko' ? 'tv-out' : '')} data-scene={kind}>
      <Suspense fallback={null}>
        <Casino gold={kind === 'champ' || kind === 'three'} />
      </Suspense>
      <div className="show-body" role="status">
        <Content m={m} s={s} />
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
  const { s, fun, settings, close, sound, view } = props;
  const [mix, setMix] = useState<Mix>(() => ({
    music: localStorage.getItem('tv-music') !== 'off',
    voice: localStorage.getItem('tv-voice') !== 'off',
    personal: localStorage.getItem('tv-personal') !== 'off',
  }));
  const [queue, setQueue] = useState<Moment[]>([]);
  const prev = useRef(s);
  const m = queue[0];
  useEffect(() => {
    const updates = moments(prev.current, s);
    prev.current = s;
    setQueue((q) =>
      [...q.filter((event) => valid(event, s) && (!event.demo || !updates.length)), ...updates].filter(
        (event) =>
          fun || event.kind === 'ko' || event.kind === 'rebuy' || event.kind === 'addon' || event.demo,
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
          preview={(kind) => {
            close();
            setQueue([{ kind, demo: true }]);
          }}
        />
      )}
      {fun && !s.finished && !s.reactionsMuted && (
        <LiveReactions
          players={s.players}
          audible={sound && mix.voice && !m}
          blocked={settings}
          duringScene={!!m}
        />
      )}
      {m && valid(m, s) && (
        <Play
          key={m.kind + (m.id || '')}
          m={m}
          props={props}
          mix={{ ...mix, personal: mix.personal && !!view.narrator }}
          skip={() => setQueue((q) => q.filter((o) => o !== m))}
        />
      )}
    </>
  );
}
