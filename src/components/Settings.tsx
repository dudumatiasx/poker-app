import { useState } from 'react';
import { Copy, Download, LogOut, Plus, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Settings as Options } from '../types';
import { brl } from '../utils/format';
import { summary } from '../utils/game';
import { type GameProps, Modal } from './Common';
import { exportCsv } from './Money';
import { inviteUrl } from './Clock';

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

export function Settings({ s, send, logout, close }: GameProps & { close: () => void }) {
  const [mode, setMode] = useState<'menu' | 'new' | 'edit'>('menu');
  const [reuse, setReuse] = useState(true);
  const [draft, setDraft] = useState<Options>(s);
  const legacy = localStorage.getItem('gransenzala-poker-night-v1');
  const pairs = [
    ['Buy-in', 'buyIn', 'startingStack'],
    ['Rebuy 1', 'rebuy25', 'chipRebuy25'],
    ['Rebuy 2', 'rebuy50', 'chipRebuy50'],
    ['Add-on', 'addonPrice', 'chipAddon'],
  ] as const;
  const missingSeats = s.players.length > 0 && s.players.length < s.percentages.length;
  const finishMessage = missingSeats
    ? 'Há menos jogadores que prêmios. A parcela dos lugares vazios vai para o primeiro lugar. Encerrar mesmo assim?'
    : 'Encerrar o torneio e congelar o resultado?';
  const creating = mode === 'new';
  return (
    <Modal
      title={creating ? 'Novo torneio' : mode === 'edit' ? 'Editar torneio' : 'Configurações'}
      close={close}
    >
      {mode === 'menu' ? (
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
                        !s[field] ||
                        confirm('Bloquear e cancelar os pedidos pendentes desta categoria?')
                      )
                        void send({ type: 'toggle', field });
                    }}
                  />
                </label>
              ))}
              <button onClick={() => setMode('edit')}>Nome, valores e fichas</button>
            </>
          )}
          <button
            onClick={async () => {
              if (
                confirm(s.finished ? 'Retomar este torneio?' : finishMessage) &&
                (await send({ type: 'toggle', field: 'finished' }))
              )
                close();
            }}
          >
            {s.finished ? 'Reabrir torneio' : 'Encerrar torneio'}
          </button>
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
                : !s.players.length || confirm('Recalcular todos os lançamentos usando estes valores?')
            ) {
              if (
                await send(
                  creating
                    ? { type: 'new', settings: draft, reuseStructure: reuse }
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
          {pairs.map(([label, cost, chips]) => (
            <div className="row" key={cost}>
              <label>
                {label} (R$)
                <input
                  type="number"
                  min={0}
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
            <p>Os valores se aplicam também aos lançamentos já feitos.</p>
          )}
          <button className="primary">{creating ? 'Criar sala' : 'Salvar alterações'}</button>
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
