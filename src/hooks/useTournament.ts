import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { BlindLevel, Player, TournamentState } from '../types';
import { initialState as defaults } from '../data/initial';

const STORAGE_KEY = 'gransenzala-poker-night-v1';

type Action =
  | { type: 'TICK' }
  | { type: 'START' }
  | { type: 'PAUSE' }
  | { type: 'RESET_TIMER' }
  | { type: 'NEXT_LEVEL' }
  | { type: 'PREV_LEVEL' }
  | { type: 'GOTO_LEVEL'; index: number }
  | { type: 'ADD_REBUY25'; playerId: string }
  | { type: 'ADD_REBUY50'; playerId: string }
  | { type: 'ADD_ADDON'; playerId: string }
  | { type: 'REMOVE_LAST_REBUY'; playerId: string }
  | { type: 'TOGGLE_ELIMINATED'; playerId: string }
  | { type: 'UPDATE_PLAYER'; playerId: string; patch: Partial<Player> }
  | { type: 'ADD_PLAYER'; name: string }
  | { type: 'REMOVE_PLAYER'; playerId: string }
  | { type: 'SET_BLINDS'; blinds: BlindLevel[] }
  | { type: 'RESET_ALL' }
  | { type: 'HYDRATE'; state: TournamentState };

function durationOf(state: TournamentState, idx: number): number {
  const lvl = state.blinds[idx];
  return lvl ? lvl.durationMinutes * 60 : 0;
}

function reducer(state: TournamentState, action: Action): TournamentState {
  switch (action.type) {
    case 'HYDRATE':
      return action.state;
    case 'TICK': {
      if (!state.timer.running) return state;
      const remaining = Math.max(0, state.timer.remainingSeconds - 1);
      if (remaining === 0) {
        const nextIdx = Math.min(state.currentLevel + 1, state.blinds.length - 1);
        const advanced = nextIdx !== state.currentLevel;
        return {
          ...state,
          currentLevel: nextIdx,
          timer: {
            running: advanced,
            remainingSeconds: advanced ? durationOf(state, nextIdx) : 0,
            lastTickAt: Date.now(),
          },
        };
      }
      return { ...state, timer: { ...state.timer, remainingSeconds: remaining, lastTickAt: Date.now() } };
    }
    case 'START':
      return { ...state, timer: { ...state.timer, running: true, lastTickAt: Date.now() } };
    case 'PAUSE':
      return { ...state, timer: { ...state.timer, running: false } };
    case 'RESET_TIMER':
      return { ...state, timer: { running: false, remainingSeconds: durationOf(state, state.currentLevel), lastTickAt: null } };
    case 'NEXT_LEVEL': {
      const idx = Math.min(state.currentLevel + 1, state.blinds.length - 1);
      const autoRun = idx !== state.currentLevel;
      return { ...state, currentLevel: idx, timer: { running: autoRun, remainingSeconds: durationOf(state, idx), lastTickAt: Date.now() } };
    }
    case 'PREV_LEVEL': {
      const idx = Math.max(state.currentLevel - 1, 0);
      const autoRun = idx !== state.currentLevel;
      return { ...state, currentLevel: idx, timer: { running: autoRun, remainingSeconds: durationOf(state, idx), lastTickAt: Date.now() } };
    }
    case 'GOTO_LEVEL': {
      const idx = Math.max(0, Math.min(action.index, state.blinds.length - 1));
      const autoRun = idx !== state.currentLevel;
      return { ...state, currentLevel: idx, timer: { running: autoRun, remainingSeconds: durationOf(state, idx), lastTickAt: Date.now() } };
    }
    case 'ADD_REBUY25':
      return { ...state, players: state.players.map(p => p.id === action.playerId ? { ...p, rebuys25: p.rebuys25 + 1 } : p) };
    case 'ADD_REBUY50':
      return { ...state, players: state.players.map(p => p.id === action.playerId ? { ...p, rebuys50: p.rebuys50 + 1 } : p) };
    case 'ADD_ADDON':
      return { ...state, players: state.players.map(p => p.id === action.playerId ? { ...p, addon: true } : p) };
    case 'REMOVE_LAST_REBUY':
      return {
        ...state,
        players: state.players.map(p => {
          if (p.id !== action.playerId) return p;
          if (p.addon) return { ...p, addon: false };
          if (p.rebuys50 > 0) return { ...p, rebuys50: p.rebuys50 - 1 };
          if (p.rebuys25 > 0) return { ...p, rebuys25: p.rebuys25 - 1 };
          return p;
        }),
      };
    case 'TOGGLE_ELIMINATED':
      return {
        ...state,
        players: state.players.map(p =>
          p.id === action.playerId
            ? { ...p, active: !p.active, eliminatedAt: p.active ? Date.now() : undefined }
            : p
        ),
      };
    case 'UPDATE_PLAYER':
      return { ...state, players: state.players.map(p => p.id === action.playerId ? { ...p, ...action.patch } : p) };
    case 'ADD_PLAYER':
      return {
        ...state,
        players: [...state.players, {
          id: `p${Date.now()}`, name: action.name.trim() || 'Jogador',
          active: true, boughtIn: true, rebuys25: 0, rebuys50: 0, addon: false,
        }],
      };
    case 'REMOVE_PLAYER':
      return { ...state, players: state.players.filter(p => p.id !== action.playerId) };
    case 'SET_BLINDS': {
      const idx = Math.min(state.currentLevel, action.blinds.length - 1);
      return {
        ...state,
        blinds: action.blinds,
        currentLevel: idx,
        timer: { running: false, remainingSeconds: (action.blinds[idx]?.durationMinutes ?? 20) * 60, lastTickAt: null },
      };
    }
    case 'RESET_ALL':
      return { ...defaults };
  }
}

