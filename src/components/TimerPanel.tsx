import type { BlindLevel } from '../types';
import { chips as fmtChips, mmss } from '../utils/format';

type Props = {
  current: BlindLevel;
  next?: BlindLevel;
  levelIndex: number;
  totalLevels: number;
  remainingSeconds: number;
  running: boolean;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onNext: () => void;
  onPrev: () => void;
  compact?: boolean;
};

export function TimerPanel({
  current, next, levelIndex, totalLevels, remainingSeconds, running,
  onStart, onPause, onReset, onNext, onPrev, compact,
}: Props) {
  const isBreak = current.kind === 'break';
  const isUrgent = running && remainingSeconds > 0 && remainingSeconds <= 10;

  return (
    <section className={`card-gold p-6 md:p-8 ${running ? 'pulse-gold' : ''}`}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="label">Estágio Atual</div>
          <div className="text-2xl md:text-3xl font-display text-gold-300">
            {current.label}
            <span className="text-neutral-500 text-base ml-2">({levelIndex + 1}/{totalLevels})</span>
          </div>
        </div>
        {isBreak && (
          <div className="chip bg-gold-500/20 text-gold-300 border border-gold-600/50 px-3 py-1 text-sm">
            ⏸ BREAK / ADD-ON
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="text-center md:text-left">
          <div className="label">Blinds Atuais</div>
          {isBreak ? (
            <div className="text-4xl font-display text-gold-300 mt-1">—</div>
          ) : (
            <div className="text-4xl md:text-5xl font-display text-gold-300 mt-1">
              {fmtChips(current.smallBlind!)} <span className="text-neutral-500">/</span> {fmtChips(current.bigBlind!)}
            </div>
          )}
        </div>

        <div className="text-center">
          <div className="label">Tempo Restante</div>
          {isUrgent && (
            <div className="mb-3 inline-flex items-center rounded-full border border-red-500/60 bg-red-500/15 px-4 py-1 text-sm font-black uppercase tracking-[0.35em] text-red-300 animate-pulse">
              Urgente
            </div>
          )}
          <div className={`font-display tabular-nums ${compact ? 'text-[8rem]' : 'text-7xl md:text-8xl'} leading-none
            ${remainingSeconds <= 60 && running ? 'text-red-400' : isBreak ? 'text-gold-200' : 'text-white'}`}>
            {mmss(remainingSeconds)}
          </div>
        </div>

        <div className="text-center md:text-right">
          <div className="label">Próximo</div>
          {next ? (
            <div className="mt-1">
              <div className="text-xl font-display text-neutral-200">{next.label}</div>
              {next.kind === 'level' && (
                <div className="text-gold-400 text-lg">{fmtChips(next.smallBlind!)} / {fmtChips(next.bigBlind!)}</div>
              )}
            </div>
          ) : (
            <div className="mt-1 text-neutral-500">—</div>
          )}
        </div>
      </div>

      <div className="divider my-6" />

      <div className="flex flex-wrap gap-2 justify-center">
        {!running ? (
          <button className="btn-gold px-6 py-3 text-lg" onClick={onStart}>▶ Iniciar</button>
        ) : (
          <button className="btn-ghost px-6 py-3 text-lg" onClick={onPause}>⏸ Pausar</button>
        )}
        <button className="btn-ghost" onClick={onReset}>⟳ Resetar</button>
        <button className="btn-ghost" onClick={onPrev} disabled={levelIndex === 0}>◀ Nível anterior</button>
        <button className="btn-ghost" onClick={onNext} disabled={levelIndex >= totalLevels - 1}>Próximo nível ▶</button>
      </div>
    </section>
  );
}
