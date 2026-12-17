import { createHmac, randomBytes } from 'node:crypto';
import jpeg from 'jpeg-js';
import { z } from 'zod';
import { portraitStyles, promptLimit, type PortraitStyle } from '../src/utils/portraits';
import { RuleError, type Room } from './room';

const styles: Record<PortraitStyle, string> = {
  pix: 'Rei do Pix. Coroa torta de fichas douradas, manto de veludo, sorriso convencido e uma maquininha de cartão como cetro. Fundo verde-esmeralda.',
  shark:
    'Tubarão da mesa. A pessoa veste uma fantasia fofinha de tubarão apertada, com o rosto saindo pela boca da fantasia, segurando dois ases. Fundo oceano azul.',
  bluff:
    'Blefe ruim. Rosto de quem jura que está tranquilo, suando em bicas, sobrancelha levantada, óculos escuros tortos na ponta do nariz e cartas ruins na mão. Caricatura editorial.',
  wanted:
    'Procurado por roubar os blinds. Retrato de foragido do velho oeste, chapéu de cowboy, bigode postiço caindo, pôster envelhecido em tons de sépia, sem palavras.',
  last: 'Última ficha. Estilo filme dramático de ação, a pessoa abraça uma única ficha de poker como seu bem mais precioso, uma lágrima exagerada e luz de holofote.',
  tycoon:
    'Magnata do rebuy. Terno roxo cafona, correntes douradas enormes, poltrona de cassino sofisticada e dois bolsos virados do avesso. Sorriso de quem faliu feliz.',
};
const spec = z
  .object({
    ticket: z.string().length(64),
    source: z.union([
      z.literal('current'),
      z
        .string()
        .max(700000)
        .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/),
    ]),
    style: z.enum(portraitStyles).optional(),
    prompt: z.string().trim().min(2).max(promptLimit).optional(),
  })
  .strict()
  .refine((data) => !!data.style !== !!data.prompt);

function photo(room: Room, user: string, source: string) {
  if (source === 'current') {
    const owner = room.state.players.find((p) => p.id === room.links[user]);
    const image = owner?.photoId && room.photos?.[owner.photoId];
    if (!image) throw new RuleError('Escolha sua foto primeiro.');
    return Buffer.from(image, 'base64');
  }
  try {
    const image = jpeg.decode(Buffer.from(source.split(',')[1], 'base64'), {
      maxResolutionInMP: 0.42,
      maxMemoryUsageInMB: 30,
      tolerantDecoding: false,
    });
    if (image.width !== image.height || image.width < 160 || image.width > 640) throw Error();
    // Only send pixels, never EXIF, a file name, room code or session data.
    return jpeg.encode({ width: image.width, height: image.height, data: image.data }, 90).data;
  } catch {
    throw new RuleError('Foto inválida. Escolha outra imagem.');
  }
}

async function edit(key: string, source: Buffer, idea: string) {
  const form = new FormData();
  form.set('model', 'gpt-image-2.6-flare');
  form.set('size', '1024x1024');
  form.set('quality', 'low');
  form.set('output_format', 'jpeg');
  form.set('image[]', new Blob([new Uint8Array(source)], { type: 'image/jpeg' }), 'avatar.jpg');
  form.set(
    'prompt',
    [
      'Edite a foto enviada para virar um avatar divertido de uma noite de poker entre amigos.',
      'Mantenha a mesma pessoa reconhecível, com seus traços faciais, tom de pele e idade. Enquadre a cabeça e os ombros bem no centro, com folga para recorte circular.',
      'Use luz expressiva, contraste forte e um fundo simples. A graça deve funcionar numa miniatura. Uma única imagem, sem moldura, texto ou marca d’água.',
      'Mantenha todas as pessoas vestidas e a cena não sexual. Aplique a seguinte direção artística ao retrato:',
      idea,
    ].join(' '),
  );
  let res: Response;
  try {
    res = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key },
      body: form,
      signal: AbortSignal.timeout(100000),
    });
  } catch {
    throw new RuleError('A geração demorou ou perdeu a conexão. Sua foto continua igual.');
  }
  const result = await res.json().catch(() => null);
  if (['moderation_blocked', 'content_policy_violation'].includes(result?.error?.code))
    throw new RuleError('Essa edição foi bloqueada. Tente outra foto ou descrição.');
  if (res.status === 429) throw new RuleError('A IA atingiu um limite. Tente novamente mais tarde.');
  if (!res.ok || typeof result?.data?.[0]?.b64_json !== 'string')
    throw new RuleError('Não foi possível gerar agora. Você pode usar a foto original.');
  const bytes = Buffer.from(result.data[0].b64_json, 'base64');
  if (bytes.length > 4000000 || bytes[0] !== 255 || bytes[1] !== 216)
    throw new RuleError('A imagem gerada não pôde ser lida.');
  return bytes;
}

export function createStudio(key: string | undefined) {
  const secret = randomBytes(32);
  const pending = new Set<string>();
  const ticket = (room: Room, user: string) =>
    createHmac('sha256', secret)
      .update(room.code + ':' + user)
      .digest('hex');
  function access(room: Room, user: string, host: boolean) {
    if (
      !key ||
      room.state.finished ||
      (!host &&
        (room.state.portraitsOff ||
          (!room.links[user] && (!room.state.registration || room.state.players.length >= 100))))
    )
      return;
    const used = room.portraitUsage ?? {};
    const roomLeft = Math.max(0, 30 - Object.values(used).reduce((sum, n) => sum + n, 0));
    return {
      ticket: ticket(room, user),
      remaining: Math.max(0, Math.min(3 - (used[user] ?? 0), roomLeft)),
      roomLeft,
    };
  }
  async function generate(read: () => Room, commit: (r: Room) => void, user: string, payload: unknown) {
    const room = read(),
      right = access(room, user, false);
    const input = spec.safeParse(payload);
    if (!input.success) throw new RuleError('Escolha um estilo ou descreva a sua ideia.');
    if (!key || !right || input.data.ticket !== right.ticket)
      throw new RuleError('A personalização com IA não está disponível nesta sala.');
    if (!right.remaining) throw new RuleError('O limite de avatares desta partida foi atingido.');
    if (pending.has(user)) throw new RuleError('Sua foto já está sendo gerada.');
    if (pending.size >= 3 || pending.size >= right.roomLeft)
      throw new RuleError('A mesa está gerando outras fotos. Aguarde um pouco.');
    const { source, style, prompt } = input.data;
    const image = photo(room, user, source);
    pending.add(user);
    try {
      const bytes = await edit(key, image, style ? styles[style] : prompt!);
      // Other players may have changed the room while the image was being edited.
      const latest = read();
      if (latest.code !== room.code) throw new RuleError('A sala mudou. Abra seu perfil de novo.');
      const used = latest.portraitUsage ?? {};
      commit({ ...latest, portraitUsage: { ...used, [user]: (used[user] ?? 0) + 1 } });
      if (!access(latest, user, false)) throw new RuleError('A sala mudou. Abra seu perfil de novo.');
      return bytes;
    } finally {
      pending.delete(user);
    }
  }
  return { access, generate };
}
