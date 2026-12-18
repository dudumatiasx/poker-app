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
  const pix = '4b406421-25a8-46a2-ae16-0f482e381b75';
  await host.getByLabel('Configurações').click();
  await host.getByText('Pix do torneio · Cadastrar').click();
  await host.getByLabel('Chave Pix do torneio').fill(pix);
  await host.getByText('Salvar chave Pix').click();
  await player.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await player.goto(url);
  const card = player.locator('.my-seat > .pix-card');
  await expect(player.locator('.pix-card')).toContainText('R$ 50,00');
  await player.getByText('Copiar chave Pix').click();
  await expect(player.getByText('Chave copiada!')).toBeVisible();
  expect(await player.evaluate(() => navigator.clipboard.readText())).toBe(pix);
  await player.screenshot({ path: 'playwright-report/pix-entrada.png', fullPage: true });
  await player.getByPlaceholder('Seu nome ou apelido').fill('Maria');
  await player.getByText('Entrar no torneio').click();
  await expect(host.locator('.pool-top h2')).toHaveText('R$ 50,00');
  await expect(host.getByText('Aprovar')).toHaveCount(0);
  await expect(player.getByText('Pedir rebuy ou add-on')).toBeVisible();
  await other.goto('/');
  await other.getByLabel('Código da sala').fill(code.toLowerCase());
  await other.getByText('Entrar na sala').click();
  await other.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await other.getByText('Copiar chave Pix').click();
  await expect(other.getByText(/copiar manualmente/)).toBeVisible();
  expect(await other.evaluate(() => window.getSelection()?.toString())).toBe(pix);
  await other.getByPlaceholder('Seu nome ou apelido').fill('Leo');
  await other.getByText('Entrar no torneio').click();
  await expect(host.locator('.pool-top h2')).toHaveText('R$ 100,00');
  await expect(other.getByText('Pedir rebuy ou add-on')).toBeVisible();
  await player.reload();
  await player.getByText('Pedir rebuy ou add-on').click();
  await expect(player.locator('dialog .pix-key')).toHaveText(pix);
  await player.locator('.purchase').first().click();
  await expect(card).toContainText('R$ 25,00');
  await player.screenshot({ path: 'playwright-report/pix-pedido.png' });
  await expect(player.getByText('Aguardando aprovação')).toBeVisible();
  await expect(host.locator('.pool-top h2')).toHaveText('R$ 100,00');
  await host.getByText('Modo TV').click();
  const tv = host.locator('dialog.tv');
  await Promise.all([player, other].map((p) => p.getByRole('button', { name: 'Chama o VAR!' }).click()));
  await expect(tv.locator('.chorus')).toContainText('×2');
  await expect(tv.locator('.chorus')).toContainText('Maria + Leo');
  await expect(player.getByText('Paga pra ver!')).toBeDisabled();
  await tv.getByText('Pedidos (1)').click();
  await tv.getByText('Aprovar').click();
  await expect(tv.locator('.tv-flash')).toContainText('Rebuy');
  await expect(tv.getByLabel('Gerenciar Maria')).toContainText('R$ 75,00');
  await tv.getByLabel('Adicionar um minuto').click();
  await expect(tv.locator('.digits')).toHaveText('21:00');
  await tv.getByLabel('Tirar um minuto').click();
  await expect(tv.locator('.digits')).toHaveText('20:00');
  await tv.getByLabel('Sair do modo TV').click();
  await expect(other.locator('.pool-top h2')).toHaveText('R$ 125,00');
  await expect(player.locator('.notice')).toContainText('aprovado');
  await expect(card).toContainText('R$ 75,00');
  await host.getByText('Iniciar', { exact: true }).click();
  await expect(player.locator('.digits')).toContainText('19:');
  await host.getByText('Pausar', { exact: true }).click();
  await host.getByText('Modo TV').click();
  await tv.getByLabel('Som e efeitos').click();
  await tv.locator('.scene-menu').getByText('Top 3').click();
  await expect(tv.locator('.show-lineup .avatar')).toHaveCount(3);
  await tv.getByText('Pular').click();
  await tv.getByLabel('Gerenciar Leo').click();
  await tv.getByLabel(/Quem eliminou/).selectOption({ label: 'Maria' });
  await tv.getByText('Eliminar jogador').click();
  await expect(tv.locator('.tv-out')).toContainText('Maria levou as fichas');
  await expect(tv.locator('.tv-out h2')).toContainText('Se fodeu!');
  await expect(tv.getByLabel('Gerenciar Maria')).toContainText('1 KO');
  await tv.getByText('Desfazer').click();
  await expect(tv.getByLabel('Gerenciar Maria')).not.toContainText('KO');
  await tv.getByText('Zoeira').click();
  await tv.getByLabel('Gerenciar Leo').click();
  await tv.getByText('Eliminar jogador').click();
  await expect(tv.getByLabel('Gerenciar Leo')).toContainText('2º · Eliminado');
  await expect(tv.locator('.tv-out')).toHaveCount(0);
  await tv.getByLabel('Sair do modo TV').click();
  await expect(other.getByText('Pedir rebuy ou add-on')).toHaveCount(0);
  for (const p of [host, player, other]) {
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  host.on('dialog', (d) => d.accept());
  await host.getByText(/Receber R.*75/).click();
  await expect(player.locator('.my-seat .lines div').last()).toContainText('R$ 0,00');
  await expect(card).toHaveCount(0);
  await player.getByText('Pedir rebuy ou add-on').click();
  await player.locator('.purchase').last().click();
  await expect(card).toContainText('Add-on');
  await expect(card).toContainText('R$ 50,00');
  await player.getByText('Cancelar pedido').click();
  await expect(card).toHaveCount(0);
  await host.getByLabel('Configurações').click();
  await host.getByText('Pix do torneio · Editar').click();
  await host.getByText('Remover chave Pix').click();
  await host.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(other.locator('.pix-card')).toHaveCount(0);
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
  await host.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(other.locator('.my-seat')).toContainText('Eliminado');
  await expect(host.locator('.pool-top h2')).toHaveText('R$ 125,00');
  await host.getByText('Modo TV').click();
  await expect(tv.getByText('Zoeira')).toHaveAttribute('aria-pressed', 'false');
  await tv.getByText('Encerrar torneio').click();
  await tv.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(tv.locator('.tv-result')).toContainText('Maria');
  await expect(tv.locator('.tv-invite')).toHaveCount(0);
  await tv.getByLabel('Sair do modo TV').click();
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

test('fotos, preços e geração de blinds pelo celular', async ({
  page: host,
  browser,
  baseURL,
}, info) => {
  const player = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 800 },
    isMobile: true,
  });
  const guest = await browser.newPage({ baseURL });
  host.on('dialog', (d) => d.accept());
  await host.setViewportSize({ width: 375, height: 812 });
  await host.goto('/?organizar');
  await host.getByLabel('Senha do organizador').fill('testes-da-mesa');
  await host.getByText('Acessar painel').click();
  await host.locator('.setup-strip button').first().click();
  await host.getByLabel('Buy-in (R$)').fill('37,51');
  await host.getByLabel('Fichas iniciais').fill('4500');
  await host.screenshot({ path: info.outputPath('prices.png') });
  await host.getByText('Salvar alterações').click();
  await expect(host.locator('.setup-strip')).toContainText('37,51');
  await host.getByText('Convidar').click();
  const link = await host.getByLabel('Link da sala').inputValue();
  await host.getByLabel('Fechar').click();
  await player.goto(link);
  await expect(player.getByText(/Buy-in de/)).toContainText('4.500');
  await player.getByPlaceholder('Seu nome ou apelido').fill('Bia');
  await player.getByLabel('Escolher foto').setInputFiles('public/apple-touch-icon.png');
  await expect(player.getByAltText('Prévia da foto')).toBeVisible();
  const edits: Array<{ source: string; style?: string; prompt?: string }> = [];
  await player.route('**/api/avatar/edit', async (route) => {
    edits.push(route.request().postDataJSON());
    await route.fulfill({ path: 'public/poker-night.jpg', contentType: 'image/jpeg' });
  });
  const original = await player.getByAltText('Prévia da foto').getAttribute('src');
  await player.getByText('Personalizar com IA').click();
  await player.getByRole('button', { name: 'Blefe ruim' }).click();
  await player.getByText('Gerar avatar').click();
  await expect(player.getByAltText('Prévia gerada com IA')).toBeVisible();
  expect(edits[0].style).toBe('bluff');
  expect(edits[0].source).toMatch(/^data:image\/jpeg/);
  await player.getByText('Usar esta versão').click();
  await expect(player.getByAltText('Prévia da foto')).not.toHaveAttribute('src', original!);
  await player.getByText('Voltar à original').click();
  await expect(player.getByAltText('Prévia da foto')).toHaveAttribute('src', original!);
  await player.screenshot({ path: info.outputPath('join.png'), fullPage: true });
  await player.getByText('Entrar no torneio').click();
  const preview = host.getByAltText('Foto de Bia');
  await expect(preview).toHaveJSProperty('naturalWidth', 160);
  const path = (await preview.getAttribute('src'))!;
  await guest.goto(link);
  expect((await guest.request.get(path)).status()).toBe(404);
  await expect(host.getByText('Aprovar')).toHaveCount(0);
  await expect(player.locator('.my-seat img')).toHaveJSProperty('naturalWidth', 160);
  await player.reload();
  await expect(player.locator('.my-seat img')).toHaveJSProperty('naturalWidth', 160);
  await player.getByText('Modo TV').click();
  const tv = player.locator('dialog.tv');
  await expect(tv.getByAltText('Foto de Bia')).toHaveJSProperty('naturalWidth', 160);
  await expect(tv.locator('.tv-player')).toContainText('R$ 37,51');
  await expect(tv.locator('button.tv-player, .controls')).toHaveCount(0);
  await tv.getByLabel('Sair do modo TV').click();
  await player.getByLabel('Editar foto de perfil').click();
  await player.getByText('Personalizar com IA').click();
  await player.getByText('Escrever minha ideia').click();
  await expect(player.getByText('Gerar avatar')).toBeDisabled();
  await player.getByLabel('Como você quer aparecer?').fill('Com chapéu de cowboy');
  await player.getByText('Gerar avatar').click();
  await player.getByText('Usar esta versão').click();
  expect(edits[1].source).toBe('current');
  expect(edits[1].prompt).toBe('Com chapéu de cowboy');
  await expect(preview).toHaveAttribute('src', path);
  await expect(player.getByText('Salvar foto')).toBeEnabled();
  await player.getByText('Salvar foto').click();
  await expect(preview).not.toHaveAttribute('src', path);
  await host.screenshot({ path: info.outputPath('mesa.png'), fullPage: true });
  await player.getByLabel('Editar foto de perfil').click();
  await player.getByLabel('Remover foto').click();
  await player.getByText('Confirmar remoção').click();
  await expect(preview).toHaveCount(0);
  await host.getByRole('button', { name: 'Blinds', exact: true }).click();
  await host.getByText('Montar blinds').click();
  await host.getByText('Turbo', { exact: false }).click();
  await host.getByLabel('Small blind inicial').fill('50');
  await host.getByLabel('Níveis', { exact: true }).fill('8');
  await host.getByLabel('Pausa a cada (níveis)').fill('3');
  await expect(host.getByText('1h 30min no total')).toBeVisible();
  await host.screenshot({ path: info.outputPath('plan.png') });
  await host.getByText('Aplicar estrutura').click();
  await expect(host.locator('.levels .row')).toHaveCount(10);
  await expect(player.locator('.digits')).toHaveText('10:00');
  await host.getByText('Editar níveis').click();
  await host.getByLabel('Minutos por nível').fill('12');
  await host.getByText('Aplicar a todos').click();
  await host.screenshot({ path: info.outputPath('edit.png') });
  await host.getByText('Salvar estrutura').click();
  await expect(host.locator('.levels .row').nth(3)).toContainText('5 min');
  await expect(player.locator('.digits')).toHaveText('12:00');
});
