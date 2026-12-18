import { validPixKey } from './utils/pix';
import { z } from 'zod';

const amount = z.int().min(0).max(1000000);
const positive = amount.min(1);
const forecast = z.array(amount.max(10000)).length(4);
const name = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u);
const id = z.string().min(1).max(64);
const level = z
  .object({
    id,
    kind: z.enum(['level', 'break']),
    label: name,
    smallBlind: positive.optional(),
    bigBlind: positive.optional(),
    durationMinutes: positive.max(180),
  })
  .refine((l) => l.kind === 'break' || (l.smallBlind && l.bigBlind && l.smallBlind <= l.bigBlind));
const levels = z
  .array(level)
  .min(1)
  .max(100)
  .refine((ls) => ls.some((l) => l.kind === 'level') && new Set(ls.map((l) => l.id)).size === ls.length);
const price = z
  .number()
  .min(0)
  .max(1000000)
  .refine((v) => Math.round(v * 100) / 100 === v);
const photo = z
  .string()
  .max(48000)
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/);
const pixKey = z.string().trim().refine(validPixKey);
const settings = z.object({
  name: z.string().trim().min(1).max(48),
  buyIn: price,
  rebuy25: price,
  rebuy50: price,
  addonPrice: price,
  startingStack: positive,
  chipRebuy25: positive,
  chipRebuy50: positive,
  chipAddon: positive,
});
const details = z.object({
  name,
  boughtIn: z.boolean(),
  rebuys25: amount.max(999),
  rebuys50: amount.max(999),
  addon: z.boolean(),
});
const player = details.extend({
  id,
  active: z.boolean(),
  eliminatedAt: z.int().nonnegative().optional(),
});
const legacy = settings.extend({
  players: z.array(player).max(100),
  blinds: levels,
  currentLevel: amount,
  timer: z.object({ remainingSeconds: amount }),
});
const product = z.enum(['rebuys25', 'rebuys50', 'addon']);
export const command = z.discriminatedUnion('type', [
  z.object({ type: z.literal('join'), name, recover: z.boolean().optional(), photo: photo.optional() }),
  z.object({ type: z.literal('photo'), photo: photo.nullable() }),
  z.object({ type: z.literal('request'), item: product }),
  z.object({ type: z.literal('cancel'), id }),
  z.object({ type: z.literal('decide'), id, accept: z.boolean() }),
  z.object({ type: z.literal('add'), name }),
  z.object({ type: z.literal('drawTables') }),
  z.object({
    type: z.literal('kit'),
    kit: z.object({
      values: z.array(positive).length(5),
      stock: z.array(amount.max(10000)).length(5),
      orders: forecast,
    }),
  }),
  z.object({ type: z.literal('countPieces'), used: z.array(amount.max(10000)).length(5) }),
  z.object({ type: z.literal('countTables'), totals: z.array(z.int().nonnegative()).min(2).max(12) }),
  z.object({ type: z.literal('edit'), id, details }),
  z.object({ type: z.literal('buy'), id, item: product }),
  z.object({
    type: z.literal('player'),
    id,
    by: id.optional(),
    op: z.enum(['eliminate', 'restore', 'remove', 'paid', 'unpaid']),
  }),
  z.object({
    type: z.literal('setPix'),
    roomCode: z.string().length(6),
    previous: pixKey.nullable(),
    key: pixKey.nullable(),
  }),
  z.object({ type: z.literal('setPortraits'), enabled: z.boolean() }),
  z.object({ type: z.literal('muteReactions'), muted: z.boolean() }),
  z.object({ type: z.literal('adjust'), minutes: z.union([z.literal(-1), z.literal(1)]) }),
  z.object({ type: z.literal('clock'), op: z.enum(['start', 'pause', 'reset']) }),
  z.object({ type: z.literal('goto'), index: amount }),
  z.object({
    type: z.literal('structure'),
    levels,
    restart: z.boolean().optional(),
    autoOrders: forecast.optional(),
  }),
  z.object({
    type: z.literal('toggle'),
    field: z.enum(['registration', 'rebuys', 'addons', 'finished']),
  }),
  z.object({ type: z.literal('configure'), settings }),
  z.object({
    type: z.literal('split'),
    percentages: z
      .array(positive.max(100))
      .min(1)
      .max(10)
      .refine((a) => a.reduce((s, v) => s + v, 0) === 100),
  }),
  z.object({ type: z.literal('new'), settings, pixKey: pixKey.optional(), reuseStructure: z.boolean() }),
  z.object({ type: z.literal('import'), data: legacy }),
]);
export type Command = z.infer<typeof command>;
export type Item = z.infer<typeof product>;
export type Settings = z.infer<typeof settings>;
export type Player = z.infer<typeof player> & {
  paid?: number;
  photoId?: string;
  knockedOutBy?: string;
  outTable?: number;
};
export type BlindLevel = z.infer<typeof level>;
export type TournamentState = Settings & {
  players: Player[];
  blinds: BlindLevel[];
  currentLevel: number;
  timer: { endsAt: number | null; remainingMs: number };
  startedAt?: number;
  pieceDelta?: number[];
  kit?: import('./utils/chipKit').ChipKit;
  seating?: import('./utils/tables').Seating;
  reactionsMuted?: boolean;
  portraitsOff?: boolean;
  registration: boolean;
  rebuys: boolean;
  addons: boolean;
  finished: boolean;
  percentages: number[];
};
export type Entry = { time: number; text: string };
export type Ticket = {
  id: string;
  name: string;
  playerId: string;
} & ({ item: Item; pin?: never } | { pin: string; item?: never });
export type Archive = { time: number; state: TournamentState; history: Entry[] };
export type View = {
  revision: number;
  now: number;
  role: 'host' | 'guest' | 'player' | 'outside';
  code?: string;
  pixKey?: string;
  state?: TournamentState;
  me?: string;
  notice?: string;
  queue: Ticket[];
  linked: string[];
  history: Entry[];
  archives: Archive[];
  narrator?: boolean;
  portraitAccess?: import('./utils/portraits').PortraitAccess;
  localAccess: boolean;
};
