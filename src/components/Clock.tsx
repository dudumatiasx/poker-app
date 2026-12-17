import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { TableTV } from './TableTV';
import { useSeconds } from '../hooks/useTournament';
import { mmss } from '../utils/format';
import { blinds } from '../utils/game';
import {
  playCountdownBeep,
  playEliminationBeep,
  playLevelEndBeep,
  speakLevelAnnouncement,
  unlock,
} from '../utils/sound';
import { ConfirmButton, type GameProps } from './Common';

export function Clock(props: GameProps & { tv: boolean; exit: () => void }) {
  const { s, view, send, offset, tv, exit } = props;
  const host = view.role === 'host';
  const seconds = useSeconds(s, offset);
  const index = s.currentLevel;
  const level = s.blinds[index];
  const next = s.blinds[index + 1];
  const running = !!s.timer.endsAt;
  const [sound, setSound] = useState(host);
  const [event, setEvent] = useState('');
  const previous = useRef(s);

  useEffect(() => {
    const old = previous.current;
    previous.current = s;
    if (old.currentLevel !== s.currentLevel) {
      setEvent(level.label + ' · ' + blinds(level));
      if (sound && !(tv && (level.kind === 'break' || old.blinds[old.currentLevel]?.kind === 'break'))) {
        playLevelEndBeep();
        speakLevelAnnouncement(level.label);
      }
    } else if (!tv) {
      const out = s.players.find((p) => !p.active && old.players.find((o) => o.id === p.id)?.active);
      if (out) {
        setEvent(out.name + ' saiu do jogo');
        if (sound) playEliminationBeep();
      }
    }
  }, [s, level, sound, tv]);
  useEffect(() => {
    if (!event) return;
    const timeout = setTimeout(() => setEvent(''), 3500);
    return () => clearTimeout(timeout);
  }, [event]);
  useEffect(() => {
    if (running && sound && seconds > 0 && seconds <= 10) playCountdownBeep(seconds);
  }, [running, sound, seconds]);
  useEffect(() => {
    if (!tv) return;

    const change = () => {
      if (!document.fullscreenElement) exit();
    };
    document.addEventListener('fullscreenchange', change);

    return () => {
      document.removeEventListener('fullscreenchange', change);
    };
  }, [tv, exit]);

  const status = (
    <div className="cluster">
      <span className="level">{level.label}</span>
      <span className={'status' + (running ? ' live' : '')}>
        {s.finished ? 'Encerrado' : running ? 'Em jogo' : seconds === 0 ? 'Fim dos níveis' : 'Pausado'}
      </span>
    </div>
  );
  const audio = (
    <button
      className="icon plain"
      aria-label={sound ? 'Desligar som' : 'Ligar som'}
      onClick={() => {
        unlock();
        setSound(!sound);
      }}
    >
      {sound ? <Volume2 /> : <VolumeX />}
    </button>
  );
  const timer = (
    <div className="time-block">
      <div className={'digits' + (seconds <= 10 ? ' red' : '')}>{mmss(seconds)}</div>
      <div className="progress">
        <div style={{ width: Math.min(100, (seconds / level.durationMinutes / 60) * 100) + '%' }} />
      </div>
      <div className="blind-pair">
        <div>
          <small>Blinds atuais</small>
          <strong>{blinds(level)}</strong>
        </div>
        <div>
          <small>Próximos blinds</small>
          <strong>{blinds(next)}</strong>
        </div>
      </div>
    </div>
  );
  const controls = host && !s.finished && (
    <div className="controls">
      <button
        className="icon"
        aria-label="Nível anterior"
        disabled={!index}
        onClick={() => send({ type: 'goto', index: index - 1 })}
      >
        <ChevronLeft />
      </button>
      <button
        className="primary"
        disabled={!seconds}
        onClick={() => {
          if (sound) unlock();
          void send({ type: 'clock', op: running ? 'pause' : 'start' });
        }}
      >
        {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        {running ? 'Pausar' : seconds === level.durationMinutes * 60 ? 'Iniciar' : 'Continuar'}
      </button>
      <button
        className="icon"
        aria-label="Próximo nível"
        disabled={!next}
        onClick={() => send({ type: 'goto', index: index + 1 })}
      >
        <ChevronRight />
      </button>
      {tv && (
        <>
          <button
            aria-label="Tirar um minuto"
            disabled={seconds <= 60}
            onClick={() => send({ type: 'adjust', minutes: -1 })}
          >
            −1 min
          </button>
          <button
            aria-label="Adicionar um minuto"
            disabled={seconds > 179 * 60}
            onClick={() => send({ type: 'adjust', minutes: 1 })}
          >
            +1 min
          </button>
        </>
      )}
      <ConfirmButton
        className="icon"
        label="Reiniciar relógio"
        message="Voltar ao início deste nível e pausar?"
        onConfirm={() => send({ type: 'clock', op: 'reset' })}
      >
        <RotateCcw />
      </ConfirmButton>
    </div>
  );

  if (tv)
    return (
      <TableTV
        {...props}
        seconds={seconds}
        status={status}
        audio={audio}
        sound={sound}
        timer={timer}
        controls={controls}
        announcement={event}
      />
    );
  return (
    <section className="panel clock">
      <div className="row">
        {status}
        {audio}
      </div>
      {timer}
      {controls}
      {event && (
        <div role="status" className="announcement">
          {event}
        </div>
      )}
    </section>
  );
}
