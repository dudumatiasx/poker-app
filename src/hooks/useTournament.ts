import { useCallback, useEffect, useRef, useState } from 'react';
import type { Command, TournamentState, View } from '../types';

type Data = View & { tag: string };
export type Send = (action: Command) => Promise<boolean>;

export function useTournament() {
  const [view, setView] = useState<Data>();
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const code = useRef(new URLSearchParams(location.search).get('sala')?.toUpperCase() || '');
  const current = useRef<Data>();
  const syncing = useRef<AbortController>();
  const writing = useRef(false);
  const offset = useRef(0);

  const sync = useCallback(
    async (params?: { action?: Command; login?: string; logout?: boolean; enter?: string }) => {
      if (writing.current || (!params && syncing.current)) return false;
      syncing.current?.abort();
      const controller = new AbortController();
      syncing.current = controller;
      const timer = window.setTimeout(() => controller.abort('timeout'), 8000);
      if (params) {
        setError('');
        writing.current = true;
        setBusy(true);
      }
      const start = Date.now();
      const room = params?.enter ?? code.current;
      try {
        const response = await fetch('/api/room', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            ...params,
            code: room,
            revision: current.current?.revision,
            known: params ? undefined : current.current?.tag,
          }),
        });
        const data = await response.json();
        if (controller.signal.aborted) return false;
        setOffline(false);
        if (!response.ok) {
          setError(data.error || 'Não foi possível concluir.');
          if (response.status === 404 || (!params && room && response.status === 400)) {
            code.current = '';
            history.replaceState(null, '', '/');
            current.current = undefined;
            setView(undefined);
          }
          return false;
        }
        offset.current = data.now - (Date.now() + start) / 2;
        if (data.role) {
          if (params?.enter) {
            code.current = params.enter;
            history.replaceState(null, '', '/?sala=' + params.enter);
          }
          current.current = data;
          setView(data);
        }
        return true;
      } catch {
        if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
          setOffline(true);
          if (params) setError('Sem confirmação. Confira a sala antes de tentar de novo.');
        }
        return false;
      } finally {
        clearTimeout(timer);
        if (syncing.current === controller) syncing.current = undefined;
        if (params) {
          writing.current = false;
          setBusy(false);
        }
      }
    },
    [],
  );
  useEffect(() => {
    const poll = () => {
      if (!document.hidden) void sync();
    };
    poll();
    const interval = setInterval(poll, 1500);
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('online', poll);
    return () => {
      syncing.current?.abort();
      syncing.current = undefined;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', poll);
      window.removeEventListener('online', poll);
    };
  }, [sync]);
  const send: Send = (action) => sync({ action });
  return { view, error, setError, offline, busy, sync, send, offset };
}

export function useSeconds(s: TournamentState, offset: { current: number }) {
  const { endsAt, remainingMs } = s.timer;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => refresh(Math.ceil((endsAt - Date.now() - offset.current) / 1000)), 200);
    return () => clearInterval(id);
  }, [endsAt, offset]);
  return Math.max(0, Math.ceil((endsAt ? endsAt - Date.now() - offset.current : remainingMs) / 1000));
}