function loadFromStorage(): TournamentState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as TournamentState;
    if (!parsed.blinds?.length) return defaults;
    return { ...parsed, timer: { ...parsed.timer, running: false } };
  } catch {
    return defaults;
  }
}

export function useTournament() {
  const [state, dispatch] = useReducer(reducer, undefined, loadFromStorage);
  const tickRef = useRef<number | null>(null);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [state]);

  useEffect(() => {
    if (state.timer.running) {
      tickRef.current = window.setInterval(() => dispatch({ type: 'TICK' }), 1000);
      return () => { if (tickRef.current) window.clearInterval(tickRef.current); };
    }
  }, [state.timer.running]);

  const totals = useMemo(() => {
    const buyInTotal = state.players.filter(p => p.boughtIn).length * state.buyIn;
    let r25 = 0, r50 = 0, addons = 0;
    for (const p of state.players) {
      r25 += p.rebuys25;
      r50 += p.rebuys50;
      if (p.addon) addons += 1;
    }
    const rebuy25Total = r25 * state.rebuy25;
    const rebuy50Total = r50 * state.rebuy50;
    const addonTotal = addons * state.addonPrice;
    const prizePool = buyInTotal + rebuy25Total + rebuy50Total + addonTotal;
    const activeCount = state.players.filter(p => p.active).length;
    const eliminatedCount = state.players.length - activeCount;
    const avgInvestment = state.players.length > 0 ? prizePool / state.players.length : 0;
    return {
      buyInTotal, rebuy25Total, rebuy50Total, addonTotal, prizePool,
      totalRebuys: r25 + r50, totalAddons: addons,
      activeCount, eliminatedCount, avgInvestment,
    };
  }, [state.players, state.buyIn, state.rebuy25, state.rebuy50, state.addonPrice]);

  const currentLevel = state.blinds[state.currentLevel];
  const nextLevel = state.blinds[state.currentLevel + 1];

  const playerTotal = useCallback((p: Player) => {
    let total = p.boughtIn ? state.buyIn : 0;
    total += p.rebuys25 * state.rebuy25;
    total += p.rebuys50 * state.rebuy50;
    if (p.addon) total += state.addonPrice;
    return total;
  }, [state.buyIn, state.rebuy25, state.rebuy50, state.addonPrice]);

  const playerChips = useCallback((p: Player) => {
    let chips = p.boughtIn ? state.startingStack : 0;
    chips += p.rebuys25 * state.chipRebuy25;
    chips += p.rebuys50 * state.chipRebuy50;
    if (p.addon) chips += state.chipAddon;
    return chips;
  }, [state.startingStack, state.chipRebuy25, state.chipRebuy50, state.chipAddon]);

  return { state, dispatch, totals, currentLevel, nextLevel, playerTotal, playerChips };
}
