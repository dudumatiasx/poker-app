import { BlindBuilder } from './BlindBuilder';
import { scheduleTime } from '../utils/blinds';
import { useState } from 'react';
import { Pencil, Plus, Trash2, WandSparkles, ArrowUp, ArrowDown } from 'lucide-react';
import type { BlindLevel } from '../types';
import { blinds } from '../utils/game';
import { ChipLegend } from './ChipPlanner';
import { autoSetup, kitFor, blindError } from '../utils/chipKit';
import type { GameProps } from './Common';

export function Structure({ s, view, send }: GameProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(s.blinds);
  const [autoOrders, setAutoOrders] = useState<number[]>();
  const [builder, setBuilder] = useState(false);
  const [restart, setRestart] = useState(false);
  const [minutes, setMinutes] = useState(20);
  const current = s.blinds[s.currentLevel];
  const issue =
    editing && draft.some((l) => l.kind === 'level')
      ? autoOrders
        ? autoSetup(s, draft, autoOrders).error
        : blindError(draft, kitFor(s))
      : undefined;
  const match = draft.find((l) => l.id === current.id);
  const reset = restart || !match || current.durationMinutes !== match.durationMinutes;
  function move(i: number, delta: number) {
    const next = [...draft];
    next.splice(i + delta, 0, ...next.splice(i, 1));
    setDraft(next);
  }
  const edit = view.role === 'host' && !s.finished;
  const update = (i: number, patch: Partial<BlindLevel>) =>
    setDraft(draft.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const add = (kind: 'level' | 'break') => {
    const last = [...draft].reverse().find((l) => l.kind === 'level');
    setDraft([
      ...draft,
      {
        kind,
        id: 'l' + Date.now(),
        label:
          kind === 'break'
            ? 'Intervalo'
            : 'Nível ' + (draft.filter((l) => l.kind === 'level').length + 1),
        durationMinutes: kind === 'break' ? 10 : last?.durationMinutes || 20,
        ...(kind === 'level'
          ? { smallBlind: last?.bigBlind || 25, bigBlind: (last?.bigBlind || 25) * 2 }
          : {}),
      },
    ]);
  };
  return (
    <div className="flow">
      <section className="panel flow">
        <div className="row structure-head">
          <div>
            <h2>Estrutura de blinds</h2>
            <small>
              {(editing ? draft : s.blinds).filter((l) => l.kind === 'level').length} níveis ·{' '}
              {scheduleTime(editing ? draft : s.blinds)} no total
            </small>
          </div>
          {!editing && edit && (
            <div className="cluster">
              <button
                onClick={() => {
                  setAutoOrders(undefined);
                  setDraft(s.blinds);
                  setRestart(false);
                  setEditing(true);
                  setMinutes(s.blinds.find((l) => l.kind === 'level')!.durationMinutes);
                }}
              >
                <Pencil /> Editar níveis
              </button>
              <button className="primary" onClick={() => setBuilder(true)}>
                <WandSparkles /> Montar blinds
              </button>
            </div>
          )}
        </div>
        {builder && (
          <BlindBuilder
            s={s}
            send={send}
            close={() => setBuilder(false)}
            customize={(levels, orders) => {
              setAutoOrders(orders);
              setDraft(levels);
              setMinutes(levels[0].durationMinutes);
              setRestart(true);
              setEditing(true);
              setBuilder(false);
            }}
          />
        )}
        {editing ? (
          <form
            className="flow"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                (!reset ||
                  confirm(
                    restart || !match
                      ? 'Voltar ao nível 1 com o relógio pausado?'
                      : 'Reiniciar o nível atual com o relógio pausado?',
                  )) &&
                (await send({ type: 'structure', levels: draft, restart, autoOrders }))
              )
                setEditing(false);
            }}
          >
            <div className="batch-time">
              <label>
                Minutos por nível
                <input
                  type="number"
                  min="1"
                  max="180"
                  value={minutes || ''}
                  inputMode="numeric"
                  onChange={(e) => setMinutes(+e.target.value)}
                />
              </label>
              <button
                type="button"
                disabled={!Number.isInteger(minutes) || minutes < 1 || minutes > 180}
                onClick={() =>
                  setDraft(
                    draft.map((l) => (l.kind === 'break' ? l : { ...l, durationMinutes: minutes })),
                  )
                }
              >
                Aplicar a todos
              </button>
              <small>Os intervalos mantêm a duração original.</small>
            </div>
            {draft.map((l, i) => (
              <div className="level-edit" key={l.id}>
                <label>
                  {l.kind === 'level' ? 'Nível' : 'Intervalo'}
                  <input
                    required
                    maxLength={32}
                    value={l.label}
                    onChange={(e) => update(i, { label: e.target.value })}
                  />
                </label>
                {l.kind === 'level' && (
                  <>
                    <label>
                      Small blind
                      <input
                        type="number"
                        min="1"
                        required
                        value={l.smallBlind || ''}
                        onChange={(e) => update(i, { smallBlind: +e.target.value })}
                      />
                    </label>
                    <label>
                      Big blind
                      <input
                        type="number"
                        min={l.smallBlind}
                        required
                        value={l.bigBlind || ''}
                        onChange={(e) => update(i, { bigBlind: +e.target.value })}
                      />
                    </label>
                  </>
                )}
                <label>
                  Minutos
                  <input
                    type="number"
                    min="1"
                    max="180"
                    required
                    value={l.durationMinutes || ''}
                    onChange={(e) => update(i, { durationMinutes: +e.target.value })}
                  />
                </label>
                <div className="move-level">
                  <button
                    type="button"
                    className="icon"
                    aria-label={'Subir ' + l.label}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    type="button"
                    className="icon"
                    aria-label={'Descer ' + l.label}
                    disabled={i === draft.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </button>
                </div>
                <button
                  type="button"
                  aria-label={'Excluir ' + l.label}
                  className="icon red"
                  onClick={() => setDraft(draft.filter((_, j) => i !== j))}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <div className="cluster">
              <button type="button" disabled={draft.length >= 100} onClick={() => add('level')}>
                <Plus /> Nível
              </button>
              <button type="button" disabled={draft.length >= 100} onClick={() => add('break')}>
                <Plus /> Intervalo
              </button>
            </div>
            {issue && (
              <p className="red" role="alert">
                {issue}
              </p>
            )}
            {autoOrders && (
              <p>
                Ao salvar, as fichas serão recalculadas para {autoOrders[0]} jogadores, com 100 BB por
                entrada.
              </p>
            )}
            <div className="cluster save-structure">
              <button type="button" onClick={() => setEditing(false)}>
                Cancelar
              </button>
              <button className="primary" disabled={!!issue || !draft.some((l) => l.kind === 'level')}>
                Salvar estrutura
              </button>
            </div>
          </form>
        ) : (
          <div className="levels">
            {s.blinds.map((l, i) => (
              <div key={l.id} className={'row' + (i === s.currentLevel ? ' current' : '')}>
                <strong>{l.label}</strong>
                <span>{blinds(l)}</span>
                <small>{l.durationMinutes} min</small>
                {edit && (
                  <button
                    disabled={i === s.currentLevel}
                    onClick={() =>
                      confirm('Mudar para ' + l.label + '?') && send({ type: 'goto', index: i })
                    }
                  >
                    {i === s.currentLevel ? 'Atual' : 'Ir'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <ChipLegend kit={kitFor(s)} />
    </div>
  );
}
