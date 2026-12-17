# GranSenzala · Poker Night

Gerenciador de torneios presenciais entre amigos. A sala começa vazia. Cada jogador usa o navegador do celular e pode estar em outra rede. O servidor mantém uma partida ativa por instalação, com até 100 jogadores e um histórico das partidas anteriores.

## Publicar na VPS com domínio

O `compose.yaml` sobe o app e o Caddy. Use esta configuração em uma VPS com Docker Compose e as portas TCP 80 e 443 disponíveis. Se a VPS já tem um proxy, consulte a alternativa abaixo.

1. Aponte o registro A do domínio para o IPv4 público da VPS. Use AAAA somente se a VPS também receber conexões por IPv6. Libere 80 e 443 no firewall.
2. Na pasta do projeto na VPS, crie um arquivo `.env` com base em `.env.example`. Use apenas o nome do domínio, sem protocolo ou barra. Defina uma senha exclusiva de 12 a 256 caracteres. O comando `openssl rand -hex 24` gera uma opção. Guarde a senha para entrar na área do organizador.
3. Suba os serviços.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=50 caddy app
```

O Caddy solicita o certificado e encaminha as requisições ao app pela rede interna. Abra o endereço HTTPS no navegador, use **Área do organizador** e entre com a senha do `.env`. O botão **Convidar** gera o QR e o link a partir do domínio aberto. Teste o convite em uma janela privada ou no 4G antes do torneio.

### Se a VPS já tem proxy reverso

Use apenas o serviço `app` e publique a porta exclusivamente em loopback. Um exemplo de arquivo adicional `proxy.yaml` é

```yaml
services:
  app:
    ports:
      - "127.0.0.1:3000:3000"
```

Preencha as duas variáveis do `.env`. Rode `docker compose -f compose.yaml -f proxy.yaml up -d --build app`. Configure o proxy existente para terminar HTTPS e encaminhar o domínio inteiro, inclusive `/api/room`, para `http://127.0.0.1:3000`. Preserve o cabeçalho Host original e sobrescreva X-Real-IP com o IP de origem. O Compose ativa TRUST_PROXY e cookies Secure. Mantenha a porta da aplicação inacessível pela internet.

## Noite de poker

1. Em **Configurações**, ajuste nome, valores e fichas. Os padrões são buy-in de R$ 50 com 3.000 fichas, dois rebuys de R$ 25 e R$ 50 e um único add-on de R$ 50 por jogador. Os preços são valores inteiros em reais. Alterar preços durante o jogo recalcula o histórico financeiro da partida.
2. Em **Blinds**, confira os 17 níveis e o intervalo. Salvar a estrutura reinicia o nível atual em pausa. **Ver premiação** permite escolher até dez posições e percentuais inteiros que somem 100%.
3. Compartilhe **Convidar**. Quem abrir o link já cai no cadastro. Na página inicial também é possível digitar o código da sala. Cada pessoa escolhe o próprio nome e aguarda aprovação. O organizador pode incluir quem estiver sem celular em **Adicionar**.
4. Inicie o relógio e use **Modo TV** na tela grande. Se preferir, abra o painel em outro aparelho para aprovar pedidos. A atualização acontece a cada 1,5 segundo com a aba visível. O relógio usa o prazo registrado no servidor, inclusive depois de suspender a tela.
5. Aprove entradas e pedidos de fichas ao entregar as fichas. Pedidos pendentes ficam fora da premiação. **Receber** registra a quitação do saldo do jogador. Um novo rebuy gera um novo saldo. O dinheiro é acertado fora do app. Para corrigir lançamentos ou eliminar e reativar jogadores, use o menu de três pontos. Excluir o cadastro também retira os valores do total.
6. Feche inscrições, rebuys ou add-ons nas configurações quando quiser. O bloqueio cancela pedidos pendentes daquela categoria. O intervalo não altera essas opções automaticamente.
7. Para trocar de celular, abra o convite e use **Já estou inscrito** com o mesmo nome. Compare os quatro dígitos na tela do jogador com o pedido antes de autorizar. A aprovação transfere o acesso e preserva a conta.
8. Elimine os jogadores na ordem de saída para obter a classificação. Com um único ativo, **Encerrar torneio** registra o campeão. Se houver mais prêmios do que inscritos, o app avisa antes de atribuir a parcela das vagas vazias ao primeiro lugar. É possível reabrir o torneio ou acertar pagamentos depois de encerrar.
9. Exporte o CSV e use **Novo torneio** para arquivar a partida e gerar outro código. Os arquivos e os registros ficam em **Histórico**.

Cada navegador guarda um cookie de acesso do jogador por até 30 dias. A sessão do organizador dura até 24 horas ou até o processo reiniciar. Se também jogar, o organizador pode abrir o convite no próprio celular. O endereço `/?organizar` leva de volta ao painel. Somente o organizador vê os pagamentos dos demais e o histórico administrativo.

## Dados e manutenção

O app usa um único processo Node.js e grava o estado completo no arquivo `/data/room.json` do volume Docker `poker`. A escrita usa um arquivo temporário e troca atômica. Mantenha uma réplica e preserve o volume nas atualizações. Não use `docker compose down -v` se precisar manter os dados.

Para guardar uma cópia, execute na pasta do projeto e transfira o backup para um local privado. O arquivo contém nomes, registros e dados de sessão.

```bash
mkdir -p data
docker compose cp app:/data/room.json "data/room-$(date +%F-%H%M%S).json"
```

Para restaurar, pare o app, guarde outra cópia do estado atual e substitua `room.json` no volume com permissão de escrita para o usuário `node`. Suba o app novamente. Para atualizar o código, rode `docker compose up -d --build` no mesmo diretório.

Se a versão antiga estiver salva no mesmo navegador e origem, **Configurações → Importar partida antiga** arquiva a sala atual e importa a partida pausada. O armazenamento de localhost não é transferido automaticamente para outro domínio.

## Desenvolvimento e testes

Use Node.js 22 e npm. As fontes e a imagem da mesa fazem parte do build.

```bash
npm ci
npm run dev
```

Abra `http://localhost:5173`. Em desenvolvimento e preview, o acesso administrativo sem senha funciona apenas pelo loopback se ADMIN_PASSWORD estiver ausente. O Vite usa a mesma API com dados separados em `~/.gransenzala/dev`. Use o servidor de produção na VPS.

```bash
npm test
npm run build
npx playwright install chromium
npm run e2e
```

O teste de navegador abre três sessões independentes em um servidor de produção temporário. Para executar sem Docker, use `npm run build` e depois `npm start` com ADMIN_PASSWORD no ambiente. O servidor usa 127.0.0.1, porta 3000 e `~/.gransenzala/poker` por padrão. HOST, PORT e DATA_DIR permitem ajustar esses valores. Ative SECURE_COOKIE=1 atrás de HTTPS e TRUST_PROXY=1 somente se o proxy controlar X-Real-IP.
