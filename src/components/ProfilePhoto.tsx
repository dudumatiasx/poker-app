import { useRef, useState, useEffect } from 'react';
import { Camera, Trash2 } from 'lucide-react';

export function Avatar({ name, photoId }: { name: string; photoId?: string }) {
  const [failed, setFailed] = useState('');
  if (photoId && photoId !== failed)
    return (
      <img
        className="avatar"
        src={'/api/avatar/' + photoId}
        alt={'Foto de ' + name}
        onError={() => setFailed(photoId)}
      />
    );
  const parts = name.split(/\s+/);
  return (
    <span className="avatar" style={{ '--hue': (name.charCodeAt(0) * 57) % 360 } as React.CSSProperties}>
      {(parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase()}
    </span>
  );
}

async function thumbnail(file: File) {
  if (file.size > 20 * 1024 * 1024) throw Error('Escolha uma foto de até 20 MB.');
  if (!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type))
    throw Error('Escolha uma foto em JPEG, PNG ou WebP.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const size = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      (img.naturalWidth - size) / 2,
      (img.naturalHeight - size) / 2,
      size,
      size,
      0,
      0,
      160,
      160,
    );
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    throw Error('Não foi possível ler a foto. Tente outra em JPEG ou PNG.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoPicker({
  value,
  onChange,
  busy,
  setBusy,
}: {
  value: string | null;
  onChange: (photo: string | null) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      setBusy(false);
    };
  }, [setBusy]);
  const [error, setError] = useState('');
  return (
    <div className="photo-picker">
      <input
        hidden
        ref={file}
        aria-label="Escolher foto"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
        onChange={async (e) => {
          const image = e.target.files?.[0];
          e.target.value = '';
          if (!image) return;
          setError('');
          setBusy(true);
          try {
            const result = await thumbnail(image);
            if (mounted.current) onChange(result);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            if (mounted.current) setBusy(false);
          }
        }}
      />
      <button
        type="button"
        disabled={busy}
        className="plain photo-choice"
        onClick={() => file.current?.click()}
      >
        {value ? (
          <img className="avatar" src={value} alt="Prévia da foto" />
        ) : (
          <span className="photo-camera">
            <Camera />
          </span>
        )}
        <span>
          {busy ? 'Preparando…' : value ? 'Trocar foto' : 'Adicionar foto'}
          <small>Opcional · Visível na mesa</small>
        </span>
      </button>
      {value && (
        <button
          type="button"
          className="icon plain red"
          aria-label="Remover foto"
          disabled={busy}
          onClick={() => {
            setError('');
            onChange(null);
          }}
        >
          <Trash2 />
        </button>
      )}
      {error && (
        <small role="alert" className="red">
          {error}
        </small>
      )}
    </div>
  );
}
