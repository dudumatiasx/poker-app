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

1. Na **Mesa**, toque em **Buy-in** para editar nome, preços e fichas. Escolha um atalho ou digite o valor com até duas casas decimais, por exemplo 37,50. A entrada padrão é R$ 50 com 3.000 fichas. Se já houver inscrições, confira a prévia da premiação. Alterar os valores recalcula todos os lançamentos e mantém os pagamentos recebidos. Em **Ver premiação**, defina até dez posições com percentuais inteiros que somem 100%.
2. Em **Blinds → Montar blinds**, escolha Turbo, Clássico ou Longo e ajuste o small blind inicial, a quantidade de níveis, os minutos por nível e as pausas. Use 0 na frequência para jogar sem pausas. Confira o tempo total e a prévia. Aplicar o modelo volta ao primeiro nível em pausa. Para preservar sua estrutura, use **Editar níveis**. Você pode reordenar as etapas ou aplicar uma duração a todos os níveis sem mexer nas pausas. Editar níveis futuros preserva o relógio atual. Mudar a duração do nível atual reinicia esse nível em pausa.
3. Compartilhe **Convidar**. O jogador abre o link ou digita o código, escolhe o nome e, se quiser, adiciona uma foto. O celular envia só uma miniatura quadrada. Com as inscrições abertas, **Entrar no torneio** inclui o jogador e o buy-in imediatamente, sem aprovação. A foto fica visível aos participantes. Toque na câmera ao lado do seu nome para trocar ou remover a foto. As fotos ficam na partida atual e são descartadas ao criar outra sala. O organizador pode incluir quem estiver sem celular em **Adicionar**.
4. Inicie o relógio e use **Modo TV** na tela grande. Se preferir, abra o painel em outro aparelho para aprovar pedidos. A atualização acontece a cada 1,5 segundo com a aba visível. O relógio usa o prazo registrado no servidor, inclusive depois de suspender a tela.
5. Aprove os pedidos de rebuy e add-on ao entregar as fichas. Pedidos pendentes ficam fora da premiação. **Receber** registra a quitação do saldo do jogador. Um novo rebuy gera um novo saldo. O dinheiro é acertado fora do app. Para corrigir lançamentos ou eliminar e reativar jogadores, use o menu de três pontos. Excluir o cadastro também retira os valores do total.
6. Feche inscrições, rebuys ou add-ons nas configurações quando quiser. O bloqueio cancela pedidos pendentes daquela categoria. O intervalo não altera essas opções automaticamente.
7. Para trocar de celular, abra o convite e use **Já estou inscrito** com o mesmo nome. Compare os quatro dígitos na tela do jogador com o pedido antes de autorizar. A aprovação transfere o acesso e preserva a conta.
8. Elimine os jogadores na ordem de saída para obter a classificação. Com um único ativo, **Encerrar torneio** registra o campeão. Se houver mais prêmios do que inscritos, o app avisa antes de atribuir a parcela das vagas vazias ao primeiro lugar. É possível reabrir o torneio ou acertar pagamentos depois de encerrar.
9. Exporte o CSV e use **Novo torneio** para arquivar a partida e gerar outro código. Os arquivos e os registros ficam em **Histórico**.

### Modo TV

O placar mostra fotos, rebuys, add-on, posição de saída e o total investido de cada pessoa. Valores a receber ficam no painel do organizador. A lista troca de página a cada oito segundos se faltar espaço. As setas pausam o rodízio. Use o botão entre elas para retomar.

- Abra a TV com a conta do organizador para ajustar o tempo em um minuto, atender pedidos ou selecionar um jogador para lançar fichas, eliminar ou reativar. Se a tela ficar ao alcance dos convidados, use uma sessão de jogador para ter um placar sem comandos de organização.
- Ao eliminar, selecione quem levou as fichas para contar um KO. O campo é opcional. Reativar o jogador desfaz esse KO. A TV destaca quem mais eliminou, quem mais fez rebuys e o duelo final.
- **Zoeira** liga as piadas, a carta de eliminação e a risada neste navegador. O botão de som controla o áudio separadamente. O relógio segue rodando durante as animações. O organizador pode usar **Desfazer** nos cinco segundos da carta ou reativar o jogador pela lista depois.
- Com apenas um jogador restante, confirme **Encerrar torneio** para exibir a foto do campeão e o prêmio. O navegador tenta manter a tela acordada enquanto o modo TV estiver aberto.


Cada navegador guarda um cookie de acesso do jogador por até 30 dias. A sessão do organizador dura até 24 horas ou até o processo reiniciar. Se também jogar, o organizador pode abrir o convite no próprio celular. O endereço `/?organizar` leva de volta ao painel. Somente o organizador vê os pagamentos dos demais e o histórico administrativo.

## Dados e manutenção

O app usa um único processo Node.js e grava o estado completo no arquivo `/data/room.json` do volume Docker `poker`. A escrita usa um arquivo temporário e troca atômica. Mantenha uma réplica e preserve o volume nas atualizações. Não use `docker compose down -v` se precisar manter os dados.

Para guardar uma cópia, execute na pasta do projeto e transfira o backup para um local privado. O arquivo contém nomes, fotos da partida atual, registros e dados de sessão.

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
