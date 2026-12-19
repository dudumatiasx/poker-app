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
  // The phones are independent pages. Wait for the TV's SSE connection before
  // sending the first pair of reactions, even on an asynchronous fullscreen transition.
  const connected = host.waitForResponse(
    (r) => r.url().endsWith('/api/reactions') && r.request().method() === 'GET' && r.ok(),
  );
  await host.getByText('Modo TV').click();
  const tv = host.locator('dialog.tv');
  await connected;
  await expect(player.locator('.reaction-keys button')).toHaveCount(11);
  await expect(player.getByRole('button', { name: 'Que cagada!' })).toBeEnabled();
  await expect(player.getByRole('button', { name: 'Salvo no river!' })).toBeEnabled();
  await expect(player.getByRole('button', { name: 'SE FUDEU, IRMÃO!' })).toBeEnabled();
  await expect(player.getByRole('button', { name: 'KKKKKK!' })).toBeEnabled();
  await Promise.all([player, other].map((p) => p.getByRole('button', { name: 'Tiltou!' }).click()));
  await expect(tv.locator('.chorus .tilt-bomb')).toBeVisible();
  await expect(tv.locator('.chorus')).toContainText('×2');
  await expect(tv.locator('.chorus')).toContainText('Maria + Leo');
  await expect(player.getByText('Paga pra ver!')).toBeDisabled();
  await tv.getByText('Pedidos (1)').click();
  await tv.getByText('Aprovar').click();
  await expect(tv.locator('.spotlight[data-scene=rebuy]')).toContainText('1º Rebuy');
  await expect(tv.locator('.spot-credit')).toContainText('Maria');
  await expect(tv.locator('.chorus')).toHaveCount(0);
  await expect(tv.getByLabel('Gerenciar Maria')).toContainText('R$ 75,00');
  await tv.getByLabel('Adicionar um minuto').click();
  await expect(tv.locator('.digits')).toHaveText('16:00');
  await tv.getByLabel('Tirar um minuto').click();
  await expect(tv.locator('.digits')).toHaveText('15:00');
  await tv.getByLabel('Sair do modo TV').click();
  await expect(other.locator('.pool-top h2')).toHaveText('R$ 125,00');
  await expect(player.locator('.notice')).toContainText('aprovado');
  await expect(card).toContainText('R$ 75,00');
  await host.getByText('Iniciar', { exact: true }).click();
  await expect(player.locator('.digits')).toContainText('14:');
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

