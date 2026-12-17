import { useEffect } from 'react';
import { WifiOff, X } from 'lucide-react';
import { useTournament } from './hooks/useTournament';
import { Entrance } from './components/Entrance';
import { ErrorMessage } from './components/Common';
import { Dashboard } from './components/Dashboard';

export default function App() {
  const game = useTournament();
  const { view, offline, error, setError, send, offset, sync } = game;
  useEffect(() => {
    if (!error) return;
    const timeout = setTimeout(() => setError(''), 5500);
    return () => clearTimeout(timeout);
  }, [error, setError]);
  const login = new URLSearchParams(location.search).has('organizar') && view?.role === 'player';
  return (
    <ErrorMessage.Provider value={error}>
      {!login && view?.state && (view.role === 'host' || view.role === 'player') ? (
        <Dashboard
          key={view.code + view.role}
          s={view.state}
          view={view}
          send={send}
          offset={offset}
          offline={offline}
          logout={() => void sync({ logout: true })}
        />
      ) : (
        <Entrance {...game} view={login && view ? { ...view, state: undefined } : view} />
      )}
      {offline && (
        <div role="status" className="offline">
          <WifiOff /> Sem conexão. Tentando reconectar…
        </div>
      )}
      {error && (
        <button role="alert" className="toast" onClick={() => setError('')}>
          {error}
          <X />
        </button>
      )}
    </ErrorMessage.Provider>
  );
}
