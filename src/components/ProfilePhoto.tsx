import { useRef, useState, useEffect } from 'react';
import { PortraitStudio } from './PortraitStudio';
import type { PortraitAccess } from '../utils/portraits';
import { Camera, Trash2, Sparkles, Undo2 } from 'lucide-react';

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

async function prepare(file: Blob, forStudio = false) {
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
    function crop(width: number) {
      canvas.width = canvas.height = width;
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
        width,
        width,
      );
      return canvas.toDataURL('image/jpeg', width > 160 ? 0.88 : 0.8);
    }
    return {
      thumbnail: crop(160),
      large: forStudio ? crop(Math.max(160, Math.min(size, 640))) : undefined,
    };
  } catch {
    throw Error('Não foi possível ler a foto. Tente outra em JPEG ou PNG.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PhotoPicker({
  value,
  access,
  onChange,
  busy,
  setBusy,
}: {
  value: string | null;
  access?: PortraitAccess;
  onChange: (photo: string | null) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const [editor, setEditor] = useState(false);
  const [large, setLarge] = useState<string>();
  const [original, setOriginal] = useState<string>();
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
            const result = await prepare(image, !!access);
            if (mounted.current) {
              setLarge(result.large);
              setOriginal(undefined);
              onChange(result.thumbnail);
            }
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
            setOriginal(undefined);
            setLarge(undefined);
            onChange(null);
          }}
        >
          <Trash2 />
        </button>
      )}
      {value && access && (
        <div className="portrait-open">
          <button type="button" disabled={busy} onClick={() => setEditor(true)}>
            <Sparkles /> Personalizar com IA
          </button>
          {original && (
            <button
              type="button"
              className="plain"
              onClick={() => {
                onChange(original);
                setOriginal(undefined);
              }}
            >
              <Undo2 /> Voltar à original
            </button>
          )}
        </div>
      )}
      {value && access && editor && (
        <PortraitStudio
          access={access}
          original={large || original || value}
          source={large || ((original || value).startsWith('/') ? 'current' : original || value)}
          close={() => setEditor(false)}
          accept={async (blob) => {
            const result = await prepare(blob);
            if (mounted.current) {
              setOriginal(original || value);
              onChange(result.thumbnail);
            }
          }}
        />
      )}
      {error && (
        <small role="alert" className="red">
          {error}
        </small>
      )}
    </div>
  );
}
