import { exchangeReminder } from '../utils/chipKit';
import { brl, chips } from '../utils/format';
import { useState } from 'react';
import {
  Coins,
  Timer,
  Pencil,
  History as HistoryIcon,
  Layers,
  LayoutDashboard,
  Monitor,
  QrCode,
  Settings as Gear,
} from 'lucide-react';
import { Brand, type GameProps } from './Common';
import { SeatBar } from './Seating';
import { Clock } from './Clock';
import { unlock } from '../utils/sound';
import { Pool } from './Money';
import { MySeat, Players, Queue } from './Players';
import { ChipPlanner } from './ChipPlanner';
import { Structure } from './Structure';
import { History, Invite, Settings } from './Settings';

export function Dashboard(props: GameProps) {
  const { s, view } = props;
  const host = view.role === 'host';
  const [tab, setTab] = useState('Mesa');
  const [modal, setModal] = useState<'settings' | 'invite' | 'prices'>();
  const [tv, setTv] = useState(false);
  const stages = s.blinds.filter((l) => l.kind === 'level');
  const reminder = host && tab === 'Mesa' && !tv ? exchangeReminder(s) : undefined;
  const uniform = stages.every((l) => l.durationMinutes === stages[0].durationMinutes);
  const close = () => setModal(undefined);
  async function openTV() {
    if (host) unlock();
    setTab('Mesa');
    // WebKit can put the fullscreen document above an already-open modal.
    // Mount the TV after the transition, including when fullscreen was denied.
    await document.documentElement.requestFullscreen?.().catch(() => {});
    setTv(true);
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
              { label: 'Fichas', Icon: Coins },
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
        {host && tab === 'Mesa' && !s.finished && (
          <div className="setup-strip">
            <button onClick={() => setModal('prices')}>
              <Coins />
              <span>
                Buy-in <strong>{brl(s.buyIn)}</strong>
              </span>
              <small>{chips(s.startingStack)} fichas</small>
              <Pencil />
            </button>
            <button onClick={() => setTab('Blinds')}>
              <Timer />
              <span>
                Blinds <strong>{stages.length} níveis</strong>
              </span>
              <small>
                {uniform ? stages[0]?.durationMinutes + ' min por nível' : 'Tempos variados'}
              </small>
              <Pencil />
            </button>
          </div>
        )}
        {reminder && (
          <button className="kit-reminder" onClick={() => setTab('Fichas')}>
            <Coins />
            Troca entre mãos · {reminder} · Conferir fichas
          </button>
        )}
        {tab === 'Mesa' && !tv && <SeatBar {...props} />}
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
        {tab === 'Fichas' && <ChipPlanner {...props} />}
        {tab === 'Blinds' && <Structure {...props} />}
        {tab === 'Histórico' && <History {...props} />}
      </main>
      {(modal === 'settings' || modal === 'prices') && (
        <Settings {...props} editPrices={modal === 'prices'} close={close} />
      )}
      {modal === 'invite' && <Invite code={view.code!} close={close} />}
    </div>
  );
}
