import { useEffect, useRef, useState } from 'react';
import type { BlindLevel } from '../types';
import { chips as fmtChips } from '../utils/format';

type Props = {
  level: BlindLevel | null;
  onDone: () => void;
};

export function LevelChangeOverlay({ level, onDone }: Props) {
  const [visible, setVisible] = useState(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!level) {
      setVisible(false);
      return;
    }

    setVisible(true);
    const hide = setTimeout(() => setVisible(false), 2400);
    const done = setTimeout(() => onDoneRef.current(), 2800);
    return () => { clearTimeout(hide); clearTimeout(done); };
  }, [level]);

  if (!level) return null;
  const isBreak = level.kind === 'break';

  return (
    <div className={`fixed inset-0 z-[60] pointer-events-none flex items-center justify-center
      transition-opacity duration-500 ${visible ? 'opacity-100' : 'opacity-0'}`}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="absolute inset-0 level-sweep" />

      <div className={`relative text-center px-8 py-10 rounded-3xl border-2 shadow-2xl
        ${isBreak
          ? 'bg-gradient-to-br from-emerald-950 to-neutral-950 border-emerald-500/60'
          : 'bg-gradient-to-br from-gold-900/90 via-neutral-950 to-gold-900/90 border-gold-500/70'}
        ${visible ? 'level-pop' : ''}`}>
        <div className="text-xs uppercase tracking-[0.4em] text-gold-400 mb-3">
          {isBreak ? 'Intervalo' : 'Novo Nível'}
        </div>
        <div className="text-5xl md:text-7xl font-bold text-gold-300 tracking-tight mb-4">
          {level.label}
        </div>
        {isBreak ? (
          <div className="text-3xl md:text-4xl text-emerald-300 font-bold">
            ⏸ BREAK / ADD-ON
          </div>
        ) : (
          <div className="text-4xl md:text-6xl font-bold text-white tracking-tight">
            {fmtChips(level.smallBlind!)}
            <span className="text-neutral-500 mx-3">/</span>
            {fmtChips(level.bigBlind!)}
          </div>
        )}
        <div className="mt-4 text-sm text-neutral-400">
          Duração: {level.durationMinutes} minutos
        </div>
      </div>
    </div>
  );
}
