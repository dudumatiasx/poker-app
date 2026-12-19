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

1. Na **Mesa**, toque em **Buy-in** para editar nome, preços e fichas. Escolha um atalho ou digite o valor com até duas casas decimais, por exemplo 37,50. A entrada padrão é R$ 50 com 5.000 pontos. Se já houver inscrições, confira a prévia da premiação. Alterar os valores recalcula todos os lançamentos e mantém os pagamentos recebidos. Em **Ver premiação**, defina até dez posições com percentuais inteiros que somem 100%.
2. Em **Blinds → Montar blinds**, escolha Resenha, Turbo, Clássico ou Longo e ajuste o small blind inicial, a quantidade de níveis, os minutos por nível e as pausas. Use 0 na frequência para jogar sem pausas. Confira o tempo total e a prévia. Aplicar o modelo volta ao primeiro nível em pausa. Para preservar sua estrutura, use **Editar níveis**. Você pode reordenar as etapas ou aplicar uma duração a todos os níveis sem mexer nas pausas. Editar níveis futuros preserva o relógio atual. Mudar a duração do nível atual reinicia esse nível em pausa.
3. Compartilhe **Convidar**. O jogador abre o link ou digita o código, escolhe o nome e, se quiser, adiciona uma foto. O cadastro salva uma miniatura quadrada. Com as inscrições abertas, **Entrar no torneio** inclui o jogador e o buy-in imediatamente, sem aprovação. A foto fica visível aos participantes. Toque na câmera ao lado do seu nome para trocar ou remover a foto. As fotos ficam na partida atual e são descartadas ao criar outra sala. O organizador pode incluir quem estiver sem celular em **Adicionar**.
4. Inicie o relógio e use **Modo TV** na tela grande. Se preferir, abra o painel em outro aparelho para aprovar pedidos. A atualização acontece a cada 1,5 segundo com a aba visível. O relógio usa o prazo registrado no servidor, inclusive depois de suspender a tela.
5. Aprove os pedidos de rebuy e add-on ao entregar as fichas. Pedidos pendentes ficam fora da premiação. **Receber** registra a quitação do saldo do jogador. Um novo rebuy gera um novo saldo. O dinheiro é acertado fora do app. Para corrigir lançamentos ou eliminar e reativar jogadores, use o menu de três pontos. Excluir o cadastro também retira os valores do total.
6. Feche inscrições, rebuys ou add-ons nas configurações quando quiser. O bloqueio cancela pedidos pendentes daquela categoria. O intervalo não altera essas opções automaticamente.
7. Para trocar de celular, abra o convite e use **Já estou inscrito** com o mesmo nome. Compare os quatro dígitos na tela do jogador com o pedido antes de autorizar. A aprovação transfere o acesso e preserva a conta.
8. Elimine os jogadores na ordem de saída para obter a classificação. Com um único ativo, **Encerrar torneio** registra o campeão. Se houver mais prêmios do que inscritos, o app avisa antes de atribuir a parcela das vagas vazias ao primeiro lugar. É possível reabrir o torneio ou acertar pagamentos depois de encerrar.
9. Exporte o CSV e use **Novo torneio** para arquivar a partida e gerar outro código. Os arquivos e os registros ficam em **Histórico**.

### Sorteio de mesas

Use um único convite para todo mundo. Com 10 ou mais jogadores em jogo, toque em **Sortear mesas** no painel ou na TV do organizador. Dá para sortear de novo em **Ver mesas** até a primeira partida do relógio. Se iniciar sem sortear, o servidor faz a distribuição automaticamente. Com até nove pessoas desde o início o app continua como antes.

- Cada mesa comporta até nove. São 6 + 6 com 12, 7 + 6 com 13 e 7 + 6 + 6 com 19. Marquem o lugar 1 em cada mesa e contem em sentido horário. Cada celular mostra a mesa e o lugar do jogador.
- Depois de uma entrada ou eliminação, o app mantém os lugares existentes e sorteia transferências quando a diferença passa de um. Terminem a mão antes de trocar de lugar. Em **Histórico** o organizador pode conferir as trocas. Reativar o último eliminado antes de alterar a lista restaura os lugares anteriores.
- Com nove restantes, todos vão para a **Mesa 1**. Quem já estava nela mantém seu lugar. Se não quiserem novas entradas, fechem as inscrições em **Configurações**. Uma nova entrada que leve o total a dez reabre a segunda mesa.
- Cada TV alterna o placar entre as mesas e a lista de eliminados a cada oito segundos. Para fixar uma mesa ou ver a classificação geral, use o seletor da TV. O botão **Lugares** abre a distribuição completa. As reações com a mesa de origem aparecem em todas as TVs com a zoeira ligada. O relógio, os pedidos, o Pix e a premiação são do torneio inteiro.

