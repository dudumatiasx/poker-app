export const reactions = [
  'call',
  'bluff',
  'var',
  'nice',
  'slow',
  'allin',
  'lucky',
  'tilt',
  'river',
  'stamp',
  'laugh',
] as const;
export type Reaction = (typeof reactions)[number];
export const reactionNames: Record<Reaction, string> = {
  call: 'Paga pra ver!',
  bluff: 'Tá blefando!',
  var: 'Chama o VAR!',
  nice: 'Que mão!',
  slow: 'Tá dormindo?',
  allin: 'All-in!',
  lucky: 'Que cagada!',
  tilt: 'Tiltou!',
  river: 'Salvo no river!',
  stamp: 'SE FUDEU, IRMÃO!',
  laugh: 'KKKKKK!',
};
export const reactionDelay = 5000;
export const reactionMs = 3400;
export const rebuyTier = (count: number) => Math.min(4, Math.max(1, count));
export const rebuyNames = [
  'Mais uma vida!',
  'Rasga dinheiro!',
  'Limite estourado!',
  'Dinheiro infinito!',
];
export const scenes = [
  'ko',
  'three',
  'duel',
  'champ',
  'start',
  'rebuy',
  'addon',
  'bubble',
  'burst',
  'freeze',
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
  burst: 'A bolha estourou!',
  freeze: 'Fim dos rebuys',
  pause: 'Intervalo',
  back: 'Voltamos!',
};
