import { useState } from 'react';
import { Coffee, Timer, Zap } from 'lucide-react';
import { schedule, scheduleTime, templates, type Plan } from '../utils/blinds';
import { blinds } from '../utils/game';
import type { BlindLevel } from '../types';
import type { Send } from '../hooks/useTournament';
import { Modal } from './Common';

export function BlindBuilder({
  send,
  close,
  customize,
}: {
  send: Send;
  close: () => void;
  customize: (levels: BlindLevel[]) => void;
}) {
  const [plan, setPlan] = useState<Plan>({ ...templates[1], small: 25 });
  const levels = schedule(plan);
  const breaks = levels.length - plan.count;
  const valid =
    plan.count >= 1 &&
    plan.count <= 24 &&
    plan.minutes >= 1 &&
    plan.minutes <= 180 &&
    plan.small >= 1 &&
    plan.small <= 500 &&
    plan.every >= 0 &&
    plan.every <= plan.count &&
    (plan.every === 0 || (plan.pause >= 1 && plan.pause <= 180)) &&
    [plan.count, plan.minutes, plan.every, plan.pause, plan.small].every(Number.isInteger);
  const field = (key: Exclude<keyof Plan, 'name'>, label: string, max: number) => (
    <label>
      {label}
      <input
        type="number"
        required
        min={key === 'every' ? 0 : 1}
        max={max}
        inputMode="numeric"
        value={plan[key] || (key === 'every' ? 0 : '')}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setPlan({ ...plan, [key]: +e.target.value })}
      />
    </label>
  );
  return (
    <Modal title="Montar blinds" wide close={close}>
      <form
        className="flow"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            valid &&
            confirm('Substituir a estrutura atual e voltar ao nível 1 com o relógio pausado?') &&
            (await send({ type: 'structure', levels, restart: true }))
          )
            close();
        }}
      >
        <div className="presets">
          {templates.map((t, i) => {
            const Icon = [Zap, Timer, Coffee][i];
            return (
              <button
                key={t.name}
                type="button"
                aria-pressed={
                  t.count === plan.count &&
                  t.minutes === plan.minutes &&
                  t.every === plan.every &&
                  t.pause === plan.pause
                }
                onClick={() => setPlan({ ...t, small: plan.small || 25 })}
              >
                <Icon />
                {t.name}
                <small>
                  {t.count} × {t.minutes} min
                </small>
              </button>
            );
          })}
        </div>
        <div className="plan-fields">
          {field('small', 'Small blind inicial', 500)}
          {field('count', 'Níveis', 24)}
          {field('minutes', 'Min por nível', 180)}
          {field('every', 'Pausa a cada (níveis)', plan.count)}
          {plan.every > 0 && field('pause', 'Min por pausa', 180)}
        </div>
        <small>O big blind é o dobro do small. Para jogar sem pausas, use 0 em “Pausa a cada”.</small>
        {valid ? (
          <>
            <div className="row">
              <h3>
                Prévia · {breaks} {breaks === 1 ? 'pausa' : 'pausas'}
              </h3>
              <strong className="gold">{scheduleTime(levels)} no total</strong>
            </div>
            <div className="plan-preview">
              {levels.map((l) => (
                <div key={l.id} className={l.kind === 'break' ? 'gold' : ''}>
                  <small>{l.label}</small>
                  {l.kind === 'break' ? l.durationMinutes + ' min' : blinds(l)}
                </div>
              ))}
            </div>
          </>
        ) : (
          <p role="alert" className="red">
            Use 1 a 24 níveis, small de 1 a 500 e tempos de 1 a 180 minutos. A frequência da pausa não
            pode ultrapassar a quantidade de níveis.
          </p>
        )}
        <div className="builder-actions">
          <button type="button" disabled={!valid} onClick={() => customize(levels)}>
            Ajustar níveis
          </button>
          <button className="primary" disabled={!valid}>
            Aplicar estrutura
          </button>
        </div>
      </form>
    </Modal>
  );
}
