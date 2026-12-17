import { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Check,
  Coins,
  Crown,
  Download,
  Fish,
  Glasses,
  LoaderCircle,
  PencilLine,
  ScanFace,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import {
  portraitStyles,
  promptLimit,
  type PortraitStyle,
  type PortraitAccess,
} from '../utils/portraits';
import { Modal } from './Common';

const options: Record<PortraitStyle, [string, string, LucideIcon]> = {
  pix: ['Rei do Pix', 'Coroa de fichas e maquininha de cartão no lugar do cetro.', Crown],
  shark: ['Tubarão', 'A cara de quem leva o pote. A fantasia de quem perdeu a aposta.', Fish],
  bluff: ['Blefe ruim', 'Óculos tortos e suor de quem aumentou com sete e dois.', Glasses],
  wanted: ['Procurado', 'Um fora da lei do velho oeste que anda roubando blinds.', ScanFace],
  last: ['Última ficha', 'Cena de cinema com uma lágrima e uma ficha pra salvar o dia.', Coins],
  tycoon: ['Magnata', 'Terno de luxo, correntão de ouro e os bolsos do avesso.', Banknote],
};

type Props = {
  access: PortraitAccess;
  original: string;
  source: string;
  close: () => void;
  accept: (result: Blob) => Promise<void>;
};

export function PortraitStudio({ access, original, source, close, accept }: Props) {
  const [choice, setChoice] = useState<PortraitStyle | 'custom'>('pix');
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState<Blob>();
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(access.remaining);
  const left = Math.min(remaining, access.remaining);
  const request = useRef<AbortController>();
  const custom = choice === 'custom';
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!result) return;
    const url = URL.createObjectURL(result);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  async function generate() {
    if (!left || loading || request.current || (custom && prompt.trim().length < 2)) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    const timeout = setTimeout(() => controller.abort(), 110000);
    try {
      const response = await fetch('/api/avatar/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticket: access.ticket,
          source,
          ...(custom ? { prompt: prompt.trim() } : { style: choice }),
        }),
        signal: controller.signal,
      });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/jpeg')) {
        const data = await response.json().catch(() => null);
        throw Error(data?.error || 'A IA não respondeu. Tente novamente mais tarde.');
      }
      setResult(await response.blob());
      setRemaining(left - 1);
    } catch (err) {
      setError(
        controller.signal.aborted
          ? 'A geração demorou demais. Sua foto continua igual.'
          : (err as Error).message,
      );
    } finally {
      clearTimeout(timeout);
      request.current = undefined;
      setLoading(false);
    }
  }
  function dismiss() {
    if (loading && !confirm('Sair da geração? A imagem poderá consumir créditos mesmo assim.')) return;
    close();
  }
  return (
    <Modal title="Personalizar com IA" close={dismiss}>
      <div className="portrait-studio">
        {result && preview ? (
          <>
            <div className="portrait-compare">
              <figure>
                <img src={original} alt="Foto original" />
                <figcaption>Original</figcaption>
              </figure>
              <figure>
                <img src={preview} alt="Prévia gerada com IA" />
                <figcaption>
                  <Sparkles /> Com IA
                </figcaption>
              </figure>
            </div>
            <p>Só a foto escolhida vai pra mesa. Salve o perfil ou conclua a inscrição pra confirmar.</p>
            <button
              type="button"
              className="primary"
              onClick={async () => {
                try {
                  await accept(result);
                  close();
                } catch {
                  setError('Não foi possível ler a prévia. Mantenha a original ou gere outra versão.');
                }
              }}
            >
              <Check /> Usar esta versão
            </button>
            <div className="portrait-actions">
              <button
                type="button"
                onClick={() => {
                  setResult(undefined);
                  setPreview('');
                  setError('');
                }}
                disabled={!left}
              >
                Outro estilo
              </button>
              <a className="btn" download="poker-night.jpg" href={preview}>
                <Download /> Baixar
              </a>
            </div>
            <button type="button" className="plain" onClick={close}>
              Voltar sem alterar
            </button>
          </>
        ) : loading ? (
          <>
            <div className="portrait-loading">
              <img src={original} alt="Foto original" />
              <LoaderCircle />
            </div>
            <h3 role="status">Criando seu avatar…</h3>
            <p>Pode levar um minuto. Deixe esta janela aberta até a prévia aparecer.</p>
          </>
        ) : (
          <>
            <div className="portrait-source">
              <img src={original} alt="Foto original" />
              <div>
                <strong>{custom ? 'Sua ideia' : options[choice][0]}</strong>
                <p>
                  {custom ? 'Descreva a transformação, o cenário e os acessórios.' : options[choice][1]}
                </p>
              </div>
            </div>
            <div className="portrait-options">
              {portraitStyles.map((key) => {
                const [label, , Icon] = options[key];
                return (
                  <button
                    key={key}
                    type="button"
                    data-style={key}
                    aria-pressed={choice === key}
                    onClick={() => setChoice(key)}
                  >
                    <Icon />
                    {label}
                  </button>
                );
              })}
              <button type="button" aria-pressed={custom} onClick={() => setChoice('custom')}>
                <PencilLine /> Escrever minha ideia
              </button>
            </div>
            {custom && (
              <label>
                Como você quer aparecer?
                <textarea
                  maxLength={promptLimit}
                  value={prompt}
                  rows={3}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ex. Eu de astronauta, flutuando no espaço com um par de ases e cara de desespero."
                />
              </label>
            )}
            <small>
              Ao gerar, você envia a foto e a descrição à OpenAI. Use uma foto sua. Cada geração usa
              créditos do organizador.
            </small>
            {left ? (
              <button
                type="button"
                className="primary"
                disabled={custom && prompt.trim().length < 2}
                onClick={generate}
              >
                <Sparkles /> Gerar avatar{' '}
                <span>
                  · {left} {left === 1 ? 'restante' : 'restantes'}
                </span>
              </button>
            ) : (
              <p>Acabaram as gerações disponíveis nesta partida. Você pode usar sua foto normalmente.</p>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="red">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
