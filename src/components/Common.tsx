import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import spade from '../assets/spade.svg';
import type { TournamentState, View } from '../types';
import type { Send } from '../hooks/useTournament';

export const ErrorMessage = createContext('');
export type GameProps = {
  s: TournamentState;
  view: View;
  send: Send;
  offset: { current: number };
  offline: boolean;
  logout: () => void;
};

export function Brand() {
  return (
    <a href="/" className="brand">
      <img src={spade} alt="" />
      GranSenzala
    </a>
  );
}

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal-body flow">
        <div className="row">
          <h2>{title}</h2>
          <button type="button" className="icon plain" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </div>
        {children}
        <div className="error-inline" role="alert">
          {useContext(ErrorMessage)}
        </div>
      </div>
    </dialog>
  );
}

export function Suits() {
  return (
    <span className="suits" aria-hidden="true">
      ♠ <span>♥</span> ♣ <span>♦</span>
    </span>
  );
}

// Native confirmation prompts can force browsers out of fullscreen.
export function ConfirmButton({
  children,
  message,
  onConfirm,
  className,
  label,
}: {
  children: ReactNode;
  message?: string;
  onConfirm: () => Promise<boolean>;
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        onClick={() => (message ? setOpen(true) : void onConfirm())}
      >
        {children}
      </button>
      {open && (
        <Modal title="Confirmar ação" close={() => setOpen(false)}>
          <p>{message}</p>
          <button
            className="primary"
            onClick={async () => {
              if (await onConfirm()) setOpen(false);
            }}
          >
            Confirmar
          </button>
          <button onClick={() => setOpen(false)}>Cancelar</button>
        </Modal>
      )}
    </>
  );
}
