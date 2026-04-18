const playerPhotoMap: Record<string, string> = {
  Nicolas: '/Nicolas.jpeg',
  Bolin: '/Bolinho.jpeg',
  Ricardo: '/Ricardo.jpeg',
  'João Blia': '/Blia.jpeg',
  'JoÃ£o Blia': '/Blia.jpeg',
  Buffon: '/Buffon.jpeg',
  Barp: '/Barp.jpeg',
  Thiago: '/Thiago.jpeg',
  Dudu: '/Dudu.jpeg',
  Almera: '/Almera.jpeg',
};

export function getPlayerPhotoSrc(name: string): string | null {
  return playerPhotoMap[name] ?? null;
}

export function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
