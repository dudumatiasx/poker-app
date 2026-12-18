import { kitFor, describePack, issuedPieces, planKit } from '../utils/chipKit';
import { seatLabel, seatOf } from '../utils/tables';
import { PixCard } from './Pix';
import { ReactionPad } from './Reactions';
import { useState } from 'react';
import {
  Camera,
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
import { balance, available, describe, products, stack, summary, total } from '../utils/game';
import type { Item, Player, Ticket } from '../types';
import { ConfirmButton, Modal, type GameProps } from './Common';
import { exportCsv } from './Money';
import { Avatar, PhotoPicker } from './ProfilePhoto';

function packetFor(s: GameProps['s'], item: Item) {
  const kit = kitFor(s);
  const packs = planKit(s, kit).packs;
  if (!packs) return null;
  const used = issuedPieces(s, packs);
  const pack = packs[{ rebuys25: 1, rebuys50: 2, addon: 3 }[item]];
  return pack.some((n, i) => n + used[i] > kit.stock[i]) ? (
    <small className="gold">Confira o banco e faça troco antes de entregar.</small>
  ) : (
    <small>{describePack(pack, kit)}</small>
  );
}

function Order({ t, s }: Pick<GameProps, 's'> & { t: Ticket }) {
  return (
    <div className="identity">
      <Avatar name={t.name} photoId={s.players.find((p) => p.id === t.playerId)?.photoId} />
      <div>
        <strong>{t.name}</strong>
        <p>
          {t.item
            ? [
                describe(s, t.item),
                chips(products(s)[t.item].stack) + ' fichas',
                seatLabel(s, t.playerId),
              ]
                .filter(Boolean)
                .join(' · ')
            : 'Transferir celular · Confirme o número ' + t.pin}
        </p>
        {t.item && packetFor(s, t.item)}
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
            <ConfirmButton
              className="primary"
              message={
                t.pin
                  ? 'O celular de ' + t.name + ' mostra ' + t.pin + '? O acesso anterior será removido.'
                  : undefined
              }
              onConfirm={() => send({ type: 'decide', id: t.id, accept: true })}
            >
              <Check /> Aprovar
            </ConfirmButton>
          </div>
        </div>
      ))}
    </section>
  );
}

export function Purchase({ p, s, send, view, close }: GameProps & { p: Player; close: () => void }) {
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
              {host && packetFor(s, key)}
            </span>
            {key === 'addon' && p.addon ? 'Já usado' : brl(item.price)} <ChevronRight />
          </button>
        );
      })}
      {!host &&
        view.pixKey &&
        (Object.keys(items) as Item[]).some((key) => available(s, p, key) && items[key].price > 0) && (
          <PixCard
            value={view.pixKey}
            label="Fichas"
            hint="Escolha o pedido acima e combine a entrega com o organizador."
          />
        )}
    </Modal>
  );
}

export function MySeat(props: GameProps) {
  const { s, view, send } = props;
  const p = s.players.find((p) => p.id === view.me)!;
  const [photo, setPhoto] = useState<string | null | undefined>();
  const [reading, setReading] = useState(false);
  const [buy, setBuy] = useState(false);
  const pending = view.queue[0];
  const order = pending?.item && products(s)[pending.item];
  const due = balance(s, p);
  return (
    <section className="panel flow my-seat">
      <div className="identity">
        <button
          className="my-photo plain"
          aria-label="Editar foto de perfil"
          onClick={() => setPhoto(p.photoId ? '/api/avatar/' + p.photoId : null)}
        >
          <Avatar name={p.name} photoId={p.photoId} />
          <Camera />
        </button>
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
          {view.pixKey && order && order.price > 0 ? (
            <PixCard
              value={view.pixKey}
              label={order.label}
              amount={order.price}
              hint={chips(order.stack) + ' fichas · Confirme com o organizador antes de pagar.'}
            />
          ) : (
            <Order s={s} t={pending} />
          )}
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
      {!pending && view.pixKey && due > 0 && (
        <PixCard
          value={view.pixKey}
          label="Saldo em aberto"
          amount={due}
          hint="Já fez o Pix? Aguarde a confirmação do organizador."
        />
      )}
      {!s.finished && !s.reactionsMuted && <ReactionPad active={p.active} />}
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
      {photo !== undefined && (
        <Modal title="Foto de perfil" close={() => setPhoto(undefined)}>
          <PhotoPicker
            access={view.portraitAccess}
            value={photo}
            onChange={setPhoto}
            busy={reading}
            setBusy={setReading}
          />
          <button
            className="primary"
            disabled={reading || photo?.startsWith('/') || (!photo && !p.photoId)}
            onClick={async () => {
              if (await send({ type: 'photo', photo })) setPhoto(undefined);
            }}
          >
            {photo || !p.photoId ? 'Salvar foto' : 'Confirmar remoção'}
          </button>
        </Modal>
      )}
      {buy && <Purchase {...props} p={p} close={() => setBuy(false)} />}
    </section>
  );
}

export function Elimination({
  s,
  send,
  p,
  close,
}: Pick<GameProps, 's' | 'send'> & { p: Player; close: () => void }) {
  const [by, setBy] = useState('');
  const table = seatOf(s, p.id)?.table;
  const opponents = s.players
    .filter((o) => o.active && o.id !== p.id)
    .sort((a, b) => Number(seatOf(s, b.id)?.table === table) - Number(seatOf(s, a.id)?.table === table));
  return (
    <>
      {p.active && table && <strong className="gold">{seatLabel(s, p.id)}</strong>}
      {p.active && opponents.length > 0 && (
        <label>
          Quem eliminou? (opcional)
          <select value={by} onChange={(e) => setBy(e.target.value)}>
            <option value="">Sem registro</option>
            {opponents.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
                {table && ' · Mesa ' + seatOf(s, o.id)?.table}
              </option>
            ))}
          </select>
        </label>
      )}
      <button
        className={p.active ? 'red' : 'primary'}
        onClick={async () => {
          if (
            await send({
              type: 'player',
              id: p.id,
              op: p.active ? 'eliminate' : 'restore',
              by: by || undefined,
            })
          )
            close();
        }}
      >
        {p.active ? 'Eliminar jogador' : 'Reativar jogador'}
      </button>
    </>
  );
}

function EditPlayer({ s, send, p, close }: GameProps & { p: Player; close: () => void }) {
  const [draft, setDraft] = useState(p);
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
      <Elimination s={s} send={send} p={p} close={close} />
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
  const { ranking, active, knockouts } = summary(s);
  const list = ranking.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  if (sort === 'seat' && s.seating) {
    const ids = s.seating.tables.flat();
    const order = (p: Player) => (p.active ? ids.indexOf(p.id) : ids.length);
    list.sort((a, b) => order(a) - order(b));
  }
  if (sort === 'value') list.sort((a, b) => total(s, b) - total(s, a));
  if (sort === 'unpaid') list.sort((a, b) => balance(s, b) - balance(s, a));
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
            {s.seating && <option value="seat">Mesa e lugar</option>}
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
          const due = balance(s, p);
          return (
            <div key={p.id} className="player">
              <div className="identity">
                <Avatar name={p.name} photoId={p.photoId} />
                <div>
                  <strong>
                    {p.name}{' '}
                    {knockouts.has(p.id) && <span className="badge">{knockouts.get(p.id)} KO</span>}{' '}
                    {view.linked.includes(p.id) && <Smartphone />}
                  </strong>
                  <small className={p.active ? 'live' : ''}>
                    {p.active
                      ? s.finished && active === 1
                        ? '1º · Campeão'
                        : seatLabel(s, p.id) || 'Em jogo'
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
