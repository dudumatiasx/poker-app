import { useState } from 'react';
import type { BlindLevel, Player } from '../types';
import { brl, chips as fmtChips, mmss } from '../utils/format';
import { getPlayerPhotoSrc } from '../utils/playerPhotos';
import { PlayerAvatar } from './PlayerAvatar';

type Props = {
  current: BlindLevel;
  next?: BlindLevel;
  levelIndex: number;
  totalLevels: number;
  remainingSeconds: number;
  running: boolean;
  prizePool: string;
  activeCount: number;
  players: Player[];
  playerTotal: (player: Player) => number;
  onStart: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onRebuy25: (playerId: string) => void;
  onRebuy50: (playerId: string) => void;
  onAddon: (playerId: string) => void;
  onEliminate: (playerId: string) => void;
  onClose: () => void;
};

export function FullscreenTimer(p: Props) {
  const isBreak = p.current.kind === 'break';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isUrgent = p.running && p.remainingSeconds > 0 && p.remainingSeconds <= 10;
  const activePlayers = p.players
    .filter(player => player.active)
    .sort((a, b) => p.playerTotal(b) - p.playerTotal(a) || a.name.localeCompare(b.name));
  const leaderPhoto = activePlayers[0] ? getPlayerPhotoSrc(activePlayers[0].name) : null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[radial-gradient(circle_at_top,rgba(34,197,94,0.12),transparent_32%),linear-gradient(135deg,#03150d_0%,#062819_45%,#04120d_100%)]">
      {leaderPhoto && (
        <div className="absolute inset-0">
          <img
            src={leaderPhoto}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-center opacity-20 mix-blend-lighten"
          />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08),transparent_45%),linear-gradient(135deg,rgba(2,10,7,0.58)_0%,rgba(4,31,20,0.42)_48%,rgba(2,10,7,0.58)_100%)]" />
        </div>
      )}

      {sidebarOpen && (
        <>
          <button
            className="absolute inset-0 z-20 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fechar painel de jogadores"
          />
          <aside className="absolute inset-y-0 left-0 z-30 w-[24rem] max-w-[88vw] border-r border-neutral-800 bg-neutral-950/96 shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-4">
              <div>
                <div className="label">Jogadores Ativos</div>
                <div className="font-display text-2xl text-neutral-100">{activePlayers.length}</div>
              </div>
              <button className="btn-ghost btn-sm" onClick={() => setSidebarOpen(false)}>
                Fechar
              </button>
            </div>

            <div className="h-[calc(100vh-81px)] overflow-y-auto px-4 py-4 space-y-3">
              {activePlayers.map(player => (
                <div key={player.id} className="rounded-2xl border border-neutral-800 bg-black/35 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-3">
                      <PlayerAvatar name={player.name} sizeClassName="h-12 w-12" />
                      <div className="min-w-0">
                        <div className="truncate text-base font-semibold text-white">{player.name}</div>
                        <div className="mt-1 text-sm text-gold-300">{brl(p.playerTotal(player))}</div>
                      </div>
                    </div>
                    <button className="btn-danger btn-sm shrink-0" onClick={() => p.onEliminate(player.id)}>
                      Eliminar
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <button
                      className="rounded-md border border-blue-800/50 bg-blue-950/40 py-1.5 text-sm font-medium text-blue-200 transition-colors hover:bg-blue-900/60"
                      onClick={() => p.onRebuy25(player.id)}
                    >
                      + R$25
                    </button>
                    <button
                      className="rounded-md border border-purple-800/50 bg-purple-950/40 py-1.5 text-sm font-medium text-purple-200 transition-colors hover:bg-purple-900/60"
                      onClick={() => p.onRebuy50(player.id)}
                    >
                      + R$50
                    </button>
                    <button
                      className="rounded-md border border-gold-700/50 bg-gold-500/10 py-1.5 text-sm font-medium text-gold-300 transition-colors hover:bg-gold-500/20 disabled:opacity-40"
                      onClick={() => p.onAddon(player.id)}
                      disabled={player.addon}
                    >
                      + Add-on
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </>
      )}

      <div className="relative z-10 flex h-full flex-col">
        <div className="flex items-center justify-between px-4 py-4 md:px-6">
          <div className="flex items-center gap-3">
            <button className="btn-ghost btn-sm" onClick={() => setSidebarOpen(true)}>
              Jogadores
            </button>
            <div className="font-display text-lg text-gold-300 md:text-xl">GranSenzala Poker Night</div>
          </div>
          <button className="btn-ghost" onClick={p.onClose}>Fechar</button>
        </div>

        {activePlayers[0] && (
          <div className="px-4 md:px-6">
            <div className="relative mx-auto flex w-fit max-w-full items-center gap-4 overflow-hidden rounded-[1.75rem] border border-gold-500/35 bg-[linear-gradient(135deg,rgba(0,0,0,0.52),rgba(28,20,4,0.62))] px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.25)] backdrop-blur-md">
              <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top_left,rgba(234,179,8,0.18),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.08),transparent_35%)]" />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-400/40 bg-black/30 text-3xl leading-none">
                👑
              </div>
              <PlayerAvatar name={activePlayers[0].name} sizeClassName="h-16 w-16 md:h-20 md:w-20" textClassName="text-lg" />
              <div className="relative min-w-0 text-left">
                <div className="text-[10px] font-semibold uppercase tracking-[0.34em] text-gold-300/80">Chip Leader</div>
                <div className="truncate text-2xl font-black tracking-[-0.03em] text-gold-100 md:text-3xl">{activePlayers[0].name}</div>
                <div className="text-xs font-medium text-gold-300/85 md:text-sm">{brl(p.playerTotal(activePlayers[0]))} investidos</div>
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 flex flex-col items-center justify-center px-6 py-6 text-center">
          <div className="font-display text-3xl leading-none text-gold-400 md:text-[4.5rem]">
            {p.current.label} <span className="align-middle text-xl text-neutral-500 md:text-[2rem]">· {p.levelIndex + 1}/{p.totalLevels}</span>
          </div>
          {isBreak ? (
            <div className="mt-4 font-display text-5xl text-gold-300 md:text-7xl">BREAK / ADD-ON</div>
          ) : (
            <div className="mt-4 font-display text-6xl text-gold-300 md:text-8xl">
              {fmtChips(p.current.smallBlind!)} <span className="text-neutral-600">/</span> {fmtChips(p.current.bigBlind!)}
            </div>
          )}
          <div
            className={`mt-6 font-display tabular-nums leading-none text-[16vw] md:text-[14rem] ${
              p.remainingSeconds <= 60 && p.running ? 'text-red-400' : 'text-white'
            }`}
          >
            {mmss(p.remainingSeconds)}
          </div>
          {isUrgent && (
            <div className="mt-5 inline-flex items-center rounded-full border border-red-400/70 bg-red-500/15 px-8 py-3 text-2xl font-black uppercase tracking-[0.45em] text-red-200 shadow-[0_0_40px_rgba(239,68,68,0.2)] animate-pulse">
              Urgente
            </div>
          )}
          {p.next && (
            <div className="mt-6 text-xl text-neutral-400">
              Proximo: <span className="text-neutral-200">{p.next.label}</span>
              {p.next.kind === 'level' && (
                <span className="ml-2 text-gold-400">{fmtChips(p.next.smallBlind!)} / {fmtChips(p.next.bigBlind!)}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-neutral-900 px-4 py-6 md:px-8">
          <div>
            <div className="label">Prize Pool</div>
            <div className="font-display text-3xl text-gold-300">{p.prizePool}</div>
          </div>
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={p.onPrev} disabled={p.levelIndex === 0}>◀</button>
            {p.running ? (
              <button className="btn-ghost px-6 py-3 text-lg" onClick={p.onPause}>Pausar</button>
            ) : (
              <button className="btn-gold px-6 py-3 text-lg" onClick={p.onStart}>Iniciar</button>
            )}
            <button className="btn-ghost" onClick={p.onNext} disabled={p.levelIndex >= p.totalLevels - 1}>▶</button>
          </div>
          <div className="text-right">
            <div className="label">Ativos</div>
            <div className="font-display text-3xl text-neutral-100">{p.activeCount}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
