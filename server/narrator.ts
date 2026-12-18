import { z } from 'zod';
import type { TournamentState } from '../src/types';
import { summary } from '../src/utils/game';
import { rebuyTier } from '../src/utils/show';

const cue = z
  .object({
    kind: z.enum(['ko', 'three', 'duel', 'champ', 'rebuy']),
    id: z.string().max(64).optional(),
  })
  .strict();

// Only names taken from this table are spoken. Strip punctuation, markup and voice tags.
function nickname(name: string) {
  return (
    name
      .replace(/\[[^\]]*\]/g, '')
      .replace(/[^\p{L}\p{M}\d ]/gu, ' ')
      .trim()
      .split(/\s+/)[0]
      .slice(0, 18) || 'craque'
  );
}
export function script(s: TournamentState, body: unknown) {
  const parsed = cue.safeParse(body);
  if (!parsed.success) return;
  const { kind, id } = parsed.data;
  const { active, ranking } = summary(s);
  const p = ranking.find((p) => p.id === id);
  const names = ranking.slice(0, active).map((p) => nickname(p.name));
  if (s.finished)
    return kind === 'champ' && active === 1
      ? '[excited] Acabou! [shouts] ' + names[0] + ' levou a porra toda!'
      : undefined;
  if (kind === 'three' && active === 3)
    return (
      '[excited] ' + names[0] + ', ' + names[1] + ' e ' + names[2] + '! [serious] Só sobrou a nata.'
    );
  if (kind === 'duel' && active === 2)
    return '[serious] ' + names[0] + ' contra ' + names[1] + '... [shouts] Valendo o título!';
  if (!p) return;
  const n = nickname(p.name);
  const rebuys = p.rebuys25 + p.rebuys50;
  if (kind === 'rebuy' && p.active && rebuys) return rebuyLine(n, rebuys);
  if (kind !== 'ko' || p.active) return;
  const attacker = ranking.find((o) => o.id === p.knockedOutBy);
  const place = ranking.indexOf(p) + 1;
  if (place === 2) return '[teasing] Pô, ' + n + '... [laughs] Vice é foda, hein?';
  if (!s.registration && place === s.percentages.length + 1)
    return '[whispers] Faltava um, ' + n + '... [laughs] e era tu!';
  if (rebuys > 1) return '[incredulous] ' + rebuys + ' recompras, ' + n + '? [laughs] Pra isso?';
  if (attacker) {
    const by = nickname(attacker.name);
    return [
      '[excited] ' + by + ' mandou ' + n + ' pra casa! [laughs] Se fodeu!',
      '[teasing] Ô ' + n + ', pede as fichas de volta pra ' + by + '! [laughs]',
      '[whispers] Cadê as fichas de ' + n + '? [mischievously] Pergunta pra ' + by + '!',
    ][(ranking.length - place) % 3];
  }
  return [
    '[mischievously] Ô ' + n + '... [shouts] se fodeu! [laughs] Vem cá, cê sabe embaralhar?',
    '[laughs] Já era, ' + n + '! [teasing] Vai lá buscar o gelo.',
    '[whispers] Silêncio... [serious] um minuto de silêncio pelas fichas de ' + n + '.',
  ][(ranking.length - place) % 3];
}

function rebuyLine(n: string, count: number) {
  switch (rebuyTier(count)) {
    case 1:
      return '[teasing] Ih, ' + n + '... vai perder mais dinheiro?';
    case 2:
      return '[incredulous] De novo, ' + n + '? [laughs] Tá rasgando dinheiro!';
    case 3:
      return '[excited] Chamem o gerente! [laughs] ' + n + ' estourou o limite!';
    default:
      return [
        '[incredulous] De onde vem tanta grana, ' + n + '? [shouts] Dinheiro infinito!',
        '[whispers] Ô ' + n + '... [laughs] tu já decorou a chave do Pix?',
        '[teasing] ' + n + ', tu veio jogar ou patrocinar a mesa?',
      ][(count - 4) % 3];
  }
}

export function narrator(key: string | undefined, voice = 'FOhTvAmqIK234DPck9zT') {
  const cache = new Map<string, Promise<Buffer>>();
  let requests: number[] = [];
  return async (line: string) => {
    if (!key || !/^[\w-]{1,80}$/.test(voice)) return;
    const hit = cache.get(line);
    if (hit) return hit;
    const now = Date.now();
    requests = requests.filter((t) => now - t < 3600000);
    if (requests.length >= 100 || requests.filter((t) => now - t < 60000).length >= 12) return;
    requests.push(now);
    const loading = (async () => {
      const res = await fetch(
        'https://api.elevenlabs.io/v1/text-to-speech/' + voice + '?output_format=mp3_44100_128',
        {
          method: 'POST',
          headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: line,
            model_id: 'eleven_v4',
            language_code: 'pt',
            voice_settings: { stability: 0.5 },
          }),
          signal: AbortSignal.timeout(4500),
        },
      );
      if (!res.ok || !res.headers.get('content-type')?.startsWith('audio/')) throw Error();
      const clip = Buffer.from(await res.arrayBuffer());
      if (!clip.length || clip.length > 500000) throw Error();
      return clip;
    })();
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(line, loading);
    try {
      return await loading;
    } catch {
      cache.delete(line);
      throw Error('Narração indisponível.');
    }
  };
}
