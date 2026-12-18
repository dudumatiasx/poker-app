import { bb, exchangeReminder } from '../utils/chipKit';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Coins,
  Laugh,
  LogOut,
  Pause,
  Play,
  Trophy,
  SlidersHorizontal,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import spade from '../assets/spade.svg';
import { brl, chips, inviteUrl, mmss } from '../utils/format';
import { prizes, prizeSplit, summary, total } from '../utils/game';
import { ErrorMessage, Modal, type GameProps } from './Common';
import { Avatar } from './ProfilePhoto';
import { Elimination, Purchase, Queue } from './Players';
import { FinishButton } from './Settings';
import { capacity, occupied, seatLabel, tableChips } from '../utils/tables';
import { SeatBar } from './Seating';
import { TVMoments } from './TVMoments';

type Stats = ReturnType<typeof summary>;
type TVProps = GameProps & {
  exit: () => void;
  seconds: number;
  sound: boolean;
  announcement: string;
  status: ReactNode;
  audio: ReactNode;
  timer: ReactNode;
  controls: ReactNode;
};

function useScreen() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    let lock: WakeLockSentinel | undefined;
    let mounted = true;
    async function keepAwake() {
      if (document.hidden || !navigator.wakeLock || (lock && !lock.released)) return;
      const next = await navigator.wakeLock.request('screen').catch(() => undefined);
      if (!mounted) void next?.release();
      else lock = next;
    }
    void keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', keepAwake);
      void lock?.release();
      dialog.close();
    };
  }, []);
  return ref;
}

