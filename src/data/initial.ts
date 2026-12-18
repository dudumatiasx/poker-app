import type { TournamentState } from '../types';
import { schedule, recommended } from '../utils/blinds';

export const defaultBlinds = schedule({ ...recommended, small: 25 });

export const initialState: TournamentState = {
  name: 'Poker Night',
  buyIn: 50,
  rebuy25: 25,
  rebuy50: 50,
  addonPrice: 50,
  startingStack: 5000,
  chipRebuy25: 2500,
  chipRebuy50: 5000,
  chipAddon: 5000,
  blinds: defaultBlinds,
  currentLevel: 0,
  timer: { endsAt: null, remainingMs: defaultBlinds[0].durationMinutes * 60000 },
  registration: true, rebuys: true, addons: true, finished: false,
  percentages: [50, 30, 20],
  players: [],
};
