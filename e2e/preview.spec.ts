import { test, expect } from '@playwright/test';

test('prévia sem JavaScript na página inicial e nos convites', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    javaScriptEnabled: false,
    userAgent: 'WhatsApp/2.22.20.72 A',
  });
  for (const path of ['/', '/?sala=ABC234']) {
    await page.goto(path);
    await expect(page).toHaveURL(new URL(path, baseURL!).href);
    for (const key of ['title', 'description', 'url', 'image']) {
      await expect(page.locator('head meta[property="og:' + key + '"]')).toHaveAttribute('content', /.+/);
    }
    const image = new URL((await page.locator('meta[property="og:image"]').getAttribute('content'))!);
    expect(image.protocol).toBe('https:');
    const response = await page.request.get(image.pathname);
    expect(response.headers()['content-type']).toBe('image/jpeg');
    expect((await response.body()).length).toBeLessThan(600000);
  }
  const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').all();
  expect(icons.length).toBeGreaterThan(1);
  for (const icon of icons) {
    const response = await page.request.get((await icon.getAttribute('href'))!);
    expect(response.headers()['content-type']).toMatch(/^image\//);
  }
  await page.close();
});
