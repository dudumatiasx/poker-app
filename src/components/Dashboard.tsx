import { useState } from 'react';
import {
  History as HistoryIcon,
  Layers,
  LayoutDashboard,
  Monitor,
  QrCode,
  Settings as Gear,
} from 'lucide-react';
import { Brand, type GameProps } from './Common';
import { Clock } from './Clock';
import { Pool } from './Money';
import { MySeat, Players, Queue } from './Players';
import { Structure } from './Structure';
import { History, Invite, Settings } from './Settings';

export function Dashboard(props: GameProps) {
  const { s, view } = props;
  const host = view.role === 'host';
  const [tab, setTab] = useState('Mesa');
  const [modal, setModal] = useState<'settings' | 'invite'>();
  const [tv, setTv] = useState(false);
  const close = () => setModal(undefined);
  function openTV() {
    setTab('Mesa');
    setTv(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function closeTV() {
    setTv(false);
    if (document.fullscreenElement) void document.exitFullscreen();
  }
  return (
    <div className="dashboard">
      <header className="topbar">
        <div className="wrap row">
          <Brand />
          <nav>
            {[
              { label: 'Mesa', Icon: LayoutDashboard },
              { label: 'Blinds', Icon: Layers },
              ...(host ? [{ label: 'Histórico', Icon: HistoryIcon }] : []),
            ].map(({ label, Icon }) => (
              <button key={label} aria-current={tab === label} onClick={() => setTab(label)}>
                <Icon />
                {label}
              </button>
            ))}
          </nav>
          <div className="cluster">
            <button onClick={openTV}>
              <Monitor /> Modo TV
            </button>
            {host && (
              <button aria-label="Configurações" className="icon" onClick={() => setModal('settings')}>
                <Gear />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap flow">
        <div className="row title-row">
          <div>
            <span className="eyebrow">Sala {view.code}</span>
            <h1>{s.name}</h1>
          </div>
          {host && (
            <div className="cluster">
              <span className={'status' + (s.registration && !s.finished ? ' live' : '')}>
                {s.finished
                  ? 'Encerrado'
                  : s.registration
                    ? 'Inscrições abertas'
                    : 'Inscrições fechadas'}
              </span>
              {!s.finished && (
                <button className="primary" onClick={() => setModal('invite')}>
                  <QrCode /> Convidar
                </button>
              )}
            </div>
          )}
        </div>
        {host && !tv && <Queue {...props} />}
        <div hidden={tab !== 'Mesa'}>
          <div className={'game-grid' + (host ? '' : ' mobile-seat')}>
            <Clock {...props} tv={tv} exit={closeTV} />
            {!host && <MySeat {...props} />}
            <Pool {...props} />
          </div>
          <Players {...props} />
          {!host && (
            <a className="btn plain" href="/?organizar">
              Área do organizador
            </a>
          )}
        </div>
        {tab === 'Blinds' && <Structure {...props} />}
        {tab === 'Histórico' && <History {...props} />}
      </main>
      {modal === 'settings' && <Settings {...props} close={close} />}
      {modal === 'invite' && <Invite code={view.code!} close={close} />}
    </div>
  );
}
