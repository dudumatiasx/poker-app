# GranSenzala Poker Night

App local para gerenciar seu home game de poker: timer de blinds, buy-ins, rebuys, add-ons e prize pool automático. 100% frontend (Vite + React + TypeScript + Tailwind), persiste tudo no `localStorage`.

## Rodando

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`.

Build de produção:

```bash
npm run build
npm run preview
```

## Recursos

- Timer grande e visível com iniciar / pausar / resetar
- Avançar ou voltar nível manualmente
- Destaque visual + som opcional quando o nível vira
- Modo tela cheia (botão no header) — ideal pra projetar
- Blinds: 17 níveis pré-configurados + BREAK, editáveis
- Jogadores pré-cadastrados com ações rápidas:
  - Rebuy R$25 (1.500 fichas) / R$50 (3.000 fichas)
  - Add-on R$50 (3.000 fichas)
  - Desfazer último rebuy
  - Eliminar / reativar
  - Editar nome, rebuys e flags manualmente
  - Adicionar / remover jogadores
- Prize pool calculado automaticamente
- Ranking visual por investimento (top 3 com selo 💰)
- Resumo consolidado (ativos, eliminados, rebuys, add-ons)
- Reset com dupla confirmação (confirm + digitar RESETAR)
- Tudo persistido em `localStorage` — recarregar mantém o estado

## Estrutura

```
src/
  App.tsx
  main.tsx
  index.css
  types.ts
  data/initial.ts         # jogadores, blinds e config iniciais
  hooks/useTournament.ts  # reducer + persistência + totais
  utils/format.ts
  utils/sound.ts          # beep do fim de nível (WebAudio)
  components/
    Header.tsx
    TimerPanel.tsx
    PrizePool.tsx
    Summary.tsx
    PlayerList.tsx
    PlayerCard.tsx
    BlindsEditor.tsx
    FullscreenTimer.tsx
    ChipsLegend.tsx
```

## Observações

- O timer roda via `setInterval` no cliente. Se você minimizar a aba, o browser pode desacelerar o tick — normal em apps locais. Para uma noite de poker rodando no laptop principal, funciona sem problemas.
- Para limpar o estado sem usar o botão, abra DevTools → Application → Local Storage → remova `gransenzala-poker-night-v1`.
