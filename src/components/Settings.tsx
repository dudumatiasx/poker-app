import { useState } from 'react';
import { Copy, Download, LogOut, Plus, Share2, Wallet } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { PixField } from './Pix';
import { validPixKey } from '../utils/pix';
import type { Settings as Options } from '../types';
import { brl, inviteUrl } from '../utils/format';
import { summary, total, cents } from '../utils/game';
import { type GameProps, ConfirmButton, Modal } from './Common';
import { exportCsv } from './Money';

export function Invite({ code, close }: { code: string; close: () => void }) {
  const url = inviteUrl(code);
  const [message, setMessage] = useState('');
  return (
    <Modal title="Convidar jogadores" close={close}>
      <p>Escaneie o QR Code ou abra o link no celular para se inscrever.</p>
      <QRCodeSVG className="qr" value={url} marginSize={4} size={216} />
      <strong className="invite-code">{code}</strong>
      <input aria-label="Link da sala" readOnly value={url} onFocus={(e) => e.target.select()} />
      <button
        className="primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setMessage('Link copiado!');
          } catch {
            setMessage('Selecione o link acima para copiar.');
          }
        }}
      >
        <Copy /> {message || 'Copiar link'}
      </button>
      {typeof navigator.share === 'function' && (
        <button onClick={() => navigator.share({ title: 'Poker Night', url }).catch(() => {})}>
          <Share2 /> Compartilhar
        </button>
      )}
      {['localhost', '127.0.0.1'].includes(location.hostname) && (
        <p>
          Em localhost, o convite só funciona neste computador. Na VPS, abra o domínio para gerar o QR
          público.
        </p>
      )}
    </Modal>
  );
}

export function FinishButton({
  s,
  send,
  close,
}: Pick<GameProps, 's' | 'send'> & { close?: () => void }) {
  const missingSeats = s.players.length > 0 && s.players.length < s.percentages.length;
  const finishMessage = missingSeats
    ? 'Há menos jogadores que prêmios. A parcela dos lugares vazios vai para o primeiro lugar. Encerrar mesmo assim?'
    : 'Encerrar o torneio e congelar o resultado?';
  return (
    <ConfirmButton
      key={String(s.finished)}
      message={s.finished ? 'Retomar este torneio?' : finishMessage}
      onConfirm={async () => {
        const done = await send({ type: 'toggle', field: 'finished' });
        if (done) close?.();
        return done;
      }}
    >
      {s.finished ? 'Reabrir torneio' : 'Encerrar torneio'}
    </ConfirmButton>
  );
}

