export const reactions = ['call', 'bluff', 'var', 'nice', 'slow', 'allin'] as const;
export type Reaction = (typeof reactions)[number];
export const reactionNames: Record<Reaction, string> = {
  call: 'Paga pra ver!',
  bluff: 'Tá blefando!',
  var: 'Chama o VAR!',
  nice: 'Que mão!',
  slow: 'Tá dormindo?',
  allin: 'All-in!',
};
export const reactionDelay = 5000;
export const scenes = [
  'ko',
  'three',
  'duel',
  'champ',
  'start',
  'rebuy',
  'addon',
  'bubble',
  'pause',
  'back',
] as const;
export type Scene = (typeof scenes)[number];
export const sceneNames: Record<Scene, string> = {
  ko: 'Se fodeu!',
  three: 'Top 3',
  duel: 'Mano a mano',
  champ: 'Campeão',
  start: 'Valendo!',
  rebuy: 'Rebuy',
  addon: 'Add-on',
  bubble: 'Na bolha',
  pause: 'Intervalo',
  back: 'Voltamos!',
};
