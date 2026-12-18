import { useEffect, useRef, useState } from 'react';
import { Armchair, ArrowRight, ChevronRight, Crown, Shuffle } from 'lucide-react';
import { capacity, occupied, seatLabel, seatOf, tableSizes, tableChips } from '../utils/tables';
import { StageFX } from './StageFX';
import { playCue } from '../utils/mixer';
import { chips, mmss } from '../utils/format';
import type { TournamentState } from '../types';
import { ConfirmButton, Modal, type GameProps } from './Common';
import { Avatar } from './ProfilePhoto';
import './seating.css';

type Props = Pick<GameProps, 's' | 'view' | 'send'>;

function TableMap({ s, me }: { s: TournamentState; me?: string }) {
  const { tables } = s.seating!;
  const { totals, estimated } = tableChips(s);
  const mine = me && seatOf(s, me)?.table;
  const players = new Map(s.players.map((p) => [p.id, p]));
  return (
    <div className={'seat-map' + (tables.length === 1 ? ' single' : '')}>
      {tables.map((table, i) => (
        <section key={i} className="seat-table" data-mine={mine === i + 1}>
          <div className="seat-table-head">
            <span aria-hidden="true">{['♠', '♦', '♣', '♥'][i % 4]}</span>
            <div>
              <h3>Mesa {i + 1}</h3>
              <small>
                {estimated && '≈ '}
                {chips(totals[i])} fichas
              </small>
            </div>
            <small>
              {occupied(table).length} / {capacity}
            </small>
          </div>
          <ol>
            {table.map((id, j) => {
              const p = id && players.get(id);
              if (!p) return null;
              return (
                <li
                  key={p.id}
                  value={j + 1}
                  className={p.id === me ? 'your-seat' : ''}
                  style={{ animationDelay: j * 65 + 'ms' }}
                >
                  <span className="seat-number" aria-label={'Lugar ' + (j + 1)}>
                    {j + 1}
                  </span>
                  <Avatar {...p} />
                  <b title={p.name}>{p.name}</b>
                  {me === p.id && <small>Você</small>}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Moves({ s }: { s: TournamentState }) {
  const { update } = s.seating!;
  return (
    <div className="seat-moves">
      {update.moves.map(({ id, from }) => {
        const p = s.players.find((o) => o.id === id && o.active);
        return (
          p && (
            <div key={id}>
              <Avatar {...p} />
              <div>
                <strong>{p.name}</strong>
                <p>
                  Mesa {from} <ArrowRight /> <b>{seatLabel(s, id)}</b>
                </p>
              </div>
            </div>
          )
        );
      })}
    </div>
  );
}

export function SeatBar({ s, view, send, tv = false }: Props & { tv?: boolean }) {
  const [open, setOpen] = useState(false);
  const { seating } = s;
  const active = s.players.filter((p) => p.active).length;
  const host = view.role === 'host';
  const label = view.me && seatLabel(s, view.me);
  const place = view.me ? seatOf(s, view.me) : undefined;
  const location = place && place.table + '-' + place.seat;
  const previous = useRef(location);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    const moved = !!previous.current && !!location && previous.current !== location;
    previous.current = location;
    setChanged(moved);
    if (!moved) return;
    const id = window.setTimeout(() => setChanged(false), 15000);
    return () => clearTimeout(id);
  }, [location]);
  if (s.finished || !active || (!seating && (!host || active <= capacity))) return null;
  const draw = () => send({ type: 'drawTables' });
  if (!seating) {
    return (
      <div className="seat-bar waiting">
        <div>
          <strong>
            {active} jogadores · {tableSizes(active).length} mesas
          </strong>
          <small>
            {tableSizes(active).join(' + ')} · Mesa final com {capacity}
          </small>
        </div>
        <button
          className="primary"
          onClick={async () => {
            if ((await draw()) && !tv) setOpen(true);
          }}
        >
          <Shuffle /> Sortear mesas
        </button>
      </div>
    );
  }
  const { tables, update } = seating;
  const final = tables.length === 1;
  const sizes = tables.map((t) => occupied(t).length);
  const move = update.kind === 'move' && update.moves.length === 1 && update.moves[0];
  const moved = move && s.players.find((p) => p.active && p.id === move.id);
  const title = final ? 'Mesa final' : tables.length + ' mesas';
  const detail = final ? 'Todos na Mesa 1' : sizes.join(' + ') + ' em jogo';
  return (
    <>
      {tv ? (
        <button onClick={() => setOpen(true)} className="tv-seat-map">
          <Armchair /> Lugares
        </button>
      ) : (
        <div className={'seat-bar' + (changed ? ' changed' : '')} role="status">
          {final ? <Crown /> : <Armchair />}
          <div>
            <strong>{label || title + ' · ' + active + ' em jogo'}</strong>
            <small>
              {changed && label
                ? 'Novo lugar · Mude ao terminar a mão'
                : moved && host
                  ? 'Última troca · ' + moved.name + ' → ' + seatLabel(s, moved.id)
                  : final && label
                    ? 'Mesa 1 · ' + active + ' em jogo'
                    : detail}
            </small>
          </div>
          <button onClick={() => setOpen(true)}>
            Ver mesas <ChevronRight />
          </button>
        </div>
      )}
      {open && (
        <Modal wide title={final ? 'Mesa final' : 'Mesas e lugares'} close={() => setOpen(false)}>
          {label && <strong className="gold">Seu lugar · {label}</strong>}
          {update.kind === 'move' && update.moves.some((m) => seatOf(s, m.id)) && <Moves s={s} />}
          <TableMap s={s} me={view.me} />
          <p>
            {final
              ? 'Todos na Mesa 1.'
              : 'Troque de mesa ao terminar a mão. Com 9 jogadores, todos se reúnem na Mesa 1.'}{' '}
            Os lugares seguem o sentido horário.
          </p>
          {host && s.startedAt === undefined && active > capacity && (
            <ConfirmButton
              message="Trocar todos os lugares? O novo sorteio vai aparecer nos celulares e nas TVs."
              onConfirm={draw}
            >
              <Shuffle /> Sortear de novo
            </ConfirmButton>
          )}
        </Modal>
      )}
    </>
  );
}

export function SeatAnnouncement({
  s,
  skip,
  demo,
  celebrate,
  music,
  seconds,
}: {
  s: TournamentState;
  skip: () => void;
  demo?: boolean;
  celebrate: boolean;
  music: boolean;
  seconds: number;
}) {
  const { update, tables } = s.seating!;
  const close = useRef(skip);
  close.current = skip;
  useEffect(() => {
    const timer = window.setTimeout(() => close.current(), 10000);
    return () => clearTimeout(timer);
  }, [update.version]);
  const final = update.kind === 'final';
  const move = update.kind === 'move';
  const party = final && celebrate;
  useEffect(() => {
    if (party && music) return playCue('final', { music: true, voice: false, personal: false });
  }, [party, music]);
  return (
    <section className={'seat-show' + (final ? ' ring' : '') + (party ? ' gala' : '')} role="status">
      {party && (
        <>
          <div className="seat-lights" aria-hidden="true" />
          <StageFX kind="final" />
        </>
      )}
      {final && (
        <div className="show-corner">
          {demo ? 'Prévia' : s.blinds[s.currentLevel].label}
          <b>{mmss(seconds)}</b>
        </div>
      )}
      <div className="seat-show-title">
        <span className="eyebrow">{final ? 'Todos na Mesa 1' : s.name}</span>
        {final && <Crown aria-hidden="true" />}
        <h2>
          {final
            ? 'Mesa final'
            : move
              ? 'Troca de mesa'
              : update.kind === 'undo'
                ? 'Lugares restaurados'
                : 'Mesas sorteadas'}
        </h2>
        {party && (
          <b className="final-count">
            {occupied(tables[0]).length} finalistas · {chips(tableChips(s).totals[0])} fichas
          </b>
        )}
      </div>
      {move ? <Moves s={s} /> : <TableMap s={s} />}
      <div className="seat-show-foot">
        <p>
          {move || final
            ? 'Troquem de lugar ao terminar a mão.'
            : tables.length + ' mesas · Lugares em sentido horário'}
        </p>
        <button onClick={skip}>
          Voltar ao relógio <ChevronRight />
        </button>
      </div>
    </section>
  );
}
