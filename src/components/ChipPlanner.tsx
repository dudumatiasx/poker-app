import { useState } from 'react';
import { ArrowRightLeft, SlidersHorizontal, WandSparkles } from 'lucide-react';
import { Modal, type GameProps } from './Common';
import { BlindBuilder } from './BlindBuilder';
import { chips } from '../utils/format';
import { blinds, summary } from '../utils/game';
import { tableChips, tableSizes } from '../utils/tables';
import {
  afterSwaps,
  remainingReserve,
  retirement,
  describeSwap,
  amounts,
  bb,
  blindError,
  blindPair,
  colors,
  colorUps,
  kitFor,
  describePack,
  issuedPacks,
  issuedPieces,
  packNames,
  planKit,
  sum,
  validatePieces,
  type ChipKit,
} from '../utils/chipKit';
import './chips.css';

function Chip({ i, kit }: { i: number; kit: ChipKit }) {
  return (
    <span className="kit-chip" data-color={i} title={colors[i]}>
      {chips(kit.values[i])}
    </span>
  );
}

export function ChipLegend({ kit }: { kit: ChipKit }) {
  return (
    <section className="panel kit-legend">
      {colors.map((c, i) => (
        <div key={c}>
          <Chip i={i} kit={kit} />
          <small>{c}</small>
        </div>
      ))}
    </section>
  );
}

function NumberBox({
  value,
  label,
  change,
}: {
  value: number;
  label: string;
  change: (v: number) => void;
}) {
  return (
    <input
      type="number"
      min={0}
      step={1}
      aria-label={label}
      value={value || ''}
      placeholder="0"
      inputMode="numeric"
      onFocus={(e) => e.target.select()}
      onChange={(e) => change(+e.target.value)}
    />
  );
}
const patch = (values: number[], i: number, v: number) => values.map((n, j) => (i === j ? v : n));

type Props = Pick<GameProps, 's' | 'send' | 'view'>;
type Dialog = Props & { close: () => void };

function EditKit({ s, send, close }: Dialog) {
  const [kit, setKit] = useState(kitFor(s));
  const plan = planKit(s, kit);
  const issue =
    plan.error ||
    (issuedPacks(s).some((n, i) => n > kit.orders[i])
      ? 'Inclua todos os pacotes já entregues na previsão.'
      : blindError(s.blinds, kit));
  const update = (key: keyof ChipKit, i: number, v: number) =>
    setKit({ ...kit, [key]: patch(kit[key], i, v) });
  return (
    <Modal title="Ajustar kit e reserva" close={close}>
      <div className="kit-inputs">
        <small>Cor</small>
        <small>Valor</small>
        <small>Peças</small>
        {colors.map((color, i) => (
          <div key={color}>
            <b>{color}</b>
            <NumberBox
              value={kit.values[i]}
              label={'Valor · ' + color}
              change={(n) => update('values', i, n)}
            />
            <NumberBox
              value={kit.stock[i]}
              label={'Peças · ' + color}
              change={(n) => update('stock', i, n)}
            />
          </div>
        ))}
      </div>
      <div>
        <h3>Previsão da noite</h3>
        <small>
          Quantidade total de pacotes, incluindo os já entregues. A previsão não limita compras.
        </small>
      </div>
      <div className="kit-forecast">
        {packNames.map((name, i) => (
          <label key={name}>
            {name}
            <NumberBox
              label={'Previsão · ' + name}
              value={kit.orders[i]}
              change={(n) => update('orders', i, n)}
            />
          </label>
        ))}
      </div>
      <strong>
        {chips(sum(kit.stock))} peças · {chips(plan.required)} de {chips(plan.total)} pontos
      </strong>
      {issue ? (
        <p className="red" role="alert">
          {issue}
        </p>
      ) : (
        plan.packs && <p className="live">Entrada · {describePack(plan.packs[0], kit)}</p>
      )}
      {s.players.length > 0 && (
        <small>
          Mudar cores ou pacotes recalcula o estoque. Confira as peças em jogo depois de salvar.
        </small>
      )}
      <button
        className="primary"
        disabled={!!issue}
        onClick={async () => {
          if (await send({ type: 'kit', kit })) close();
        }}
      >
        Salvar plano
      </button>
    </Modal>
  );
}

