import { PixCard } from './Pix';
import { PhotoPicker } from './ProfilePhoto';
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  LockKeyhole,
  ShieldCheck,
  Clock3,
  UserRound,
  Coins,
} from 'lucide-react';
import { brl, chips } from '../utils/format';
import type { useTournament } from '../hooks/useTournament';
import { Brand, Modal, Suits } from './Common';

export function Entrance({ view, send, sync, busy, setError }: ReturnType<typeof useTournament>) {
  const [modal, setModal] = useState<'login' | 'help' | undefined>(
    new URLSearchParams(location.search).has('organizar') ? 'login' : undefined,
  );
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [focus, setFocus] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [recover, setRecover] = useState(false);
  const s = view?.state;
  function closeModal() {
    if (new URLSearchParams(location.search).has('organizar')) location.assign('/');
    else setModal(undefined);
  }
  const transfer = recover || !s?.registration;
  const pending = view?.queue[0];
  return (
    <div className="entrance">
      <div className="felt" />
      <header className="entry-bar">
        <Brand />
        {s ? (
          <a href="/" className="btn glass">
            <ArrowLeft /> Trocar sala
          </a>
        ) : (
          <button className="glass" onClick={() => setModal('login')}>
            <LockKeyhole /> Área do organizador
          </button>
        )}
      </header>
      <main className="intro">
        <div className="entry-content">
          <div className="ornament">
            <Suits />
          </div>
          {!s ? (
            <>
              <h1>
                Poker <em>Night</em>
              </h1>
              <p>Digite o código da sala para entrar no torneio.</p>
              <form
                className="join-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (code.length === 6) void sync({ enter: code });
                  else {
                    setError('Digite os seis caracteres da sala.');
                    e.currentTarget.querySelector('input')?.focus();
                  }
                }}
              >
                <label className="code-input">
                  <input
                    aria-label="Código da sala"
                    value={code}
                    autoCapitalize="characters"
                    spellCheck={false}
                    autoComplete="off"
                    onFocus={() => setFocus(true)}
                    onBlur={() => setFocus(false)}
                    onChange={(e) =>
                      setCode(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, '')
                          .slice(0, 6),
                      )
                    }
                  />
                  {Array.from({ length: 6 }, (_, i) => (
                    <span
                      aria-hidden="true"
                      key={i}
                      className={focus && i === Math.min(code.length, 5) ? 'focus' : ''}
                    >
                      {code[i] || <i />}
                    </span>
                  ))}
                </label>
                <button className="primary big" disabled={!view || busy}>
                  Entrar na sala <ArrowRight />
                </button>
                <button type="button" className="plain help" onClick={() => setModal('help')}>
                  <CircleHelp /> Como funciona?
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="eyebrow">Sala {view.code}</div>
              <h1 className="room-name">{s.name}</h1>
              <p>
                Buy-in de {brl(s.buyIn)} · {chips(s.startingStack)} fichas
              </p>
              <div className="join-form">
                {pending?.pin ? (
                  <div className="flow">
                    <h2>
                      {pending.name}, mostre este número ao organizador para trocar de celular.{' '}
                      <b className="gold">{pending.pin}</b>
                    </h2>
                    <p>Aguardando confirmação do organizador. Esta tela atualiza sozinha.</p>
                    <button onClick={() => send({ type: 'cancel', id: pending.id })}>
                      Cancelar pedido
                    </button>
                  </div>
                ) : s.finished ? (
                  <h2>Torneio encerrado</h2>
                ) : (
                  <form
                    className="flow"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!reading)
                        void send({
                          type: 'join',
                          name,
                          recover: transfer,
                          photo: !transfer && photo ? photo : undefined,
                        });
                    }}
                  >
                    {view.notice && <p role="status">{view.notice}</p>}
                    {!s.registration && <h2>Inscrições fechadas</h2>}
                    <label>
                      {transfer ? 'Nome usado na inscrição' : 'Como quer aparecer na mesa?'}
                      <input
                        value={name}
                        placeholder="Seu nome ou apelido"
                        maxLength={32}
                        autoComplete="nickname"
                        required
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                    {!transfer && view.narrator && (
                      <small>
                        A TV pode narrar seu apelido com a ElevenLabs. Use um nome que possa ir ao ar.
                      </small>
                    )}
                    {!transfer && (
                      <PhotoPicker
                        access={view.portraitAccess}
                        value={photo}
                        onChange={setPhoto}
                        busy={reading}
                        setBusy={setReading}
                      />
                    )}
                    {!transfer && view.pixKey && s.buyIn > 0 && (
                      <PixCard
                        value={view.pixKey}
                        label="Buy-in"
                        amount={s.buyIn}
                        hint="Confirme sua entrada antes de fazer o Pix."
                      />
                    )}
                    <button className="primary big" disabled={busy || reading}>
                      {transfer ? 'Reconectar celular' : 'Entrar no torneio'} <ArrowRight />
                    </button>
                    {s.registration && (
                      <button type="button" className="plain" onClick={() => setRecover(!recover)}>
                        {recover ? 'Voltar para inscrição' : 'Já estou inscrito'}
                      </button>
                    )}
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      {modal === 'login' && (
        <Modal title="Área do organizador" close={closeModal}>
          <form
            className="flow"
            onSubmit={(e) => {
              e.preventDefault();
              void sync({ login: password });
            }}
          >
            {view?.localAccess ? (
              <p>
                Modo de desenvolvimento local. Acesse o painel para gerenciar a sala e convidar os
                jogadores.
              </p>
            ) : (
              <label>
                Senha do organizador
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
            )}
            <button className="primary" disabled={busy}>
              <ShieldCheck /> Acessar painel
            </button>
          </form>
        </Modal>
      )}
      {modal === 'help' && (
        <Modal title="Como funciona?" close={() => setModal(undefined)}>
          <div className="step">
            <UserRound />
            <p>Peça o código de seis caracteres ao organizador ou abra o convite pelo QR Code.</p>
          </div>
          <div className="step">
            <Clock3 />
            <p>
              Escolha seu nome e entre direto no torneio. Acompanhe o relógio e os blinds pelo celular.
            </p>
          </div>
          <div className="step">
            <Coins />
            <p>
              Peça rebuys e add-ons pelo celular. Combine o pagamento e a entrega das fichas com o
              organizador.
            </p>
          </div>
          <button className="primary" onClick={() => setModal(undefined)}>
            Entendi
          </button>
        </Modal>
      )}
    </div>
  );
}