A TV mostra o total do torneio e de cada mesa. Cada entrada, rebuy aprovado e add-on soma os pontos entregues. As fichas de um eliminado continuam na mesa. Após uma transferência, **≈** indica uma estimativa pelas compras do jogador. O app não acompanha as apostas. Em **Fichas → Conferir mesas**, informe os totais contados. A soma deve bater com o total emitido.

### Fichas, reserva e ritmo

Antes de iniciar o relógio, abra **Fichas → Montar torneio**. Escolha **Resenha**, informe quantos jogadores espera e ajuste as quantidades totais de rebuys e add-ons. O app sugere 100 big blinds por entrada, recalcula as cores a partir do primeiro small blind e dimensiona os níveis para chegar perto de 12 BB por finalista se todas as compras previstas acontecerem. Vocês podem mudar o número e a duração dos níveis. A previsão não limita pedidos nem garante um horário de encerramento. Aplicar altera as fichas de todos os inscritos, preservando os preços em reais. Uma sala já salva mantém a estrutura até o organizador alterá-la.

Com 12 pessoas, o modelo prevê 18 níveis de 15 minutos, duas pausas de 10 minutos e blinds iniciais de 25/50. São 4h50 de programação. O kit sugerido tem 100 peças de cada cor.

| Pacote | Branca 25 | Verde 100 | Vermelha 500 | Azul 1.000 | Preta 5.000 | Pontos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Entrada | 8 | 8 | 4 | 2 | 0 | 5.000 |
| Rebuy 1 | 0 | 0 | 1 | 2 | 0 | 2.500 |
| Rebuy 2 ou add-on | 0 | 0 | 0 | 0 | 1 | 5.000 |