test('doze jogadores, duas TVs com reações compartilhadas e mesa final automática', async ({
  page: host,
  browser,
  baseURL,
}, info) => {
  const errors: string[] = [];
  const phone = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const tv1 = await browser.newPage({ baseURL, viewport: { width: 1366, height: 768 } });
  const tv2 = await browser.newPage({ baseURL, viewport: { width: 1280, height: 720 } });
  for (const page of [host, phone, tv1, tv2])
    page.on('pageerror', (err) => errors.push(err.message));
  const login = 'testes-da-mesa';
  const post = async (data: object) => {
    const response = await host.request.post('/api/room', { data });
    expect(response.ok()).toBeTruthy();
    return await response.json();
  };
  let state = await post({ login });
  state = await post({
    revision: state.revision,
    action: { type: 'new', settings: { ...state.state, buyIn: 50 }, reuseStructure: false },
  });
  for (const name of [
    'Bia',
    'João',
    'Lucas',
    'Vini',
    'Pedro',
    'Rafa',
    'Gui',
    'Ana',
    'Duda',
    'Júlia',
    'Léo',
  ]) {
    state = await post({ revision: state.revision, action: { type: 'add', name } });
  }
  await phone.goto('/?sala=' + state.code);
  await phone.getByPlaceholder('Seu nome ou apelido').fill('Maria');
  await phone.getByText('Entrar no torneio').click();
  await expect(phone.locator('.my-seat')).toBeVisible();
  await host.goto('/');
  await expect(host.locator('.seat-bar')).toContainText('6 + 6');
  host.on('dialog', (d) => d.accept());
  await host.locator('nav').getByRole('button', { name: 'Fichas', exact: true }).click();
  await host.getByText('Montar torneio').click();
  await expect(host.locator('.auto-kit')).toContainText('5.000 por jogador');
  await host.locator('.auto-kit').getByLabel('Rebuy 2').fill('0');
  await expect(host.getByLabel('Níveis', { exact: true })).toHaveValue('15');
  await host.locator('.auto-kit').getByLabel('Rebuy 2').fill('36');
  await expect(host.getByLabel('Níveis', { exact: true })).toHaveValue('18');
  await host.getByText('Aplicar estrutura').click();
  await expect(host.locator('.auto-kit')).toHaveCount(0);
  await phone.locator('nav').getByRole('button', { name: 'Fichas', exact: true }).click();
  for (const page of [host, phone]) {
    await expect(page.getByText('116 peças livres no plano')).toBeVisible();
    await expect(page.getByText('2 mesas de 6 · 132 peças por mesa')).toBeVisible();
    await expect(page.getByText('48 brancas · 48 verdes · 24 vermelhas · 12 azuis')).toBeVisible();
    await expect(page.locator('.kit-totals')).toContainText('60.000');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: info.outputPath(page === phone ? 'kit-celular.png' : 'kit.png'),
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Mesa', exact: true }).click();
  }
  for (const page of [tv1, tv2]) {
    await page.request.post('/api/room', { data: { login } });
    await page.goto('/');
    await page.getByText('Modo TV').click();
    await expect(page.locator('.tv .seat-bar')).toBeVisible();
  }
  await host.getByText('Sortear mesas').click();
  await expect(host.locator('.seat-table')).toHaveCount(2);
  for (const page of [tv1, tv2]) await expect(page.locator('.seat-show li')).toHaveCount(12);
  await expect(phone.locator('.seat-bar')).toContainText(/Mesa [12] · Lugar [1-6]/);
  await phone.getByText('Ver mesas').click();
  await expect(phone.locator('.your-seat')).toContainText('Maria');
  await expect(phone.locator('.seat-table').first().locator('li')).toHaveCount(6);
  const names = await host.locator('.seat-table').nth(1).locator('li b').allTextContents();
  const exits = names.filter((name) => name !== 'Maria');
  await host.getByLabel('Fechar', { exact: true }).click();
  await expect(host.locator('.pool-top h2')).toHaveText('R$ 600,00');
  await expect(tv1.locator('.seat-show li').last()).toHaveCSS('opacity', '1');
  await tv1.screenshot({ path: info.outputPath('sorteio.png') });
  await phone.screenshot({ path: info.outputPath('lugares.png') });
  await phone.getByLabel('Fechar', { exact: true }).click();
  for (const page of [tv1, tv2]) await page.getByText('Voltar ao relógio').click();
  await expect(tv1.getByLabel('Mesa em destaque nesta TV')).toHaveValue('-1');
  await expect(tv1.locator('.tv-heading h2')).toHaveText('Mesa 1');
  await expect(tv1.locator('.tv-chip-meter')).toContainText('30.000');
  await expect(tv1.locator('.tv-chip-meter')).toContainText('60.000');
  await expect(tv1.locator('.tv-heading h2')).toHaveText('Mesa 2', { timeout: 11000 });
  await tv1.screenshot({ path: info.outputPath('tv-rodizio.png') });
  for (const [index, page] of [tv1, tv2].entries()) {
    await page.getByLabel('Mesa em destaque nesta TV').selectOption(String(index + 1));
    await expect(page.locator('.tv-player')).toHaveCount(6);
  }
  await phone.getByText('Chama o VAR!').click();
  for (const page of [tv1, tv2])
    await expect(page.locator('.chorus')).toContainText(/Maria · Mesa [12]/);
  await expect(tv2.locator('.chorus')).toHaveCSS('opacity', '1');
  await tv2.screenshot({ path: info.outputPath('tv-mesa-2.png') });
  await host.getByText('Iniciar', { exact: true }).click();
  await expect(tv1.locator('.showtime')).toBeVisible();
  for (const page of [tv1, tv2]) await page.getByText('Pular').click();
  const eliminate = async (name: string) => {
    await host.getByLabel('Gerenciar ' + name, { exact: true }).click();
    await host.getByText('Eliminar jogador').click();
    for (const page of [tv1, tv2]) {
      await expect(page.locator('.tv-out')).toContainText(name);
      await page.getByText('Pular').click();
    }
  };
  await eliminate(exits[0]);
  await expect(tv2.locator('.tv-player')).toHaveCount(5);
  await eliminate(exits[1]);
  for (const page of [tv1, tv2]) {
    await expect(page.locator('.seat-show')).toContainText('Troca de mesa');
    await expect(page.locator('.seat-moves')).toContainText('Mesa 2 · Lugar');
    await expect(page.locator('.tv-player')).toHaveCount(5);
    await page.getByText('Voltar ao relógio').click();
  }
  await expect(tv2.locator('.tv-chip-meter')).toContainText('estimativa');
  await host.locator('nav').getByText('Fichas').click();
  await host.getByText('Conferir mesas').click();
  await host.getByLabel('Valor da Mesa 1').fill('27000');
  await expect(host.getByText('Salvar contagem')).toBeDisabled();
  await host.getByLabel('Valor da Mesa 2').fill('33000');
  await host.getByText('Salvar contagem').click();
  await expect(tv2.locator('.tv-chip-meter')).toContainText('33.000');
  await host.locator('nav').getByText('Mesa').click();
  await eliminate(exits[2]);
  await expect(tv1.locator('.seat-show')).toContainText('Mesa final');
  await expect(tv2.locator('.seat-show li')).toHaveCount(9);
  await expect(phone.locator('.seat-bar')).toContainText('Mesa final');
  await expect(tv1.locator('.seat-show li').last()).toHaveCSS('opacity', '1');
  await tv1.screenshot({ path: info.outputPath('mesa-final.png') });
  await expect(host.locator('.pool-top h2')).toHaveText('R$ 600,00');
  await expect(host.getByText('Pausar', { exact: true })).toBeVisible();
  await host.locator('nav').getByText('Blinds').click();
  await host.locator('.levels .row').nth(6).getByText('Ir').click();
  await host.locator('nav').getByText('Mesa').click();
  await host.locator('.kit-reminder').click();
  await host.getByText('Registrar troca ou conferir peças').click();
  await host.getByText('Simular troca sugerida').click();
  await expect(host.getByLabel('Em jogo · Branca')).toHaveValue('');
  await expect(host.getByLabel('Em jogo · Verde')).toHaveValue('100');
  await host.getByText('Salvar peças em jogo').click();
  await expect(host.locator('.kit-phases > div').first()).toContainText('Fora de circulação');
  await expect(host.locator('.kit-totals')).toContainText('60.000');
  for (const page of [phone, tv1, tv2]) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.close();
  }
  expect(errors).toEqual([]);
});

