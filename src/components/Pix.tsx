import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Wallet } from 'lucide-react';
import { validPixKey } from '../utils/pix';
import { brl } from '../utils/format';

export function PixField({ value, change }: { value: string; change: (value: string) => void }) {
  const invalid = !!value.trim() && !validPixKey(value);
  return (
    <label>
      Chave Pix do torneio
      <input
        placeholder="CPF, CNPJ, celular, e-mail ou aleatória"
        value={value}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        aria-invalid={invalid}
        onChange={(e) => change(e.target.value)}
      />
      {invalid && <small className="red">Confira o formato da chave Pix.</small>}
      <small>Opcional. Quem tiver o código da sala poderá ver e copiar a chave.</small>
    </label>
  );
}

type Props = { value: string; label: string; amount?: number; hint?: string };

export function PixCard({ value, label, amount, hint }: Props) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const keyText = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    setStatus('idle');
  }, [value]);
  useEffect(() => {
    if (status !== 'copied') return;
    const timeout = setTimeout(() => setStatus('idle'), 2400);
    return () => clearTimeout(timeout);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('copied');
    } catch {
      setStatus('manual');
      if (keyText.current) window.getSelection()?.selectAllChildren(keyText.current);
    }
  }

  return (
    <div className="pix-card">
      <div className="row">
        <strong>
          <Wallet /> Pix · {label}
        </strong>
        {amount !== undefined && <b>{brl(amount)}</b>}
      </div>
      <span ref={keyText} className="pix-key">
        {value}
      </span>
      <button type="button" onClick={copy} aria-live="polite">
        {status === 'copied' ? (
          <>
            <Check /> Chave copiada!
          </>
        ) : (
          <>
            <Copy /> Copiar chave Pix
          </>
        )}
      </button>
      {status === 'manual' && (
        <small role="status">Toque e segure a chave para copiar manualmente.</small>
      )}
      {hint && <small>{hint}</small>}
    </div>
  );
}
