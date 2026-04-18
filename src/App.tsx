import { useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { TimerPanel } from './components/TimerPanel';
import { PrizePool } from './components/PrizePool';
import { Summary } from './components/Summary';
import { PlayerList } from './components/PlayerList';
import { BlindsEditor } from './components/BlindsEditor';
import { FullscreenTimer } from './components/FullscreenTimer';
import { ChipsLegend } from './components/ChipsLegend';
import { LevelChangeOverlay } from './components/LevelChangeOverlay';
import { EliminationOverlay } from './components/EliminationOverlay';
import type { BlindLevel, Player } from './types';
import { useTournament } from './hooks/useTournament';
import { playCountdownBeep, playEliminationBeep, playLevelEndBeep, speakLevelAnnouncement } from './utils/sound';
import { brl } from './utils/format';

export default function App() {
  const { state, dispatch, totals, currentLevel, nextLevel, playerTotal, playerChips } = useTournament();
  const [fullscreen, setFullscreen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [announced, setAnnounced] = useState<BlindLevel | null>(null);
  const [eliminatedPlayer, setEliminatedPlayer] = useState<Player | null>(null);
  const [controlsOpen, setControlsOpen] = useState(false);
  const prevLevel = useRef(state.currentLevel);
  const prevPlayers = useRef(state.players);
  const lastCountdownSecond = useRef<number | null>(null);

  useEffect(() => {
    if (prevLevel.current !== state.currentLevel) {
      prevLevel.current = state.currentLevel;
      setAnnounced(currentLevel);
      if (soundOn) {
        playLevelEndBeep();
        speakLevelAnnouncement(currentLevel.label);
      }
    }
  }, [state.currentLevel, soundOn, currentLevel]);

  useEffect(() => {
    const previousById = new Map(prevPlayers.current.map(player => [player.id, player]));
    for (const player of state.players) {
      const previous = previousById.get(player.id);
      if (previous?.active && !player.active) {
        setEliminatedPlayer(player);
        if (soundOn) playEliminationBeep();
        break;
      }
    }
    prevPlayers.current = state.players;
  }, [state.players, soundOn]);

  useEffect(() => {
    const remaining = state.timer.remainingSeconds;

    if (!state.timer.running || !soundOn || remaining > 10 || remaining <= 0) {
      lastCountdownSecond.current = null;
      return;
    }

    if (lastCountdownSecond.current === remaining) return;

    lastCountdownSecond.current = remaining;
    playCountdownBeep(remaining);
  }, [state.timer.remainingSeconds, state.timer.running, soundOn]);

  const confirmReset = () => {
    const ok = window.confirm('Tem CERTEZA que deseja resetar o torneio?\n\nIsso apaga:\n- Todos os rebuys e add-ons\n- Eliminações\n- Progresso dos blinds e timer\n\nEsta ação NÃO pode ser desfeita.');
    if (!ok) return;
    const confirm2 = window.prompt('Digite RESETAR para confirmar:');
    if ((confirm2 || '').trim().toUpperCase() === 'RESETAR') dispatch({ type: 'RESET_ALL' });
  };

  return (
    <div className="min-h-full max-w-7xl mx-auto px-4 md:px-6 pb-16">
      <Header name={state.name} onFullscreen={() => setFullscreen(true)} onReset={confirmReset} />

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        <div className="xl:col-span-3 space-y-5">
          <TimerPanel
            current={currentLevel}
            next={nextLevel}
            levelIndex={state.currentLevel}
            totalLevels={state.blinds.length}
            remainingSeconds={state.timer.remainingSeconds}
            running={state.timer.running}
            onStart={() => dispatch({ type: 'START' })}
            onPause={() => dispatch({ type: 'PAUSE' })}
            onReset={() => dispatch({ type: 'RESET_TIMER' })}
            onNext={() => dispatch({ type: 'NEXT_LEVEL' })}
            onPrev={() => dispatch({ type: 'PREV_LEVEL' })}
          />
          <PrizePool
            prizePool={totals.prizePool}
            buyInTotal={totals.buyInTotal}
            rebuy25Total={totals.rebuy25Total}
            rebuy50Total={totals.rebuy50Total}
            addonTotal={totals.addonTotal}
            avgInvestment={totals.avgInvestment}
            playerCount={state.players.length}
          />
        </div>

        <div className="space-y-5">
          <Summary
            totalPlayers={state.players.length}
            activeCount={totals.activeCount}
            eliminatedCount={totals.eliminatedCount}
            totalRebuys={totals.totalRebuys}
            totalAddons={totals.totalAddons}
            currentLevelLabel={currentLevel.label}
            remainingSeconds={state.timer.remainingSeconds}
            prizePool={totals.prizePool}
          />
          <BlindsEditor
            blinds={state.blinds}
            currentIndex={state.currentLevel}
            onGoto={(idx) => dispatch({ type: 'GOTO_LEVEL', index: idx })}
            onSave={(blinds) => dispatch({ type: 'SET_BLINDS', blinds })}
          />
          <ChipsLegend />
          <section className="card p-4 text-sm">
            <button
              className="w-full flex items-center justify-between text-left"
              onClick={() => setControlsOpen(v => !v)}>
              <span className="text-sm font-medium text-neutral-300">Controles</span>
              <span className="text-neutral-500 text-sm">{controlsOpen ? '▲' : '▼'}</span>
            </button>
            {controlsOpen && (
              <div className="mt-4 space-y-2 text-neutral-300">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={soundOn} onChange={e => setSoundOn(e.target.checked)} />
                  Som ao virar o nível
                </label>
                <div className="text-xs text-neutral-500">
                  Buy-in: <span className="text-neutral-300">{brl(state.buyIn)}</span> ·
                  Stack: <span className="text-neutral-300">{state.startingStack.toLocaleString('pt-BR')}</span> fichas
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      <div className="mt-5">
        <PlayerList
          players={state.players}
          playerTotal={playerTotal}
          playerChips={playerChips}
          onAction={(type, id) => dispatch({ type, playerId: id } as any)}
          onEdit={(id, patch) => dispatch({ type: 'UPDATE_PLAYER', playerId: id, patch })}
          onRemove={(id) => {
            if (window.confirm('Remover este jogador do torneio?')) dispatch({ type: 'REMOVE_PLAYER', playerId: id });
          }}
          onAdd={(name) => dispatch({ type: 'ADD_PLAYER', name })}
        />
      </div>

      {fullscreen && (
        <FullscreenTimer
          current={currentLevel}
          next={nextLevel}
          levelIndex={state.currentLevel}
          totalLevels={state.blinds.length}
          remainingSeconds={state.timer.remainingSeconds}
          running={state.timer.running}
          prizePool={brl(totals.prizePool)}
          activeCount={totals.activeCount}
          players={state.players}
          playerTotal={playerTotal}
          onStart={() => dispatch({ type: 'START' })}
          onPause={() => dispatch({ type: 'PAUSE' })}
          onNext={() => dispatch({ type: 'NEXT_LEVEL' })}
          onPrev={() => dispatch({ type: 'PREV_LEVEL' })}
          onRebuy25={(playerId) => dispatch({ type: 'ADD_REBUY25', playerId })}
          onRebuy50={(playerId) => dispatch({ type: 'ADD_REBUY50', playerId })}
          onAddon={(playerId) => dispatch({ type: 'ADD_ADDON', playerId })}
          onEliminate={(playerId) => dispatch({ type: 'TOGGLE_ELIMINATED', playerId })}
          onClose={() => setFullscreen(false)}
        />
      )}

      <LevelChangeOverlay level={announced} onDone={() => setAnnounced(null)} />
      <EliminationOverlay
        player={eliminatedPlayer}
        lossAmount={eliminatedPlayer ? playerTotal(eliminatedPlayer) : 0}
        onDone={() => setEliminatedPlayer(null)}
      />

      <footer className="text-center text-neutral-600 text-xs mt-10">
        ♠ ♥ ♦ ♣ · GranSenzala Poker Night · feito para jogar com os amigos
      </footer>
    </div>
  );
}
