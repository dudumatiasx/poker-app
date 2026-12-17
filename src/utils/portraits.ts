export const portraitStyles = ['pix', 'shark', 'bluff', 'wanted', 'last', 'tycoon'] as const;
export type PortraitStyle = (typeof portraitStyles)[number];
export type PortraitAccess = {
  ticket: string;
  remaining: number;
  roomLeft: number;
};
export const promptLimit = 350;
