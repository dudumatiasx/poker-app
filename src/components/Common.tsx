import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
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
      onCancel={close}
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
