import type { BlindLevel, Player, TournamentState } from '../types';

const LEVEL_MINUTES = 20;

export const defaultBlinds: BlindLevel[] = [
  { id: 'l1',  kind: 'level', label: 'Nível 1',  smallBlind: 25,   bigBlind: 50,    durationMinutes: LEVEL_MINUTES },
  { id: 'l2',  kind: 'level', label: 'Nível 2',  smallBlind: 50,   bigBlind: 100,   durationMinutes: LEVEL_MINUTES },
  { id: 'l3',  kind: 'level', label: 'Nível 3',  smallBlind: 75,   bigBlind: 150,   durationMinutes: LEVEL_MINUTES },
  { id: 'l4',  kind: 'level', label: 'Nível 4',  smallBlind: 100,  bigBlind: 200,   durationMinutes: LEVEL_MINUTES },
  { id: 'l5',  kind: 'level', label: 'Nível 5',  smallBlind: 125,  bigBlind: 250,   durationMinutes: LEVEL_MINUTES },
  { id: 'l6',  kind: 'level', label: 'Nível 6',  smallBlind: 150,  bigBlind: 300,   durationMinutes: LEVEL_MINUTES },
  { id: 'l7',  kind: 'level', label: 'Nível 7',  smallBlind: 200,  bigBlind: 400,   durationMinutes: LEVEL_MINUTES },
  { id: 'l8',  kind: 'level', label: 'Nível 8',  smallBlind: 250,  bigBlind: 500,   durationMinutes: LEVEL_MINUTES },
  { id: 'l9',  kind: 'level', label: 'Nível 9',  smallBlind: 300,  bigBlind: 600,   durationMinutes: LEVEL_MINUTES },
  { id: 'br',  kind: 'break', label: 'BREAK / ADD-ON', durationMinutes: 10 },
  { id: 'l10', kind: 'level', label: 'Nível 10', smallBlind: 400,  bigBlind: 800,   durationMinutes: LEVEL_MINUTES },
  { id: 'l11', kind: 'level', label: 'Nível 11', smallBlind: 600,  bigBlind: 1200,  durationMinutes: LEVEL_MINUTES },
  { id: 'l12', kind: 'level', label: 'Nível 12', smallBlind: 800,  bigBlind: 1600,  durationMinutes: LEVEL_MINUTES },
  { id: 'l13', kind: 'level', label: 'Nível 13', smallBlind: 1000, bigBlind: 2000,  durationMinutes: LEVEL_MINUTES },
  { id: 'l14', kind: 'level', label: 'Nível 14', smallBlind: 1500, bigBlind: 3000,  durationMinutes: LEVEL_MINUTES },
  { id: 'l15', kind: 'level', label: 'Nível 15', smallBlind: 2000, bigBlind: 4000,  durationMinutes: LEVEL_MINUTES },
  { id: 'l16', kind: 'level', label: 'Nível 16', smallBlind: 3000, bigBlind: 6000,  durationMinutes: LEVEL_MINUTES },
  { id: 'l17', kind: 'level', label: 'Nível 17', smallBlind: 5000, bigBlind: 10000, durationMinutes: LEVEL_MINUTES },
];

const names = ['Nicolas', 'Bolin', 'Ricardo', 'João Blia', 'Buffon', 'Barp', 'Thiago', 'Dudu', 'Almera'];

export const defaultPlayers: Player[] = names.map((n, i) => ({
  id: `p${i + 1}`,
  name: n,
  active: true,
  boughtIn: true,
  rebuys25: 0,
  rebuys50: 0,
  addon: false,
}));

export const initialState: TournamentState = {
  name: 'GranSenzala Poker Night',
  buyIn: 50,
  rebuy25: 25,
  rebuy50: 50,
  addonPrice: 50,
  startingStack: 3000,
  chipRebuy25: 1500,
  chipRebuy50: 3000,
  chipAddon: 3000,
  blinds: defaultBlinds,
  currentLevel: 0,
  timer: {
    running: false,
    remainingSeconds: defaultBlinds[0].durationMinutes * 60,
    lastTickAt: null,
  },
  players: defaultPlayers,
};