test('efeitos na TV, prévias locais e estouro da bolha com Top 3', async ({ page }, info) => {
  const errors: string[] = [];
  const voices: string[] = [];
  const recordings = new Set<string>();
  const reactionAudio = new Set<string>();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (res) => {
    if (res.ok() && /\/rebuy\d?-.*\.mp3/.test(res.url())) recordings.add(res.url());
    const clip = res.url().match(/\/(lucky|tilt|river|stamp|laugh)-.*\.mp3/);
    if (res.ok() && clip) reactionAudio.add(clip[1]);
  });
  page.on('request', (req) => {
    if (req.url().endsWith('/api/voice')) voices.push(req.url());
  });
  const post = async (data: object) => {
    const r = await page.request.post('/api/room', { data });
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const login = 'testes-da-mesa';
  let state = await post({ login });
  const act = async (action: object) => {
    state = await post({ revision: state.revision, action });
  };
  await act({ type: 'new', settings: state.state, reuseStructure: false });
  for (const name of ['João', 'Duda', 'Vini', 'Carol', 'Rafa']) await act({ type: 'add', name });
  await act({ type: 'toggle', field: 'registration' });
  await page.goto('/');
  await page.getByText('Modo TV').click();
  const tv = page.locator('.tv');
  const preview = async (name: string) => {
    await tv.getByLabel('Som e efeitos').click();
    await tv.locator('.scene-menu').getByText(name, { exact: true }).click();
  };
  await preview('Mesa final');
  await expect(tv.locator('.seat-show.gala li')).toHaveCount(9);
  await expect(tv.locator('[data-fx=final]')).toBeVisible();
  await tv.getByText('Voltar ao relógio').click();
  await preview('A bolha estourou!');
  await expect(tv.locator('[data-fx=burst]')).toBeVisible();
  await tv.getByText('Pular').click();
  await preview('All-in!');
  await expect(tv.locator('.chorus-aces i')).toHaveCount(2);
  await expect(tv.locator('.chorus')).toContainText('×2');
  await expect(tv.locator('.chorus')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(tv.locator('.chorus')).toHaveCSS('pointer-events', 'none');
  await expect(tv.locator('.spot-credit')).toHaveCSS('opacity', '1');
  const title = await tv.locator('.spot-title').boundingBox();
  expect(Math.abs(title!.x + title!.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(2);
  await page.screenshot({ path: info.outputPath('reacao.png') });
  for (const [name, artwork] of [
    ['Paga pra ver!', '.puck'],
    ['Tá blefando!', '.bluff-mask'],
    ['Chama o VAR!', '.replay'],
    ['Tá dormindo?', '.alarm'],
    ['Que mão!', '.chorus-aces'],
    ['Que cagada!', '.jackpot'],
    ['Tiltou!', '.tilt-bomb'],
    ['Salvo no river!', '.river-rescue'],
    ['SE FUDEU, IRMÃO!', '.skull-stamp'],
    ['KKKKKK!', '.laugh-face'],
  ]) {
    await preview(name);
    await expect(tv.locator('.chorus .spot-art ' + artwork)).toBeVisible();
    await expect(tv.locator('.chorus canvas')).toBeVisible();
  }
  await expect.poll(() => reactionAudio.size).toBe(5);
  for (let i = 1; i <= 4; i++) {
    await preview(i + 'º rebuy');
    const scene = tv.locator('.spotlight[data-tier="' + i + '"]');
    await expect(scene).toContainText(i + 'º Rebuy');
    await expect(scene.locator('.bank-half')).toHaveCount(2 * Math.min(i, 3));
    await expect(scene.locator('.spot-credit')).toHaveCSS('opacity', '1');
    await expect.poll(() => recordings.size).toBe(i);
    await page.screenshot({ path: info.outputPath('rebuy-' + i + '.png') });
    await scene.getByText(/Pular/).click();
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await preview('2º rebuy');
  await expect(tv.locator('[data-fx=rebuy]')).toBeHidden();
  await expect(tv.locator('.spot-title')).toContainText('Rasga dinheiro!');
  await tv.locator('.spot-skip').click();
  await preview('Na bolha');
  await expect(tv.locator('[data-fx=bubble]')).toBeHidden();
  await expect(tv.locator('.show-body h2')).toContainText('Na bolha');
  await tv.getByText('Pular').click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect((await post({})).revision).toEqual(state.revision);
  expect(voices).toHaveLength(0);
  const id = state.state.players[0].id;
  for (const [i, item] of ['rebuys25', 'rebuys50'].entries()) {
    await act({ type: 'buy', item, id });
    await expect(tv.locator('.spot-title')).toContainText(i + 1 + 'º Rebuy');
    await expect(tv.locator('.spot-credit')).toContainText('João');
  }
  await expect(tv.locator('.spot-credit')).toContainText('R$ 125,00');
  await tv.locator('.spot-skip').click();
  const eliminate = async (i: number) => {
    await act({ type: 'player', op: 'eliminate', id: state.state.players[i].id });
    await expect(tv.locator('.tv-out')).toBeVisible();
    await tv.getByText('Pular').click();
  };
  await eliminate(4);
  await expect(tv.locator('.show-body')).toContainText('4 em jogo · 3 prêmios');
  await expect(tv.locator('.show-body p')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: info.outputPath('bolha.png') });
  await tv.getByText('Pular').click();
  await eliminate(3);
  await expect(tv.locator('[data-scene=three]')).toContainText('A bolha estourou!');
  await expect(tv.locator('[data-fx=burst]')).toBeVisible();
  await expect(tv.locator('.show-lineup > div').last()).toHaveCSS('opacity', '1');
  await page.screenshot({ path: info.outputPath('estouro.png') });
  await act({ type: 'player', op: 'restore', id: state.state.players[3].id });
  await expect(tv.locator('.showtime')).toHaveCount(0);
  expect(errors).toEqual([]);
});
