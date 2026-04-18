export type BlindLevel = {
  id: string;
  kind: 'level' | 'break';
  label: string;
  smallBlind?: number;
  bigBlind?: number;
  durationMinutes: number;
};

export type Player = {
  id: string;
  name: string;
  active: boolean;
  boughtIn: boolean;
  rebuys25: number;
  rebuys50: number;
  addon: boolean;
  eliminatedAt?: number;
};

export type TimerState = {
  running: boolean;
  remainingSeconds: number;
  lastTickAt: number | null;
};

export type TournamentState = {
  name: string;
  buyIn: number;
  rebuy25: number;
  rebuy50: number;
  addonPrice: number;
  startingStack: number;
  chipRebuy25: number;
  chipRebuy50: number;
  chipAddon: number;
  blinds: BlindLevel[];
  currentLevel: number;
  timer: TimerState;
  players: Player[];
};
