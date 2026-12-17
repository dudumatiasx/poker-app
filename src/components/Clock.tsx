import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useSeconds } from '../hooks/useTournament';
import { brl, mmss } from '../utils/format';
import { blinds, summary } from '../utils/game';
import {
  playCountdownBeep,
  playEliminationBeep,
  playLevelEndBeep,
  speakLevelAnnouncement,
  unlock,
} from '../utils/sound';
import type { GameProps } from './Common';

export function inviteUrl(code: string) {
  return location.origin + '/?sala=' + code;
}

export function Clock({
  s,
  view,
  send,
  offset,
  tv,
  exit,
}: GameProps & { tv: boolean; exit: () => void }) {
  const host = view.role === 'host';
  const seconds = useSeconds(s, offset);
  const index = s.currentLevel;
  const level = s.blinds[index];
  const next = s.blinds[index + 1];
  const running = !!s.timer.endsAt;
  const [sound, setSound] = useState(host);
  const [event, setEvent] = useState('');
  const previous = useRef(s);
  const { active, pool } = summary(s);

  useEffect(() => {
    const old = previous.current;
    previous.current = s;
    if (old.currentLevel !== s.currentLevel) {
      setEvent(level.label + ' · ' + blinds(level));
      if (sound) {
        playLevelEndBeep();
        speakLevelAnnouncement(level.label);
      }
    } else {
      const out = s.players.find((p) => !p.active && old.players.find((o) => o.id === p.id)?.active);
      if (out) {
        setEvent(out.name + ' saiu do jogo');
        if (sound) playEliminationBeep();
      }
    }
  }, [s, level, sound]);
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
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exit();
    };
    const change = () => {
      if (!document.fullscreenElement) exit();
    };
    document.addEventListener('fullscreenchange', change);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', change);
    };
  }, [tv, exit]);

  return (
    <section className={'panel clock' + (tv ? ' tv' : '')}>
      <div className="row">
        <div className="cluster">
          <span className="level">{level.label}</span>
          <span className={'status' + (running ? ' live' : '')}>
            {s.finished
              ? 'Encerrado'
              : running
                ? 'Em jogo'
                : seconds === 0
                  ? 'Fim dos níveis'
                  : 'Pausado'}
          </span>
        </div>
        <div className="cluster">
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
          {tv && host && view.queue.length > 0 && (
            <button className="primary" onClick={exit}>
              {view.queue.length} pedido(s)
            </button>
          )}
          {tv && (
            <button onClick={exit}>
              <X /> Sair do modo TV
            </button>
          )}
        </div>
      </div>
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
      {tv && (
        <div className="screen-stats">
          <span>
            {active} de {s.players.length} em jogo
          </span>
          <strong>{brl(pool)}</strong>
          {s.registration && !s.finished && (
            <div className="cluster">
              {view.code}
              <QRCodeSVG size={92} marginSize={3} value={inviteUrl(view.code!)} />
            </div>
          )}
        </div>
      )}
      {host && !s.finished && (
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
          <button
            className="icon"
            aria-label="Reiniciar relógio"
            onClick={() =>
              confirm('Voltar ao início deste nível e pausar?') && send({ type: 'clock', op: 'reset' })
            }
          >
            <RotateCcw />
          </button>
        </div>
      )}
      {event && (
        <div role="status" className="announcement">
          {event}
        </div>
      )}
    </section>
  );
}
