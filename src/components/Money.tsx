import { useState } from 'react';
import { Award, ChevronRight, Coins, Layers3, RefreshCw, Trophy, Users } from 'lucide-react';
import { brl, chips } from '../utils/format';
import { summary, total, prizeSplit, prizes, balance } from '../utils/game';
import type { TournamentState } from '../types';
import { Modal, type GameProps } from './Common';

export function Pool(props: GameProps) {
  const { s, view } = props;
  const [open, setOpen] = useState(false);
  const { pool, active, average, small, big, addons, paid, ranking } = summary(s);
  return (
    <section className="panel pool">
      <div className="pool-top">
        <div className="cluster">
          <Trophy /> Premiação total
        </div>
        <h2>{brl(pool)}</h2>
      </div>
      <div className="stats">
        <div>
          <small>
            <Users /> Em jogo
          </small>
          <strong>
            {active} <span>/ {s.players.length}</span>
          </strong>
        </div>
        <div>
          <small>
            <Layers3 /> Stack médio
          </small>
          <strong>{chips(average)}</strong>
        </div>
        <div>
          <small>
            <RefreshCw /> Rebuys
          </small>
          <strong>{small + big}</strong>
        </div>
        <div>
          <small>
            <Coins /> Add-ons
          </small>
          <strong>{addons}</strong>
        </div>
      </div>
      {s.finished && active === 1 && (
        <strong className="gold">
          <Award /> Campeão · {ranking[0].name}
        </strong>
      )}
      {view.role === 'host' && (
        <div className="row balance">
          <span>Recebido</span>
          <b>{brl(paid)}</b>
        </div>
      )}
      <button className="row" onClick={() => setOpen(true)}>
        Ver premiação <ChevronRight />
      </button>
      {open && <PrizeModal {...props} close={() => setOpen(false)} />}
    </section>
  );
}

function PrizeModal({ s, view, send, close }: GameProps & { close: () => void }) {
  const host = view.role === 'host';
  const edit = host && !s.finished;
  const [split, setSplit] = useState(prizeSplit(s));
  const { pool, entries, small, big, addons, paid, issued, active, ranking } = summary(s);
  const payouts = prizes(pool, split);
  const sum = split.reduce((a, v) => a + v, 0);
  return (
    <Modal title="Premiação" close={close}>
      <div className="lines">
        <div>
          Buy-ins × {entries}
          <b>{brl(entries * s.buyIn)}</b>
        </div>
        <div>
          Rebuys de {chips(s.chipRebuy25)} × {small}
          <b>{brl(small * s.rebuy25)}</b>
        </div>
        <div>
          Rebuys de {chips(s.chipRebuy50)} × {big}
          <b>{brl(big * s.rebuy50)}</b>
        </div>
        <div>
          Add-ons × {addons}
          <b>{brl(addons * s.addonPrice)}</b>
        </div>
        <div className="gold">
          Total · {chips(issued)} fichas <b>{brl(pool)}</b>
        </div>
        {host && (
          <div>
            {paid > pool ? 'A devolver' : 'A receber'}
            <b>{brl(Math.abs(pool - paid))}</b>
          </div>
        )}
      </div>
      <div className="row">
        <h3>Divisão dos prêmios</h3>
        {edit && (
          <select
            aria-label="Lugares premiados"
            value={split.length}
            onChange={(e) => {
              const count = Number(e.target.value);
              const base = Math.floor(100 / count);
              setSplit([100 - (count - 1) * base, ...Array(count - 1).fill(base)]);
            }}
          >
            {Array.from({ length: 10 }, (_, i) => (
              <option value={i + 1} key={i}>
                Top {i + 1}
              </option>
            ))}
          </select>
        )}
      </div>
      {split.map((v, i) => (
        <div className="row" key={i}>
          <strong>
            {i + 1}º {i >= active || active === 1 ? ranking[i]?.name : ''}
          </strong>
          <div className="cluster">
            {edit ? (
              <input
                aria-label={'Percentual ' + (i + 1)}
                type="number"
                min="1"
                max="100"
                value={v || ''}
                onChange={(e) => setSplit(split.map((p, j) => (j === i ? +e.target.value : p)))}
              />
            ) : (
              v
            )}
            %
          </div>
          <b>{brl(payouts[i])}</b>
        </div>
      ))}
      {s.finished && split.length < s.percentages.length && (
        <p>O primeiro lugar recebeu a parcela dos lugares vazios.</p>
      )}
      {edit && (
        <>
          {sum !== 100 && <p className="red">A soma precisa ser 100%. Agora está em {sum}%.</p>}
          <button
            className="primary"
            disabled={sum !== 100 || split.some((v) => v < 1 || !Number.isInteger(v))}
            onClick={async () => {
              if (await send({ type: 'split', percentages: split })) close();
            }}
          >
            Salvar divisão
          </button>
        </>
      )}
    </Modal>
  );
}

export function exportCsv(s: TournamentState) {
  const { ranking, active, pool } = summary(s);
  const payouts = prizes(pool, prizeSplit(s));
  const rows = [
    [
      'Jogador',
      'Posição',
      'Buy-in',
      'Rebuys ' + s.rebuy25,
      'Rebuys ' + s.rebuy50,
      'Add-on',
      'Total',
      'Recebido',
      'Saldo a receber',
      'Prêmio',
    ],
    ...ranking.map((p, i) => {
      const ranked = i >= active || active === 1;
      return [
        p.name,
        ranked ? i + 1 : '',
        p.boughtIn ? s.buyIn : 0,
        p.rebuys25,
        p.rebuys50,
        p.addon ? s.addonPrice : 0,
        total(s, p),
        p.paid || 0,
        balance(s, p),
        ranked ? payouts[i] || 0 : '',
      ];
    }),
  ];
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const str = String(value);
          if (typeof value === 'number') return str.replace('.', ',');
          return (
            '"' +
            (typeof value === 'string' && /^[=+@-]/.test(str) ? "'" : '') +
            str.replaceAll('"', '""') +
            '"'
          );
        })
        .join(';'),
    )
    .join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
  link.download = s.name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
