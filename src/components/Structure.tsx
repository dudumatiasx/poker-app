import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { BlindLevel } from '../types';
import { blinds } from '../utils/game';
import { chips } from '../utils/format';
import type { GameProps } from './Common';

export function Structure({ s, view, send }: GameProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(s.blinds);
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
      <section className="panel row legend">
        <h2>Fichas</h2>
        <div className="cluster">
          {[25, 100, 500, 1000].map((v) => (
            <span key={v}>{chips(v)}</span>
          ))}
        </div>
      </section>
      <section className="panel flow">
        <div className="row">
          <h2>Estrutura de blinds</h2>
          {!editing && edit && (
            <button
              onClick={() => {
                setDraft(s.blinds);
                setEditing(true);
              }}
            >
              <Pencil /> Editar
            </button>
          )}
        </div>
        {editing ? (
          <form
            className="flow"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                confirm('Salvar a estrutura e reiniciar o nível atual em pausa?') &&
                (await send({ type: 'structure', levels: draft }))
              )
                setEditing(false);
            }}
          >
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
              <button type="button" onClick={() => add('level')}>
                <Plus /> Nível
              </button>
              <button type="button" onClick={() => add('break')}>
                <Plus /> Intervalo
              </button>
            </div>
            <div className="cluster">
              <button type="button" onClick={() => setEditing(false)}>
                Cancelar
              </button>
              <button className="primary" disabled={!draft.some((l) => l.kind === 'level')}>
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
    </div>
  );
}
