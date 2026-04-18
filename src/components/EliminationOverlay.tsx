import { useEffect, useRef, useState } from 'react';
import type { Player } from '../types';
import { brl } from '../utils/format';

type Props = {
  player: Player | null;
  lossAmount: number;
  onDone: () => void;
};

export function EliminationOverlay({ player, lossAmount, onDone }: Props) {
  const [visible, setVisible] = useState(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!player) {
      setVisible(false);
      return;
    }

    setVisible(true);
    const hide = setTimeout(() => setVisible(false), 2600);
    const done = setTimeout(() => onDoneRef.current(), 3200);
    return () => {
      clearTimeout(hide);
      clearTimeout(done);
    };
  }, [player]);

  if (!player) return null;

  return (
    <div className={`fixed inset-0 z-[70] pointer-events-none flex items-center justify-center transition-opacity duration-500 ${visible ? 'opacity-100' : 'opacity-0'}`}>
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
      <div className="absolute inset-0 elimination-sweep" />

      <div className={`relative mx-4 w-full max-w-3xl overflow-hidden rounded-[2rem] border border-red-500/40 bg-gradient-to-br from-red-950 via-neutral-950 to-black px-8 py-10 text-center shadow-2xl ${visible ? 'elimination-pop' : ''}`}>
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent" />
        <div className="text-sm font-semibold uppercase tracking-[0.5em] text-red-400">Eliminacao</div>
        <div className="mt-5 text-6xl font-black uppercase tracking-[-0.05em] text-red-500 md:text-8xl">
          Se fodeu
        </div>
        <div className="mt-4 text-2xl font-semibold text-white md:text-4xl">
          {player.name}
        </div>
        <div className="mt-4 text-lg font-semibold uppercase tracking-[0.25em] text-red-300 md:text-2xl">
          Perdeu {brl(lossAmount)}
        </div>
        <div className="mt-3 text-sm uppercase tracking-[0.35em] text-neutral-400">
          Foi de base no torneio
        </div>
      </div>
    </div>
  );
}