function Board({
  stats,
  props,
  manage,
  fun,
}: {
  stats: Stats;
  props: GameProps;
  manage?: (id: string) => void;
  fun: boolean;
}) {
  const { s, view } = props;
  const { active, knockouts } = stats;
  const tables = s.seating?.tables;
  const [filter, setFilter] = useState(-1);
  const [group, setGroup] = useState(0);
  const multi = !s.finished && tables && tables.length > 1;
  const rotating = multi && filter === -1;
  const groups = rotating ? tables.length + Number(active < stats.ranking.length) : 1;
  const current = group % groups;
  const focusIndex = rotating ? current : filter - 1;
  const focus = multi ? tables[focusIndex] : undefined;
  const eliminated = rotating && current === tables.length;
  const ranking = focus
    ? occupied(focus).map((id) => s.players.find((p) => p.id === id)!)
    : eliminated
      ? stats.ranking.slice(active)
      : stats.ranking;
  const { totals, estimated } = tableChips(s);
  const pagination = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(9);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const pages = Math.max(1, Math.ceil(ranking.length / size));
  const page = Math.min(index, pages - 1);
  useEffect(() => {
    const el = list.current!;
    const observer = new ResizeObserver(() => {
      const row = el.querySelector<HTMLElement>('.tv-player');
      if (!row) return;
      const rowHeight = row.offsetHeight;
      const available = el.clientHeight + (pagination.current?.offsetHeight ?? 0);
      const fits = available >= ranking.length * rowHeight;
      setSize(fits ? ranking.length : Math.max(1, Math.floor(el.clientHeight / rowHeight)));
    });
    observer.observe(el);
    const row = el.querySelector<HTMLElement>('.tv-player');
    if (row) observer.observe(row);
    return () => observer.disconnect();
  }, [ranking.length, ranking[page * size]?.id]);
  useEffect(() => {
    if (pages === 1 && paused) {
      setPaused(false);
      return;
    }
    if (paused || (pages < 2 && groups === 1)) return;
    const id = window.setTimeout(() => {
      if (page + 1 === pages) {
        setIndex(0);
        setGroup((current + 1) % groups);
      } else setIndex(page + 1);
    }, 8000);
    return () => clearTimeout(id);
  }, [pages, page, current, groups, paused, filter]);
  const champion = s.finished && active === 1;
  const Row = manage ? 'button' : 'div';
  return (
    <aside className="tv-board">
      <div className="row tv-heading">
        <h2>
          {focus
            ? 'Mesa ' + (focusIndex + 1)
            : eliminated
              ? 'Eliminados'
              : tables?.length === 1 && !s.finished
                ? 'Mesa final'
                : 'Jogadores'}
        </h2>
        <span>
          {focus
            ? ranking.length + ' na mesa · ' + active + ' em jogo'
            : active + ' de ' + stats.ranking.length + (s.finished ? ' na final' : ' em jogo')}
        </span>
      </div>
      {!s.finished && active > 0 && (tables || (view.role === 'host' && active > capacity)) && (
        <div className="tv-seating">
          {tables && tables.length > 1 && (
            <select
              aria-label="Mesa em destaque nesta TV"
              value={rotating ? -1 : focus ? filter : 0}
              onChange={(e) => {
                setFilter(Number(e.target.value));
                setGroup(0);
                setIndex(0);
                setPaused(false);
              }}
            >
              <option value={-1}>Rodízio · 8 s</option>
              <option value={0}>Todas as mesas</option>
              {tables.map((table, i) => (
                <option key={i} value={i + 1}>
                  Mesa {i + 1} · {occupied(table).length} em jogo
                </option>
              ))}
            </select>
          )}
          <SeatBar {...props} tv />
        </div>
      )}
      <div className="tv-chip-meter">
        {focus && (
          <div>
            <small>{estimated ? 'Na mesa · estimativa' : 'Fichas na mesa'}</small>
            <strong>
              {estimated && '≈ '}
              {chips(totals[focusIndex])}
            </strong>
          </div>
        )}
        <div>
          <small>Fichas no jogo</small>
          <strong>{chips(stats.issued)}</strong>
        </div>
        {!focus && (
          <div>
            <small>Rebuys · Add-ons</small>
            <strong>
              {stats.small + stats.big} · {stats.addons}
            </strong>
          </div>
        )}
      </div>
      <div className="row tv-columns">
        <span>Participante</span>Investido
      </div>
      <div ref={list} className="tv-list">
        {!ranking.length && (
          <p>
            {s.registration && !s.finished
              ? 'Escaneie o QR Code para entrar na mesa.'
              : 'Nenhum jogador inscrito.'}
          </p>
        )}
        {ranking.slice(page * size, (page + 1) * size).map((p, i) => {
          const ko = knockouts.get(p.id);
          const count = p.rebuys25 + p.rebuys50;
          return (
            <Row
              key={p.id}
              className={'tv-player' + (!p.active ? ' out' : '')}
              aria-label={manage ? 'Gerenciar ' + p.name : undefined}
              onClick={manage ? () => manage(p.id) : undefined}
            >
              <Avatar {...p} />
              <span>
                <b title={p.name}>{p.name}</b>
                <small>
                  {!p.active
                    ? (eliminated ? active : 0) + page * size + i + 1 + 'º · Eliminado'
                    : champion
                      ? 'Campeão'
                      : s.finished
                        ? 'Finalista'
                        : seatLabel(s, p.id) || 'Em jogo'}
                  {ko && ' · ' + ko + ' KO'}
                </small>
              </span>
              <span>
                <b>{brl(total(s, p))}</b>
                <small>
                  {count
                    ? count + (count === 1 ? ' rebuy' : ' rebuys')
                    : p.boughtIn
                      ? 'Buy-in'
                      : 'Sem buy-in'}
                  {p.addon && ' + add-on'}
                </small>
              </span>
            </Row>
          );
        })}
      </div>
      {pages > 1 && (
        <div className="row tv-pages" ref={pagination}>
          <button
            className="icon"
            aria-label="Página anterior"
            onClick={() => {
              setPaused(true);
              setIndex((page + pages - 1) % pages);
            }}
          >
            <ChevronLeft />
          </button>
          <button
            className="plain"
            aria-label={paused ? 'Retomar rodízio' : 'Pausar rodízio'}
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play /> : <Pause />}
            {page + 1} / {pages}
          </button>
          <button
            className="icon"
            aria-label="Próxima página"
            onClick={() => {
              setPaused(true);
              setIndex((page + 1) % pages);
            }}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      <Highlights stats={stats} s={s} fun={fun} />
    </aside>
  );
}

function Highlights({ stats, s, fun }: { stats: Stats; s: GameProps['s']; fun: boolean }) {
  const { ranking, active, knockouts, small, big, addons } = stats;
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => i + 1), 7500);
    return () => clearInterval(id);
  }, []);
  const slides = [['Compras do torneio', small + big + ' rebuys · ' + addons + ' add-ons']];
  if (!s.finished && active === 2 && ranking.length > 2)
    slides.unshift(['Heads-up', ranking[0].name + ' × ' + ranking[1].name]);
  if (!s.finished && !s.registration && active === s.percentages.length + 1)
    slides.unshift(['Na bolha', 'Só falta uma eliminação pra faixa de prêmios']);
  function leader(label: string, scores: number[], unit: string) {
    const max = Math.max(0, ...scores);
    if (!max) return;
    const top = ranking.filter((_, i) => scores[i] === max);
    slides.push([
      label,
      (top.length === 1 ? top[0].name : top.length + ' empatados') +
        ' · ' +
        max +
        ' ' +
        unit +
        (max > 1 && unit === 'rebuy' ? 's' : ''),
    ]);
  }
  leader(
    fun ? 'Carrasco da mesa' : 'Mais eliminações',
    ranking.map((p) => knockouts.get(p.id) ?? 0),
    'KO',
  );
  leader(
    fun ? 'Sócio da casa' : 'Mais rebuys',
    ranking.map((p) => p.rebuys25 + p.rebuys50),
    'rebuy',
  );
  const reminder = exchangeReminder(s);
  if (reminder) slides.unshift(['Troca entre mãos', reminder]);
  const [label, detail] = slides[index % slides.length];
  return (
    <div className="tv-highlight">
      <Trophy />
      <div>
        <small>{label}</small>
        <strong title={detail}>{detail}</strong>
      </div>
    </div>
  );
}

