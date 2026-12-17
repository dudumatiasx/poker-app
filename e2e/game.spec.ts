import { test, expect } from '@playwright/test';

test('mesa pública, inscrição, compra e encerramento em sessões independentes', async ({
  page: host,
  browser,
  baseURL,
}) => {
  const player = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const other = await browser.newPage({ baseURL, viewport: { width: 360, height: 740 } });
  const errors: string[] = [];
  for (const p of [host, player, other]) p.on('pageerror', (e) => errors.push(e.message));
  await host.goto('/');
  await host.getByText('Área do organizador').click();
  await host.getByLabel('Senha do organizador').fill('testes-da-mesa');
  await host.getByText('Acessar painel').click();
  await expect(host.getByText('A mesa está vazia')).toBeVisible();
  await host.getByText('Convidar').click();
  const url = await host.getByLabel('Link da sala').inputValue();
  const code = new URL(url).searchParams.get('sala')!;
  await host.getByLabel('Fechar').click();
  await player.goto(url);
  await player.getByPlaceholder('Seu nome ou apelido').fill('Maria');
  await player.getByText('Solicitar inscrição').click();
  await expect(player.getByText(/sua inscrição está em análise/)).toBeVisible();
  await host.getByText('Aprovar').click();
  await expect(player.getByText('Pedir rebuy ou add-on')).toBeVisible();
  await other.goto('/');
  await other.getByLabel('Código da sala').fill(code.toLowerCase());
  await other.getByText('Entrar na sala').click();
  await other.getByPlaceholder('Seu nome ou apelido').fill('Leo');
  await other.getByText('Solicitar inscrição').click();
  await host.getByText('Aprovar').click();
  await expect(other.getByText('Pedir rebuy ou add-on')).toBeVisible();
  await player.reload();
  await player.getByText('Pedir rebuy ou add-on').click();
  await player.locator('.purchase').first().click();
  await expect(player.getByText('Aguardando aprovação')).toBeVisible();
  await expect(host.locator('.pool-top h2')).toHaveText('R$ 100,00');
  await host.getByText('Aprovar').click();
  await expect(other.locator('.pool-top h2')).toHaveText('R$ 125,00');
  await expect(player.locator('.notice')).toContainText('aprovado');
  await host.getByText('Iniciar', { exact: true }).click();
  await expect(player.locator('.digits')).toContainText('19:');
  await host.getByText('Pausar', { exact: true }).click();
  await host.getByLabel('Gerenciar Leo').click();
  await host.getByText('Eliminar jogador').click();
  await expect(other.getByText('Pedir rebuy ou add-on')).toHaveCount(0);
  for (const p of [host, player, other]) {
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  host.on('dialog', (d) => d.accept());
  await host.getByText(/Receber R.*75/).click();
  await expect(player.locator('.my-seat .lines div').last()).toContainText('R$ 0,00');
  await host.getByText('Modo TV').click();
  await expect(host.locator('.tv .digits')).toBeVisible();
  await host.getByText('Sair do modo TV').click();

  // Simula a perda do cookie no segundo celular sem refazer o buy-in.
  await other.context().clearCookies();
  await other.goto(url);
  await other.getByText('Já estou inscrito').click();
  await other.getByPlaceholder('Seu nome ou apelido').fill('Leo');
  await other.getByText('Reconectar celular').click();
  await expect(host.getByText(/Transferir celular/)).toBeVisible();
  await host.getByText('Aprovar').click();
  await expect(other.locator('.my-seat')).toContainText('Eliminado');
  await expect(host.locator('.pool-top h2')).toHaveText('R$ 125,00');
  await host.getByLabel('Configurações').click();
  await host.getByText('Encerrar torneio').click();
  await expect(player.locator('.pool')).toContainText('Campeão · Maria');
  await host.getByLabel('Configurações').click();
  await host.getByText('Novo torneio').click();
  await host.getByText('Criar sala').click();
  await expect(host.getByText('A mesa está vazia')).toBeVisible();
  await expect(player.getByText('Entrar na sala')).toBeVisible();
  await host.getByText('Histórico', { exact: true }).click();
  await expect(host.getByText('Torneios anteriores')).toBeVisible();
  expect(errors).toEqual([]);
});
