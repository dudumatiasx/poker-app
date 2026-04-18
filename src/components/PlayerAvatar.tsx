import { useState } from 'react';
import { getPlayerInitials, getPlayerPhotoSrc } from '../utils/playerPhotos';

type Props = {
  name: string;
  sizeClassName?: string;
  textClassName?: string;
};

export function PlayerAvatar({ name, sizeClassName = 'h-11 w-11', textClassName = 'text-sm' }: Props) {
  const src = getPlayerPhotoSrc(name);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full border border-gold-700/40 bg-gradient-to-br from-gold-500/20 to-neutral-900 text-gold-200 ${sizeClassName} ${textClassName}`}
        aria-label={`Avatar de ${name}`}
      >
        <span className="font-semibold tracking-wide">{getPlayerInitials(name)}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      className={`shrink-0 rounded-full border border-gold-700/40 object-cover ${sizeClassName}`}
      onError={() => setFailed(true)}
    />
  );
}