function CountTables({ s, send, close }: Dialog) {
  const [totals, setTotals] = useState(() => tableChips(s).totals);
  const diff = summary(s).issued - sum(totals);
  return (
    <Modal title="Conferir mesas" close={close}>
      <p>Informe o valor das pilhas em cada mesa. A soma precisa bater com as fichas emitidas.</p>
      {totals.map((total, i) => (
        <label key={i}>
          Mesa {i + 1}
          <NumberBox
            value={total}
            label={'Valor da Mesa ' + (i + 1)}
            change={(n) => setTotals(patch(totals, i, n))}
          />
        </label>
      ))}
      <b className={diff ? 'red' : 'live'}>
        {diff === 0 ? 'Total conferido' : (diff > 0 ? 'Faltam ' : 'Excesso de ') + chips(Math.abs(diff))}
      </b>
      <button
        className="primary"
        disabled={!!diff || totals.some((n) => n < 0 || !Number.isInteger(n))}
        onClick={async () => {
          if (await send({ type: 'countTables', totals })) close();
        }}
      >
        Salvar contagem
      </button>
    </Modal>
  );
}

function Exchange({ s, send, close, initial }: Dialog & { initial: number[] }) {
  const kit = kitFor(s);
  const [used, setUsed] = useState(initial);
  const [from, setFrom] = useState(0);
  const [groups, setGroups] = useState(1);
  const ratio = kit.values[from + 1] / kit.values[from];
  const max = Math.min(Math.floor(used[from] / ratio), kit.stock[from + 1] - used[from + 1]);
  const issue = validatePieces(s, used);
  const target = colorUps(s, kit).find((stage) => stage.due && used[stage.from] >= stage.ratio);
  const swaps = target ? retirement(kit, used, target.from) : [];
  const current = sum(used.map((n, i) => n * kit.values[i]));
  return (
    <Modal title="Trocar e conferir" close={close}>
      <p>Simule as trocas entre mãos. Salve só depois de conferir as cores nas mesas.</p>
      {swaps.length > 0 && (
        <div className="kit-callout">
          <strong>Troca sugerida para este nível</strong>
          {swaps.map((swap) => (
            <span key={swap.from}>{describeSwap(kit, swap)}</span>
          ))}
          <button onClick={() => setUsed(afterSwaps(kit, used, swaps))}>Simular troca sugerida</button>
        </div>
      )}
      <select
        aria-label="Troca de fichas"
        value={from}
        onChange={(e) => {
          setFrom(+e.target.value);
          setGroups(1);
        }}
      >
        {kit.values.slice(0, -1).map((v, i) => (
          <option key={i} value={i}>
            {kit.values[i + 1] / v} × {chips(v)} → 1 × {chips(kit.values[i + 1])}
          </option>
        ))}
      </select>
      <div className="row kit-swap">
        <NumberBox label="Grupos a trocar" value={groups} change={setGroups} />
        <button
          disabled={groups < 1 || groups > max || !Number.isInteger(groups)}
          onClick={() => setUsed(afterSwaps(kit, used, [{ from, groups }]))}
        >
          Simular {groups * ratio} → {groups}
        </button>
      </div>
      <small>
        Até {Math.max(0, max)} grupos com o estoque atual. Se faltar troco, troque uma cor maior
        primeiro.
      </small>
      <div className="kit-inputs">
        <small>Cor</small>
        <small>Em jogo</small>
        <small>No banco</small>
        {colors.map((name, i) => (
          <div key={i}>
            <b>{name}</b>
            <NumberBox
              label={'Em jogo · ' + name}
              value={used[i]}
              change={(n) => setUsed(patch(used, i, n))}
            />
            <b>{kit.stock[i] - used[i]}</b>
          </div>
        ))}
      </div>
      <b>
        {chips(current)} / {chips(summary(s).issued)} pontos
      </b>
      {issue && (
        <p className="red" role="alert">
          {issue}
        </p>
      )}
      <button
        className="primary"
        disabled={!!issue}
        onClick={async () => {
          if (await send({ type: 'countPieces', used })) close();
        }}
      >
        Salvar peças em jogo
      </button>
    </Modal>
  );
}