export function TableTV(props: TVProps) {
  const { s, view, exit, send, status, controls, timer, audio, announcement, seconds } = props;
  const ref = useScreen();
  const error = useContext(ErrorMessage);
  const host = view.role === 'host';
  const [fun, setFun] = useState(() => localStorage.getItem('tv-fun') !== 'off');
  const [settings, setSettings] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [purchase, setPurchase] = useState(false);
  const [orders, setOrders] = useState(false);
  const player = s.players.find((p) => p.id === selected);
  const stats = summary(s);
  const { active, pool, ranking, average } = stats;
  const winner = s.finished && active === 1 ? ranking[0] : undefined;
  const payouts = prizes(pool, prizeSplit(s));
  const currentBig = s.blinds[s.currentLevel].bigBlind;
  const rest = s.blinds.slice(s.currentLevel + 1);
  const nextBreak = rest.findIndex((l) => l.kind === 'break');
  const untilBreak = rest
    .slice(0, nextBreak)
    .reduce((time, l) => time + 60 * l.durationMinutes, seconds);
  const breakTime =
    untilBreak >= 3600
      ? Math.floor(untilBreak / 3600) + 'h ' + mmss(untilBreak % 3600)
      : mmss(untilBreak);
  const close = () => {
    setSelected(undefined);
    setPurchase(false);
  };
  useEffect(() => {
    if (!view.queue.length) setOrders(false);
  }, [view.queue.length]);
  return (
    <dialog className="tv" aria-label="Modo TV" ref={ref} onCancel={exit}>
      <div className="tv-bar row">
        <h1 title={s.name}>
          <img src={spade} alt="" />
          {s.name}
        </h1>
        <div className="cluster">
          {host && !s.finished && active === 1 && ranking.length > 1 && !view.queue.length && (
            <FinishButton s={s} send={send} />
          )}
          {host && view.queue.length > 0 && (
            <button className="primary" onClick={() => setOrders(true)}>
              Pedidos ({view.queue.length})
            </button>
          )}
          <button
            aria-pressed={fun}
            className="tv-fun"
            onClick={() => {
              setFun(!fun);
              localStorage.setItem('tv-fun', fun ? 'off' : 'on');
            }}
          >
            <Laugh />
            Zoeira
          </button>
          <button
            className="icon"
            aria-label="Som e efeitos"
            title="Som e efeitos"
            onClick={() => setSettings(true)}
          >
            <SlidersHorizontal />
          </button>
          {audio}
          <button onClick={exit} aria-label="Sair do modo TV">
            <LogOut />
            <span>Sair do modo TV</span>
          </button>
        </div>
      </div>
      <section className="tv-stage">
        <div className="tv-felt">
          <i aria-hidden="true" className="rail-suits">
            <span>♠</span>
            <span>♥</span>
            <span>♣</span>
            <span>♦</span>
          </i>
          <div className="tv-center">
            {s.finished ? (
              <div className="tv-result">
                <Crown />
                <small>{winner ? 'Campeão da mesa' : 'Torneio encerrado'}</small>
                {winner && (
                  <>
                    <Avatar {...winner} />
                    <strong>{winner.name}</strong>
                    <span>{brl(payouts[0])}</span>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="rail-level">{status}</div>
                {timer}
                <div className="tv-break">
                  {nextBreak >= 0 && (
                    <>
                      Intervalo em <b>{breakTime}</b>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
          {controls}
        </div>
        <div className="tv-summary">
          <div>
            <Trophy />
            <small>Premiação</small>
            <strong>{brl(pool)}</strong>
          </div>
          <div>
            <Crown />
            <small>1º lugar</small>
            <strong>{brl(payouts[0])}</strong>
          </div>
          <div>
            <Coins />
            <small>Stack médio{currentBig && active > 0 ? ' · ' + bb(average, currentBig) : ''}</small>
            <strong>{chips(average)}</strong>
          </div>
          {s.registration && !s.finished && (
            <div className="tv-invite">
              <QRCodeSVG value={inviteUrl(view.code!)} marginSize={4} size={140} />
              <div>
                <small>Entrar na mesa</small>
                <b>{view.code}</b>
              </div>
            </div>
          )}
        </div>
        {announcement && (
          <div role="status" className="announcement">
            {announcement}
          </div>
        )}
        {props.offline && (
          <div role="status" className="announcement">
            Sem conexão. Tentando reconectar…
          </div>
        )}
        {error && !orders && !player && (
          <div role="alert" className="announcement">
            {error}
          </div>
        )}
      </section>
      <Board
        stats={stats}
        props={props}
        fun={fun}
        manage={host && !s.finished ? setSelected : undefined}
      />
      <TVMoments {...props} fun={fun} settings={settings} close={() => setSettings(false)} />
      {host && orders && view.queue.length > 0 && (
        <Modal title="Pedidos da mesa" close={() => setOrders(false)} wide>
          <Queue {...props} />
        </Modal>
      )}
      {host &&
        player &&
        !s.finished &&
        (purchase && player.active ? (
          <Purchase {...props} p={player} close={close} />
        ) : (
          <Modal title={player.name} close={close}>
            <p>Investido · {brl(total(s, player))}</p>
            {player.active && (
              <button onClick={() => setPurchase(true)}>
                <Coins /> Lançar rebuy ou add-on
              </button>
            )}
            <Elimination {...props} p={player} close={close} />
          </Modal>
        ))}
    </dialog>
  );
}
