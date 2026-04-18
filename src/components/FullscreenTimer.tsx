import type { BlindLevel } from '../types';
import { chips as fmtChips, mmss } from '../utils/format';

type Props = {
  current: BlindLevel;
  next?: BlindLevel;
  levelIndex: number;
  totalLevels: number;
  remainingSeconds: number;
  running: boolean;
  prizePool: string;
  activeCount: number;
  onStart: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
};

export function FullscreenTimer(p: Props) {
  const isBreak = p.current.kind === 'break';
  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-neutral-950 via-felt-900 to-neutral-950 flex flex-col">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="font-display text-gold-300 text-xl">GranSenzala Poker Night</div>
        <button className="btn-ghost" onClick={p.onClose}>✕ Fechar</button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="label text-gold-400">{p.current.label} · {p.levelIndex + 1}/{p.totalLevels}</div>
        {isBreak ? (
          <div className="mt-4 text-5xl md:text-7xl font-display text-gold-300">⏸ BREAK / ADD-ON</div>
        ) : (
          <div className="mt-4 text-6xl md:text-8xl font-display text-gold-300">
            {fmtChips(p.current.smallBlind!)} <span className="text-neutral-600">/</span> {fmtChips(p.current.bigBlind!)}
          </div>
        )}
        <div className={`font-display tabular-nums leading-none mt-6 text-[16vw] md:text-[14rem]
          ${p.remainingSeconds <= 60 && p.running ? 'text-red-400' : 'text-white'}`}>
          {mmss(p.remainingSeconds)}
        </div>
        {p.next && (
          <div className="mt-6 text-neutral-400 text-xl">
            Próximo: <span className="text-neutral-200">{p.next.label}</span>
            {p.next.kind === 'level' && (
              <span className="text-gold-400 ml-2">{fmtChips(p.next.smallBlind!)} / {fmtChips(p.next.bigBlind!)}</span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-8 py-6 border-t border-neutral-900">
        <div>
          <div className="label">Prize Pool</div>
          <div className="font-display text-gold-300 text-3xl">{p.prizePool}</div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={p.onPrev} disabled={p.levelIndex === 0}>◀</button>
          {p.running ? (
            <button className="btn-ghost px-6 py-3 text-lg" onClick={p.onPause}>⏸ Pausar</button>
          ) : (
            <button className="btn-gold px-6 py-3 text-lg" onClick={p.onStart}>▶ Iniciar</button>
          )}
          <button className="btn-ghost" onClick={p.onNext} disabled={p.levelIndex >= p.totalLevels - 1}>▶</button>
        </div>
        <div className="text-right">
          <div className="label">Ativos</div>
          <div className="font-display text-neutral-100 text-3xl">{p.activeCount}</div>
        </div>
      </div>
    </div>
  );
}
