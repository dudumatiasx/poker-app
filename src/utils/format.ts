export const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const mmss = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m.toString().padStart(2, '0')}:${r.toString().padStart(2, '0')}`;
};

export const chips = (n: number) => n.toLocaleString('pt-BR');

export function inviteUrl(code: string) {
  return location.origin + '/?sala=' + code;
}
