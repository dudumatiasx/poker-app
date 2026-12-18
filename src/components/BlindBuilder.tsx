import { useState } from 'react';
import { Coffee, Timer, Zap, Spade } from 'lucide-react';
import {
  schedule,
  scheduleTime,
  recommended,
  recommendedLevels,
  templates,
  type Plan,
} from '../utils/blinds';
import { blinds } from '../utils/game';
import {
  autoSetup,
  kitFor,
  blindError,
  describePack,
  bb,
  forecastFor,
  packNames,
} from '../utils/chipKit';
import { chips } from '../utils/format';
import type { BlindLevel, TournamentState } from '../types';
import type { Send } from '../hooks/useTournament';
import { Modal } from './Common';

export function BlindBuilder({
  send,
  s,
  close,
  customize,
}: {
  send: Send;
  s: TournamentState;
  close: () => void;
  customize?: (levels: BlindLevel[], orders?: number[]) => void;
}) {
  const [automatic, setAutomatic] = useState(!s.startedAt);
  const [orders, setOrders] = useState(() =>
    s.kit && s.kit.orders[0] >= s.players.length
      ? s.kit.orders
      : forecastFor(Math.max(12, s.players.length)),
  );
  const [plan, setPlan] = useState<Plan>({
    ...recommended,
    count: recommendedLevels(orders),
    small: 25,
  });
  const levels = schedule(plan);
  const presetCount = (t: typeof recommended) =>
    t === recommended && automatic ? recommendedLevels(orders) : t.count;
  function changeForecast(i: number, n: number) {
    const next = i === 0 ? forecastFor(n) : orders.map((qty, k) => (k === i ? n : qty));
    setOrders(next);
    if (plan.name === recommended.name && plan.count === recommendedLevels(orders))
      setPlan({ ...plan, count: recommendedLevels(next) });
  }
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
  const setup = valid && automatic ? autoSetup(s, levels, orders) : undefined;
  const issue = setup ? setup.error : blindError(levels, kitFor(s));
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
            !issue &&
            confirm(
              automatic
                ? 'Aplicar blinds, valores das cores e stacks a todos os inscritos? Os preços em reais não mudam.'
                : 'Substituir a estrutura atual e voltar ao nível 1 com o relógio pausado?',
            ) &&
            (await send({
              type: 'structure',
              levels,
              restart: true,
              autoOrders: automatic ? orders : undefined,
            }))
          )
            close();
        }}
      >
        <div className="presets">
          {templates.map((t, i) => {
            const Icon = [Zap, Timer, Coffee, Spade][i];
            return (
              <button
                key={t.name}
                type="button"
                aria-pressed={
                  t.name === plan.name &&
                  presetCount(t) === plan.count &&
                  t.minutes === plan.minutes &&
                  t.every === plan.every &&
                  t.pause === plan.pause
                }
                onClick={() => setPlan({ ...t, count: presetCount(t), small: plan.small || 25 })}
              >
                <Icon />
                {t.name}
                <small>
                  {presetCount(t)} × {t.minutes} min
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
        {!s.startedAt && (
          <div className="auto-kit">
            <label className="cluster">
              <input
                type="checkbox"
                checked={automatic}
                onChange={(e) => setAutomatic(e.target.checked)}
              />
              Montar fichas junto · 100 BB
            </label>
            {automatic && (
              <>
                <div className="kit-forecast">
                  {orders.map((qty, i) => (
                    <label key={i}>
                      {i ? packNames[i] : 'Jogadores'}
                      <input
                        type="number"
                        inputMode="numeric"
                        min={i ? 0 : Math.max(1, s.players.length)}
                        max={i ? 10000 : 100}
                        value={qty || ''}
                        placeholder="0"
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => changeForecast(i, +e.target.value)}
                      />
                    </label>
                  ))}
                </div>
                <small>
                  Ao mudar o número de jogadores, sugerimos 2 rebuys menores, 3 completos e 1 add-on por
                  pessoa. Ajuste os totais acima. O modelo Resenha adapta os níveis à previsão.
                </small>
              </>
            )}
            {setup?.planned.packs && (
              <>
                <b>
                  {chips(setup.stacks.startingStack)} por jogador ·{' '}
                  {describePack(setup.planned.packs[0], setup.kit)}
                </b>
                <small>
                  Rebuys de {chips(setup.stacks.chipRebuy25)} e {chips(setup.stacks.chipRebuy50)} ·
                  Add-on de {chips(setup.stacks.chipAddon)}. Reserva para {orders[1] + orders[2]} rebuys
                  e {orders[3]} add-ons. Confira as cores em Fichas.
                </small>
                <small>
                  Com todas as compras previstas e dois finalistas, o último nível teria{' '}
                  {bb(setup.planned.required / 2, levels[levels.length - 1].bigBlind!)} por pessoa, em
                  média. A duração real depende do jogo.
                </small>
              </>
            )}
          </div>
        )}
        {valid && issue && (
          <p role="alert" className="red">
            {issue}
          </p>
        )}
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
          {customize && (
            <button
              type="button"
              disabled={!valid}
              onClick={() => customize(levels, automatic ? orders : undefined)}
            >
              Ajustar níveis
            </button>
          )}
          <button className="primary" disabled={!valid || !!issue}>
            Aplicar estrutura
          </button>
        </div>
      </form>
    </Modal>
  );
}