export function Settings({
  s,
  view,
  send,
  logout,
  close,
  editPrices,
}: GameProps & { close: () => void; editPrices: boolean }) {
  const [mode, setMode] = useState<'menu' | 'new' | 'edit' | 'pix'>(editPrices ? 'edit' : 'menu');
  const [pix, setPix] = useState('');
  const [pixSource, setPixSource] = useState({ roomCode: view.code!, previous: view.pixKey ?? null });
  const invalidPix = !!pix.trim() && !validPixKey(pix);
  const [reuse, setReuse] = useState(true);
  const [draft, setDraft] = useState<Options>(() => {
    const {
      name,
      buyIn,
      startingStack,
      rebuy25,
      chipRebuy25,
      rebuy50,
      chipRebuy50,
      addonPrice,
      chipAddon,
    } = s;
    return {
      name,
      buyIn,
      startingStack,
      rebuy25,
      chipRebuy25,
      rebuy50,
      chipRebuy50,
      addonPrice,
      chipAddon,
    };
  });
  const [entry, setEntry] = useState(String(s.buyIn).replace('.', ','));
  const projected = s.players.reduce((sum, p) => sum + cents(total(draft, p)), 0) / 100;
  const pool = summary(s).pool;
  const legacy = localStorage.getItem('gransenzala-poker-night-v1');
  const pairs = [
    ['Rebuy 1', 'rebuy25', 'chipRebuy25'],
    ['Rebuy 2', 'rebuy50', 'chipRebuy50'],
    ['Add-on', 'addonPrice', 'chipAddon'],
  ] as const;
  const creating = mode === 'new';
  const titles = {
    menu: 'Configurações',
    pix: 'Pix do torneio',
    new: 'Novo torneio',
    edit: 'Buy-in e fichas',
  };
  return (
    <Modal title={titles[mode]} close={close}>
      {mode === 'pix' ? (
        <>
          <form
            className="flow"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                !invalidPix &&
                pix.trim() &&
                (await send({ type: 'setPix', ...pixSource, key: pix.trim() }))
              )
                close();
            }}
          >
            <PixField value={pix} change={setPix} />
            <button
              className="primary"
              disabled={invalidPix || !pix.trim() || pix.trim() === view.pixKey}
            >
              Salvar chave Pix
            </button>
          </form>
          {view.pixKey && (
            <ConfirmButton
              className="red"
              message="Remover a chave Pix para todos os jogadores?"
              onConfirm={async () => {
                const ok = await send({ type: 'setPix', ...pixSource, key: null });
                if (ok) close();
                return ok;
              }}
            >
              Remover chave Pix
            </ConfirmButton>
          )}
        </>
      ) : mode === 'menu' ? (
        <>
          {!s.finished && (
            <>
              {(['registration', 'rebuys', 'addons'] as const).map((field, i) => (
                <label key={field} className="row">
                  {['Inscrições abertas', 'Permitir rebuys', 'Permitir add-ons'][i]}
                  <input
                    type="checkbox"
                    checked={s[field]}
                    onChange={() => {
                      if (
                        field === 'registration' ||
                        !s[field] ||
                        confirm('Bloquear e cancelar os pedidos pendentes desta categoria?')
                      )
                        void send({ type: 'toggle', field });
                    }}
                  />
                </label>
              ))}
              {view.portraitAccess && (
                <label className="row">
                  <span>
                    Avatares com IA
                    <small>
                      {view.portraitAccess.roomLeft} gerações disponíveis na sala · usa créditos da
                      OpenAI
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    checked={!s.portraitsOff}
                    onChange={(e) => send({ type: 'setPortraits', enabled: e.target.checked })}
                  />
                </label>
              )}
              <button onClick={() => setMode('edit')}>
                Buy-in de {brl(s.buyIn)} · Valores e fichas
              </button>
            </>
          )}
          <button
            onClick={() => {
              setPixSource({ roomCode: view.code!, previous: view.pixKey ?? null });
              setPix(view.pixKey ?? '');
              setMode('pix');
            }}
          >
            <Wallet /> Pix do torneio · {view.pixKey ? 'Editar' : 'Cadastrar'}
          </button>
          <FinishButton s={s} send={send} close={close} />
          <button className="primary" onClick={() => setMode('new')}>
            <Plus /> Novo torneio
          </button>
          {legacy && (
            <button
              onClick={() => {
                if (confirm('Arquivar esta sala e importar a partida antiga deste navegador?')) {
                  try {
                    void send({ type: 'import', data: JSON.parse(legacy) });
                  } catch {
                    alert('Dados antigos inválidos.');
                  }
                }
              }}
            >
              Importar partida antiga
            </button>
          )}
          <button className="plain" onClick={logout}>
            <LogOut /> Sair do painel
          </button>
        </>
      ) : (
        <form
          className="flow"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              creating
                ? confirm('Arquivar o torneio atual e criar uma sala vazia com outro código?')
                : !s.players.length ||
                  confirm(
                    'Aplicar os valores a todos os jogadores? A premiação passa de ' +
                      brl(pool) +
                      ' para ' +
                      brl(projected) +
                      '. Os pagamentos registrados serão mantidos.',
                  )
            ) {
              if (
                await send(
                  creating
                    ? {
                        type: 'new',
                        settings: draft,
                        pixKey: pix.trim() || undefined,
                        reuseStructure: reuse,
                      }
                    : { type: 'configure', settings: draft },
                )
              )
                close();
            }
          }}
        >
          <label>
            Nome do torneio
            <input
              required
              maxLength={48}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          {creating && <PixField value={pix} change={setPix} />}
          <div className="entry-price">
            <div className="row">
              <label>
                Buy-in (R$)
                <input
                  required
                  inputMode="decimal"
                  pattern="[0-9]+([.,][0-9]{1,2})?"
                  maxLength={10}
                  title="Use até duas casas decimais"
                  value={entry}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const value = e.target.value;
                    setEntry(value);
                    setDraft({ ...draft, buyIn: Number(value.replace(',', '.')) || 0 });
                  }}
                />
              </label>
              <label>
                Fichas iniciais
                <input
                  type="number"
                  required
                  min="1"
                  max="1000000"
                  inputMode="numeric"
                  value={draft.startingStack || ''}
                  onChange={(e) => setDraft({ ...draft, startingStack: +e.target.value })}
                />
              </label>
            </div>
            {draft.buyIn > 1000000 && <small className="red">O limite é R$ 1.000.000.</small>}
            <div className="quick-prices">
              {[20, 30, 50, 100].map((price) => (
                <button
                  type="button"
                  key={price}
                  aria-pressed={draft.buyIn === price}
                  onClick={() => {
                    setEntry(String(price));
                    setDraft({ ...draft, buyIn: price });
                  }}
                >
                  R$ {price}
                </button>
              ))}
            </div>
          </div>
          {pairs.map(([label, cost, chips]) => (
            <div className="row" key={cost}>
              <label>
                {label} (R$)
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  max="1000000"
                  inputMode="decimal"
                  onFocus={(e) => e.target.select()}
                  required
                  value={draft[cost]}
                  onChange={(e) => setDraft({ ...draft, [cost]: +e.target.value })}
                />
              </label>
              <label>
                Fichas
                <input
                  type="number"
                  min={1}
                  required
                  value={draft[chips] || ''}
                  onChange={(e) => setDraft({ ...draft, [chips]: +e.target.value })}
                />
              </label>
            </div>
          ))}
          {creating ? (
            <label className="cluster">
              <input type="checkbox" checked={reuse} onChange={(e) => setReuse(e.target.checked)} />{' '}
              Manter blinds e divisão de prêmios
            </label>
          ) : (
            s.players.length > 0 && (
              <div className="notice">
                <div className="row">
                  Premiação{' '}
                  <strong>
                    {brl(pool)} → {brl(projected)}
                  </strong>
                </div>
                <small>
                  Os novos valores valem para todos os lançamentos. Os pagamentos já registrados serão
                  mantidos.
                </small>
              </div>
            )
          )}
          <button className="primary" disabled={draft.buyIn > 1000000 || (creating && invalidPix)}>
            {creating ? 'Criar sala' : 'Salvar alterações'}
          </button>
        </form>
      )}
    </Modal>
  );
}

export function History({ view }: GameProps) {
  return (
    <div className="flow">
      <section className="panel flow">
        <h2>Histórico da sala</h2>
        {!view.history.length && <p>Os registros da partida vão aparecer aqui.</p>}
        {view.history.map((e, i) => (
          <div className="step" key={i}>
            <small>{new Date(e.time).toLocaleTimeString('pt-BR')}</small>
            <p>{e.text}</p>
          </div>
        ))}
      </section>
      {!!view.archives.length && (
        <section className="panel flow">
          <h2>Torneios anteriores</h2>
          {view.archives.map((a) => (
            <details key={a.time}>
              <summary>
                {a.state.name} · {new Date(a.time).toLocaleDateString('pt-BR')} ·{' '}
                {brl(summary(a.state).pool)}
              </summary>
              <button onClick={() => exportCsv(a.state)}>
                <Download /> Baixar resultados
              </button>
              {a.history.map((e, i) => (
                <p key={i}>
                  {new Date(e.time).toLocaleTimeString('pt-BR')} · {e.text}
                </p>
              ))}
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