- Com 12 entradas, 24 rebuys menores, 36 completos e 12 add-ons, são 360.000 pontos em 384 peças antes das trocas. Sobram 116 peças. Em **Ajustar kit**, personalize o estoque, as previsões e os valores. Cada valor precisa ser múltiplo do anterior.
- Em **Fichas**, confira a distribuição por pacote, o banco, o stack médio em BB e o troco para os dois blinds. O estoque é uma projeção pelas compras confirmadas. Se fizerem troco de outra forma, usem **Registrar troca ou conferir peças**. O app exige a conservação dos pontos. Não arredondem por jogador.
- Entre mãos, troquem fichas menores por maiores. A TV e o painel avisam quando uma cor pode sair, olhando todos os blinds seguintes e as compras ainda abertas. Com o modelo sugerido, retirem as brancas no primeiro intervalo. Para conseguir as 24 verdes necessárias, troquem antes 20 verdes de pilhas grandes por quatro vermelhas. Retirem as verdes no nível 11. Na segunda pausa, as vermelhas podem sair se os rebuys de 2.500 já estiverem fechados. O organizador decide quando encerrar as compras.
- Para sobras, o app explica o sorteio de fichas, seguindo a [regra 26 da Poker TDA](https://www.pokertda.com/view-poker-tda-rules/) e a [explicação da PokerStars](https://www.pokerstars.pt/poker/learn/strategies/chip-race/). Se a proteção de um jogador com a última ficha exigiria emitir pontos extras, mantenham as sobras como troco até formar grupos exatos.

### Pix do torneio

Cadastre uma chave opcional em **Novo torneio** ou em **Configurações → Pix do torneio**. Ali você também pode alterar ou remover a chave. Quem tiver o link ou o código pode vê-la durante a inscrição. A chave não passa automaticamente para o próximo torneio.

**Copiar chave Pix** copia somente a chave. O jogador informa o valor no app do banco. Durante um pedido de rebuy ou add-on, o cartão mostra o valor do pedido. Após a aprovação, mostra o saldo total em aberto. O app não verifica o titular nem consulta o banco. Use **Receber** para registrar a quitação.

### Personalizar a foto com IA

Escolha uma foto no cadastro ou toque na câmera do seu perfil. Em **Personalizar com IA**, escolha um dos seis estilos ou escreva sua ideia em até 350 caracteres. Confira a comparação, baixe a imagem se quiser e toque em **Usar esta versão**. Só ao entrar no torneio ou salvar o perfil a foto muda na mesa. **Voltar à original** desfaz a escolha antes da confirmação.

O servidor lê `OPENAI_KEY` no ambiente do serviço. Para desenvolvimento, salve a chave no `.env` e reinicie o servidor. Em produção, configure a variável no Dokploy. Sem a chave o cadastro normal continua disponível. A API de edição usa `gpt-image-2.6-flare`. Ao tocar em **Gerar avatar**, o app envia à OpenAI a descrição e um recorte quadrado de até 640 px, ou a miniatura atual do próprio perfil. O resultado completo e o texto não são gravados no banco da mesa. A foto confirmada fica com 160 × 160 px.

O organizador pode desligar **Avatares com IA** nas configurações. A opção começa ligada quando a chave está presente e respeita a escolha do organizador nos torneios seguintes. Cada partida permite até 3 imagens por sessão do navegador e 30 no total. As prévias geradas contam mesmo se descartadas ou se o jogador fechar a janela durante a geração. O provedor pode cobrar por uma geração interrompida. O servidor permite até três pedidos simultâneos e mantém as contagens no volume da sala.

### Modo TV

O placar mostra fotos, rebuys, add-on, posição de saída e o total investido de cada pessoa. Valores a receber ficam no painel do organizador. A lista troca de página a cada oito segundos se faltar espaço. As setas pausam o rodízio. Use o botão entre elas para retomar.

- Abra a TV com a conta do organizador para ajustar o tempo em um minuto, atender pedidos ou selecionar um jogador para lançar fichas, eliminar ou reativar. Se a tela ficar ao alcance dos convidados, use uma sessão de jogador para ter um placar sem comandos de organização.
- Ao eliminar, selecione quem levou as fichas para contar um KO. O campo é opcional. Reativar o jogador desfaz esse KO. A TV destaca quem mais eliminou, quem mais fez rebuys e o duelo final.
- **Zoeira** ativa as cenas da abertura, rebuys, add-ons, intervalo, retorno, bolha, eliminações, top 3, duelo e pódio. Há palavrões. O relógio continua rodando. Durante uma queda, use **Desfazer** para reativar o jogador ou **Pular** para cortar a cena. O pódio aparece ao encerrar com um único jogador ativo.
- Quando falta uma eliminação para entrar na premiação, a TV mostra a bolha. Se as inscrições continuarem abertas, o aviso indica isso. Feche as inscrições antes da queda decisiva para anunciar o estouro da bolha. Se a queda formar o Top 3 ou o duelo, os dois anúncios aparecem na mesma cena.
- Na transição de várias mesas para a mesa final, os nove lugares aparecem com os nomes e o total de fichas. Com **Zoeira** ligada, a TV também solta confetes e toca a vinheta. O fim dos rebuys durante a partida tem um aviso curto.
- A TV conta separadamente os rebuys de cada jogador. Os dois valores de rebuy contam uma vez por compra aprovada ou lançada pelo organizador. O add-on tem cena própria. No primeiro rebuy, uma nota se rasga e revela a foto. No segundo, as notas voam. No terceiro, o limite estoura. Do quarto em diante, chove dinheiro com uma coroa e o contador segue subindo. A faixa mostra o total investido pelo jogador, incluindo buy-in e add-on.
- Para ver os quatro efeitos com as falas gravadas, acesse **Modo TV → Som e efeitos → Testar rebuys**. Para as onze reações, incluindo **SE FUDEU, IRMÃO!** e **KKKKKK!**, use **Testar reações**. As prévias são locais e não alteram o torneio.
- Em **Som e efeitos**, ajuste vinhetas e vozes ou faça uma prévia com nomes fictícios, sem cobrar créditos. O alto-falante controla o som geral. A TV tenta manter a tela acordada. As fichas e cartas em 3D usam WebGL 2. As bolhas e os confetes funcionam também sem WebGL. O app respeita a preferência de reduzir movimento.
- No celular, use **Reagir na TV**. Cada reação aparece no centro da tela com fundo transparente. A TV junta reações iguais num coro com fotos, mesa de origem e multiplicador. Durante uma cena do torneio, até duas reações diferentes aguardam a vez. O botão que você tocou marca o tempo até poder reagir novamente. Cada jogador pode reagir uma vez a cada cinco segundos, mesmo após cair. O all-in é uma reação exclusiva de quem ainda joga. Nenhuma reação altera apostas, pagamentos ou histórico.
- Abra uma TV com a zoeira ligada para receber reações. O organizador pode bloqueá-las para todos em **Som e efeitos**. O proxy deve encaminhar `/api/reactions` sem acumular a resposta do fluxo de eventos (SSE).

### Narração com ElevenLabs

Os clipes prontos e a música fazem parte do app. Para narrar apelidos em tempo real, configure `ELEVENLABS_KEY` nas variáveis de ambiente do serviço no Dokploy e faça o deploy. Em desenvolvimento, use o arquivo `.env` e reinicie o servidor. Nunca use o prefixo `VITE_` na chave. Para escolher outra voz compatível com Eleven v4, configure `ELEVENLABS_VOICE_ID`.

Com chave configurada, a TV do organizador usa os primeiros nomes ou apelidos em eliminações, rebuys, top 3, duelo e vitória. O servidor envia apenas a fala com esses nomes e as instruções de interpretação à ElevenLabs. A opção **Narrar apelidos com ElevenLabs V4** desativa ou ativa esse uso no navegador. O servidor mantém as últimas 100 falas em memória e limita novas gerações a 12 por minuto e 100 por hora. Sem chave, em caso de falha ou numa TV de jogador, o app usa as gravações prontas. O login do plugin no Codex é independente da chave do serviço.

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