export function ChipPlanner(props: Props) {
  const { s, view } = props;
  const host = view.role === 'host' && !s.finished;
  const [dialog, open] = useState<'auto' | 'kit' | 'tables' | 'exchange'>();
  const close = () => open(undefined);
  const kit = kitFor(s);
  const plan = planKit(s, kit);
  const { totals, estimated } = tableChips(s);
  const { issued, active, average } = summary(s);
  const sold = issuedPacks(s);
  const sizes = tableSizes(kit.orders[0]);
  const values = amounts(s);
  const used = plan.packs && issuedPieces(s, plan.packs);
  const warnings = blindError(s.blinds, kit);
  const over = sold.some((n, i) => n > kit.orders[i]);
  const reserve = plan.packs && remainingReserve(s, plan.packs);
  let projected = used;
  const stages = colorUps(s, kit).map((stage) => {
    const swaps = projected && stage.index >= 0 ? retirement(kit, projected, stage.from) : [];
    if (projected) projected = afterSwaps(kit, projected, swaps);
    return { ...stage, swaps };
  });
  const levels = s.blinds.slice(s.currentLevel).filter((l) => l.kind === 'level');
  const big = levels[0]?.bigBlind;
  const base = active ? average : s.startingStack;
  return (
    <div className="flow kit-page">
      <div className="row kit-actions">
        <div>
          <h2>Fichas e trocas</h2>
          <small>
            {sum(kit.stock)} peças físicas · {chips(plan.total)} pontos no kit
          </small>
        </div>
        {host && (
          <div className="cluster">
            <button onClick={() => open('kit')}>
              <SlidersHorizontal /> Ajustar kit
            </button>
            {!s.startedAt && (
              <button className="primary" onClick={() => open('auto')}>
                <WandSparkles /> Montar torneio
              </button>
            )}
          </div>
        )}
      </div>
      <section className="panel kit-totals">
        <div>
          <small>Total emitido</small>
          <strong className="gold">{chips(issued)}</strong>
        </div>
        {totals.length > 1 &&
          totals.map((v, i) => (
            <div key={i}>
              <small>Mesa {i + 1}</small>
              <strong>
                {estimated && '≈ '}
                {chips(v)}
              </strong>
            </div>
          ))}
        <div>
          <small>{active ? 'Stack médio' : 'Stack inicial'}</small>
          <strong>
            {chips(base)} {big && <em>{bb(base, big)}</em>}
          </strong>
        </div>
        {host && totals.length > 1 && <button onClick={() => open('tables')}>Conferir mesas</button>}
        {estimated && (
          <small className="kit-note">
            ≈ Estimativa após troca de mesa. Usamos as compras do jogador até você informar o valor das
            pilhas.
          </small>
        )}
      </section>
      <div className="kit-grid">
        <div className="flow">
          <section className="panel flow">
            <div>
              <h2>Quanto entregar</h2>
              <small>Por pessoa ou por compra · quantidades por cor</small>
            </div>
            {plan.packs ? (
              <>
                <table className="kit-table">
                  <thead>
                    <tr>
                      <th>Pacote</th>
                      {colors.map((c, i) => (
                        <th key={c}>
                          <Chip i={i} kit={kit} />
                          <small>{c}</small>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {plan.packs.map((pack, j) => (
                      <tr key={j}>
                        <th>
                          {packNames[j]}
                          <small>
                            {chips(values[j])} · {sum(pack)} pç.
                          </small>
                        </th>
                        {pack.map((n, i) => (
                          <td key={i} className={n ? '' : 'zero'}>
                            {n || '–'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {s.startedAt === undefined && (
                  <div className="kit-callout">
                    <strong>Separar para {kit.orders[0]} entradas</strong>
                    {Array.from(new Set(sizes)).map((size) => {
                      const count = sizes.filter((n) => n === size).length;
                      const entry = plan.packs[0];
                      return (
                        <div key={size}>
                          <b>
                            {count} {count === 1 ? 'mesa' : 'mesas'} de {size} · {sum(entry) * size}{' '}
                            peças por mesa
                          </b>
                          <small>
                            {entry
                              .map((n, i) =>
                                n
                                  ? n * size +
                                    ' ' +
                                    ['brancas', 'verdes', 'vermelhas', 'azuis', 'pretas'][i]
                                  : '',
                              )
                              .filter(Boolean)
                              .join(' · ')}
                          </small>
                        </div>
                      );
                    })}
                  </div>
                )}
                <p>
                  Entregue o rebuy e o add-on em fichas altas. Faça troco com as pilhas maiores entre
                  mãos.
                </p>
              </>
            ) : (
              <p role="alert" className="red">
                {plan.error}
              </p>
            )}
            {warnings && <p className="red">{warnings}</p>}
          </section>
          <section className="panel flow">
            <div>
              <h2>Banco de fichas</h2>
              <small>Projeção pelas compras confirmadas e trocas registradas.</small>
            </div>
            {used && (
              <table className="kit-table inventory">
                <thead>
                  <tr>
                    <th>Cor</th>
                    <th>Kit</th>
                    <th>Em jogo</th>
                    <th>Banco</th>
                    <th>Livre¹</th>
                  </tr>
                </thead>
                <tbody>
                  {colors.map((c, i) => (
                    <tr key={c}>
                      <th>{c}</th>
                      <td>{kit.stock[i]}</td>
                      <td>{used[i]}</td>
                      <td className={kit.stock[i] < used[i] ? 'red' : 'live'}>
                        {kit.stock[i] - used[i]}
                      </td>
                      <td>{reserve ? kit.stock[i] - reserve.used[i] : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {used && used.some((n, i) => n < 0 || n > kit.stock[i]) && (
              <p className="red" role="alert">
                O estoque projetado não fecha. Faça troco com as pilhas e confira as quantidades.
              </p>
            )}
            <small>¹ Sobra após a previsão de compras, contando as trocas já registradas.</small>
            {host && used && issued > 0 && (
              <button onClick={() => open('exchange')}>
                <ArrowRightLeft /> Registrar troca ou conferir peças
              </button>
            )}
          </section>
        </div>
        <div className="flow">
          <section className="panel flow">
            <div>
              <h2>Reserva da noite</h2>
              <small>
                {kit.orders[0]} entradas · {kit.orders[1] + kit.orders[2]} rebuys · {kit.orders[3]}{' '}
                add-ons
              </small>
            </div>
            <div className="lines">
              {packNames.map((name, i) => (
                <div key={name}>
                  {name}
                  <b className={sold[i] > kit.orders[i] ? 'red' : ''}>
                    {sold[i]} / {kit.orders[i]}
                  </b>
                </div>
              ))}
            </div>
            {over && (
              <p className="red">Previsão ultrapassada. Confira o banco antes da próxima compra.</p>
            )}
            {plan.packs && !reserve && (
              <p className="red">
                As trocas e compras já feitas não deixam estoque suficiente para a previsão. Confira o
                kit.
              </p>
            )}
            {reserve && (
              <div className="kit-callout">
                <strong>{sum(kit.stock) - sum(reserve.used)} peças livres no plano</strong>
                <small>
                  {chips(reserve.required)} pontos previstos · {chips(plan.total - reserve.required)} de
                  folga
                </small>
                {reserve.swaps.map(({ from, groups }) => (
                  <small key={from}>
                    Durante o jogo, recupere {(groups * kit.values[from + 1]) / kit.values[from]} de{' '}
                    {chips(kit.values[from])} em troca de {groups} de {chips(kit.values[from + 1])}.
                  </small>
                ))}
              </div>
            )}
          </section>
          <section className="panel flow">
            <div>
              <h2>Ritmo do jogo</h2>
              <small>
                Stack {active ? 'médio atual' : 'inicial'} em big blinds, sem prever eliminações.
              </small>
            </div>
            {levels.slice(0, 2).map((l, i) => {
              const pair = blindPair(l, kit);
              return (
                <div className="kit-level" key={l.id}>
                  <div className="row">
                    <strong>
                      {i === 0 && s.blinds[s.currentLevel] === l ? 'Agora' : l.label} · {blinds(l)}
                    </strong>
                    <b>{bb(base, l.bigBlind!)}</b>
                  </div>
                  {pair && (
                    <>
                      <small>Small · {describePack(pair.small, kit)}</small>
                      <small>Big · {describePack(pair.big, kit)}</small>
                    </>
                  )}
                  {s.rebuys && (
                    <small>
                      Rebuys · {bb(s.chipRebuy25, l.bigBlind!)} e {bb(s.chipRebuy50, l.bigBlind!)}
                    </small>
                  )}
                </div>
              );
            })}
            {levels.length > 0 && reserve && (
              <div className="kit-level">
                <div className="row">
                  <strong>Dois finalistas</strong>
                  <b>{bb(reserve.required / 2, levels[levels.length - 1].bigBlind!)}</b>
                </div>
                <small>
                  Média por pessoa no último nível com os {chips(reserve.required)} pontos previstos. A
                  duração real depende do jogo.
                </small>
              </div>
            )}
            {s.rebuys && big && s.chipRebuy25 < 10 * big && (
              <p className="gold">
                O rebuy menor vale menos de 10 BB. Avalie encerrar as recompras no próximo intervalo.
              </p>
            )}
          </section>
        </div>
      </div>
      <section className="panel flow">
        <div>
          <h2>Quando trocar as cores</h2>
          <small>
            Troque entre mãos ou na pausa antes do nível indicado. Projeção em sequência com as peças em
            jogo, considerando os dois blinds de todos os níveis seguintes.
          </small>
        </div>
        <div className="kit-phases">
          {stages.map(({ from, ratio, index, blocked, due, swaps }) => (
            <div className="kit-level" key={from}>
              <Chip i={from} kit={kit} />
              <strong>
                {ratio} × {chips(kit.values[from])} → {chips(kit.values[from + 1])}
              </strong>
              <small>
                {index < 0
                  ? 'Manter até o fim'
                  : s.blinds[index].label + ' · ' + blinds(s.blinds[index])}
              </small>
              {swaps.map((swap) => (
                <small key={swap.from}>
                  {swap.from > from ? 'Antes · ' : 'Troca · '}
                  {describeSwap(kit, swap)}
                </small>
              ))}
              <small className={due ? 'live' : 'gold'}>
                {used && !used[from] && issued
                  ? 'Fora de circulação'
                  : index < 0
                    ? 'Ainda necessária'
                    : blocked
                      ? 'Manter para compras abertas'
                      : due
                        ? 'Pode retirar agora'
                        : 'Manter por enquanto'}
              </small>
            </div>
          ))}
        </div>
        <details>
          <summary>O que fazer com as sobras?</summary>
          <p>
            Troque primeiro os conjuntos completos. Se faltarem fichas maiores no banco, troque antes as
            pilhas grandes. Para as sobras, distribua uma carta aberta por ficha a partir do lugar 1. As
            cartas mais altas recebem as fichas maiores equivalentes, no máximo uma por pessoa. Ninguém
            pode ser eliminado nessa disputa. Quem perder a última ficha recebe uma da menor cor ainda em
            jogo.
          </p>
          <p>
            Para manter o total exato entre amigos, uma alternativa é conservar as sobras como troco até
            completar outro grupo. A contagem do app mantém os pontos emitidos.
          </p>
        </details>
      </section>
      {dialog === 'auto' && <BlindBuilder send={props.send} s={s} close={close} />}
      {dialog === 'kit' && <EditKit {...props} close={close} />}
      {dialog === 'tables' && <CountTables {...props} close={close} />}
      {dialog === 'exchange' && used && <Exchange {...props} close={close} initial={used} />}
    </div>
  );
}
