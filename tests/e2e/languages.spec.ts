import { expect, test } from './fixtures';

test('loads languages on demand and remembers downloaded packs', async ({ page, context }) => {
  const packs = '**/languages/v1/*.json';
  const requested: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/languages/v1/')) requested.push(new URL(request.url()).pathname);
  });

  await page.goto('/settings');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'English is in use' })).toBeDisabled();
  expect(requested).toEqual([]);

  await page.getByRole('button', { name: 'Use 简体中文', exact: true }).click();
  await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  expect(requested).toEqual(['/languages/v1/zh-Hans.json']);

  await page.getByRole('link', { name: '我的项目', exact: true }).click();
  await page.getByRole('button', { name: '新建项目', exact: true }).click();
  await page.getByLabel('项目名称', { exact: true }).fill('My saved board');
  await page.getByRole('button', { name: '创建项目', exact: true }).click();
  await expect(page.getByLabel('项目标题', { exact: true })).toHaveValue('My saved board');
  await expect(page.getByRole('button', { name: '导出 PNG', exact: true })).toBeVisible();

  const editor = page.url();
  await page.getByRole('link', { name: '设置', exact: true }).click();
  const traditionalPack = '**/languages/v1/zh-Hant.json';
  await page.route(traditionalPack, (route) =>
    route.fulfill({ json: { locale: 'zh-Hans', version: 1, messages: { Settings: '设置' } } }),
  );
  await page.getByRole('button', { name: '使用繁體中文', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('无法下载此语言包。请检查网络连接后重试。');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await page.unroute(traditionalPack);

  await page.getByRole('button', { name: '使用繁體中文', exact: true }).click();
  await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();
  await page.route(packs, (route) => route.abort());
  const downloads = requested.length;
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant');
  await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '使用English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Use 简体中文', exact: true }).click();
  await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible();
  expect(requested).toHaveLength(downloads);

  if (process.env.TEST_PRODUCTION) {
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await context.setOffline(true);
  }
  try {
    await page.goto(editor);
    await expect(page.getByLabel('项目标题', { exact: true })).toHaveValue('My saved board');
    await expect(page.getByRole('heading', { name: '未分级', exact: true })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
