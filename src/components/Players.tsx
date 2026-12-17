import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Coins,
  Download,
  Ellipsis,
  Plus,
  Search,
  Smartphone,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { brl, chips } from '../utils/format';
import { available, describe, products, stack, summary, total } from '../utils/game';
import type { Item, Player, Ticket } from '../types';
import { Modal, type GameProps } from './Common';
import { exportCsv } from './Money';

function Avatar({ name }: { name: string }) {
  const parts = name.split(/\s+/);
  return (
    <span className="avatar" style={{ '--hue': (name.charCodeAt(0) * 57) % 360 } as React.CSSProperties}>
      {(parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase()}
    </span>
  );
}

function Order({ t, s }: Pick<GameProps, 's'> & { t: Ticket }) {
  return (
    <div className="identity">
      <Avatar name={t.name} />
      <div>
        <strong>{t.name}</strong>
        <p>
          {t.pin
            ? 'Transferir celular · Confirme o número ' + t.pin
            : t.item
              ? describe(s, t.item) + ' · ' + chips(products(s)[t.item].stack) + ' fichas'
              : 'Inscrição · ' + brl(s.buyIn)}
        </p>
      </div>
    </div>
  );
}

export function Queue({ s, view, send }: GameProps) {
  if (!view.queue.length) return null;
  return (
    <section className="panel pending">
      <h2>Pedidos pendentes · {view.queue.length}</h2>
      {view.queue.map((t) => (
        <div className="row order" key={t.id}>
          <Order t={t} s={s} />
          <div className="cluster">
            <button
              className="icon red"
              aria-label={'Recusar ' + t.name}
              onClick={() => send({ type: 'decide', id: t.id, accept: false })}
            >
              <X />
            </button>
            <button
              className="primary"
              onClick={() => {
                if (
                  !t.pin ||
                  confirm(
                    'O celular de ' + t.name + ' mostra ' + t.pin + '? O acesso anterior será removido.',
                  )
                )
                  void send({ type: 'decide', id: t.id, accept: true });
              }}
            >
              <Check /> Aprovar
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

function Purchase({ p, s, send, view, close }: GameProps & { p: Player; close: () => void }) {
  const host = view.role === 'host';
  const items = products(s);
  return (
    <Modal title={host ? 'Lançar fichas' : 'Pedir fichas'} close={close}>
      <p>
        {p.name} ·{' '}
        {host ? 'O valor entra direto na premiação.' : 'O organizador vai confirmar a entrega.'}
      </p>
      {(Object.keys(items) as Item[]).map((key) => {
        const item = items[key];
        return (
          <button
            className="row purchase"
            key={key}
            disabled={!available(s, p, key)}
            onClick={async () => {
              if (
                await send(host ? { type: 'buy', id: p.id, item: key } : { type: 'request', item: key })
              )
                close();
            }}
          >
            <Coins />
            <span>
              {item.label}
              <small>{chips(item.stack)} fichas</small>
            </span>
            {key === 'addon' && p.addon ? 'Já usado' : brl(item.price)} <ChevronRight />
          </button>
        );
      })}
    </Modal>
  );
}

export function MySeat(props: GameProps) {
  const { s, view, send } = props;
  const p = s.players.find((p) => p.id === view.me)!;
  const [buy, setBuy] = useState(false);
  const pending = view.queue[0];
  const due = total(s, p) - (p.paid ?? 0);
  return (
    <section className="panel flow my-seat">
      <div className="identity">
        <Avatar name={p.name} />
        <div>
          <h2>{p.name}</h2>
          <p>
            {p.active ? 'Em jogo' : 'Eliminado'} · {chips(stack(s, p))} fichas recebidas
          </p>
        </div>
      </div>
      {pending ? (
        <>
          <strong>Aguardando aprovação</strong>
          <Order s={s} t={pending} />
          <button onClick={() => send({ type: 'cancel', id: pending.id })}>Cancelar pedido</button>
        </>
      ) : (
        <>
          {view.notice && (
            <p className="notice" role="status">
              {view.notice}
            </p>
          )}
          {p.active && !s.finished && (
            <button
              className="primary"
              disabled={!s.rebuys && (!s.addons || p.addon)}
              onClick={() => setBuy(true)}
            >
              <Plus /> Pedir rebuy ou add-on
            </button>
          )}
        </>
      )}
      <div className="lines">
        <div>
          Buy-in<b>{brl(p.boughtIn ? s.buyIn : 0)}</b>
        </div>
        <div>
          Rebuys × {p.rebuys25 + p.rebuys50}
          <b>{brl(p.rebuys25 * s.rebuy25 + p.rebuys50 * s.rebuy50)}</b>
        </div>
        <div>
          Add-on<b>{brl(p.addon ? s.addonPrice : 0)}</b>
        </div>
        <div className="gold">
          Total investido<b>{brl(total(s, p))}</b>
        </div>
        <div>
          {due < 0 ? 'Crédito' : 'Falta pagar'}
          <b>{brl(Math.abs(due))}</b>
        </div>
      </div>
      {buy && <Purchase {...props} p={p} close={() => setBuy(false)} />}
    </section>
  );
}

function EditPlayer({ s, send, p, close }: GameProps & { p: Player; close: () => void }) {
  const [draft, setDraft] = useState(p);
  const op = p.active ? 'eliminate' : 'restore';
  return (
    <Modal title="Gerenciar jogador" close={close}>
      <form
        className="flow"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await send({ type: 'edit', id: p.id, details: draft })) close();
        }}
      >
        <label>
          Nome
          <input
            value={draft.name}
            required
            maxLength={32}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>
        <div className="row">
          {(['rebuys25', 'rebuys50'] as const).map((k) => (
            <label key={k}>
              Rebuys de {brl(products(s)[k].price)}
              <input
                type="number"
                min={0}
                max={999}
                value={draft[k]}
                onChange={(e) => setDraft({ ...draft, [k]: +e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="row">
          <label className="cluster">
            <input
              type="checkbox"
              checked={draft.boughtIn}
              onChange={(e) => setDraft({ ...draft, boughtIn: e.target.checked })}
            />
            Buy-in
          </label>
          <label className="cluster">
            <input
              type="checkbox"
              checked={draft.addon}
              onChange={(e) => setDraft({ ...draft, addon: e.target.checked })}
            />
            Add-on
          </label>
          <strong>{brl(total(s, draft))}</strong>
        </div>
        <button className="primary">Salvar alterações</button>
      </form>
      {!!p.paid && (
        <button
          onClick={async () => {
            if (
              confirm('Zerar o valor recebido deste jogador?') &&
              (await send({ type: 'player', id: p.id, op: 'unpaid' }))
            )
              close();
          }}
        >
          Desfazer pagamento de {brl(p.paid)}
        </button>
      )}
      <button
        onClick={async () => {
          if (await send({ type: 'player', id: p.id, op })) close();
        }}
      >
        {p.active ? 'Eliminar jogador' : 'Reativar jogador'}
      </button>
      <button
        className="plain red"
        onClick={async () => {
          if (
            confirm(
              'Excluir ' +
                p.name +
                ' e retirar ' +
                brl(total(s, p)) +
                ' da premiação? Para manter o valor, use Eliminar.',
            ) &&
            (await send({ type: 'player', id: p.id, op: 'remove' }))
          )
            close();
        }}
      >
        Excluir cadastro
      </button>
    </Modal>
  );
}

export function Players(props: GameProps) {
  const { s, view, send } = props;
  const host = view.role === 'host';
  const edit = host && !s.finished;
  const [dialog, setDialog] = useState<{ kind: 'add' | 'buy' | 'edit'; id?: string }>();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('rank');
  const [name, setName] = useState('');
  const { ranking, active } = summary(s);
  const list = ranking.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  if (sort === 'value') list.sort((a, b) => total(s, b) - total(s, a));
  if (sort === 'unpaid') list.sort((a, b) => total(s, b) - (b.paid || 0) - total(s, a) + (a.paid || 0));
  const selected = s.players.find((p) => p.id === dialog?.id);
  const close = () => setDialog(undefined);
  return (
    <section className="panel roster">
      <div className="row roster-top">
        <h2 className="cluster">
          <Users /> Jogadores <span className="badge">{s.players.length}</span>
        </h2>
        <div className="cluster">
          {host && !!s.players.length && (
            <button onClick={() => exportCsv(s)}>
              <Download /> CSV
            </button>
          )}
          {edit && (
            <button onClick={() => setDialog({ kind: 'add' })}>
              <UserPlus /> Adicionar
            </button>
          )}
        </div>
      </div>
      {(s.players.length > 5 || search) && (
        <div className="row search">
          <label>
            <Search />
            <input
              type="search"
              value={search}
              aria-label="Buscar jogador"
              placeholder="Buscar jogador"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select aria-label="Ordenar jogadores" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="rank">Classificação</option>
            <option value="value">Investimento</option>
            {host && <option value="unpaid">A receber</option>}
          </select>
        </div>
      )}
      {!s.players.length ? (
        <div className="empty">
          <Smartphone />
          <h3>A mesa está vazia</h3>
          <p>Compartilhe o convite para receber inscrições pelo celular.</p>
        </div>
      ) : !list.length ? (
        <p>Nenhum jogador encontrado.</p>
      ) : (
        list.map((p) => {
          const due = total(s, p) - (p.paid || 0);
          return (
            <div key={p.id} className="player">
              <div className="identity">
                <Avatar name={p.name} />
                <div>
                  <strong>
                    {p.name} {view.linked.includes(p.id) && <Smartphone />}
                  </strong>
                  <small className={p.active ? 'live' : ''}>
                    {p.active
                      ? s.finished && active === 1
                        ? '1º · Campeão'
                        : 'Em jogo'
                      : ranking.indexOf(p) + 1 + 'º · Eliminado'}
                  </small>
                </div>
              </div>
              <div className="counts">
                {p.rebuys25 + p.rebuys50} rebuys · {p.addon ? 1 : 0} add-on
                <small>{chips(stack(s, p))} fichas recebidas</small>
              </div>
              <div className="invest">
                <small>Investido</small>
                <strong>{brl(total(s, p))}</strong>
              </div>
              {host && (
                <div className="cluster actions">
                  <button
                    className={due ? '' : 'settled'}
                    title="Atualizar pagamento"
                    onClick={() => {
                      if (
                        confirm(
                          due > 0
                            ? 'Confirmar recebimento de ' + brl(due) + ' de ' + p.name + '?'
                            : due < 0
                              ? 'Confirmar devolução de ' + brl(-due) + '?'
                              : 'Desfazer pagamento de ' + p.name + '?',
                        )
                      )
                        void send({ type: 'player', id: p.id, op: due ? 'paid' : 'unpaid' });
                    }}
                  >
                    {due ? (
                      (due < 0 ? 'Devolver ' : 'Receber ') + brl(Math.abs(due))
                    ) : (
                      <>
                        <Check /> Pago
                      </>
                    )}
                  </button>
                  {edit && (
                    <>
                      <button disabled={!p.active} onClick={() => setDialog({ kind: 'buy', id: p.id })}>
                        <Plus /> Fichas
                      </button>
                      <button
                        className="icon"
                        aria-label={'Gerenciar ' + p.name}
                        onClick={() => setDialog({ kind: 'edit', id: p.id })}
                      >
                        <Ellipsis />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
      {dialog?.kind === 'add' && (
        <Modal title="Adicionar sem celular" close={close}>
          <form
            className="flow"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await send({ type: 'add', name })) {
                setName('');
                close();
              }
            }}
          >
            <p>
              O buy-in de {brl(s.buyIn)} será incluído agora. Depois, o jogador pode usar “Já estou
              inscrito” no celular.
            </p>
            <label>
              Nome do jogador
              <input required maxLength={32} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button className="primary">Adicionar jogador</button>
          </form>
        </Modal>
      )}
      {selected && dialog?.kind === 'buy' && <Purchase {...props} p={selected} close={close} />}
      {selected && dialog?.kind === 'edit' && <EditPlayer {...props} p={selected} close={close} />}
    </section>
  );
}
