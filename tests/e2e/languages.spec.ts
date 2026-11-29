import { expect, test } from './fixtures';

const addedLanguages = [
  {
    id: 'es',
    name: 'Español',
    home: 'Mis proyectos',
    settings: /^(Configuración|Ajustes|Preferencias)$/,
  },
  {
    id: 'fr',
    name: 'Français',
    home: 'Mes projets',
    settings: /^(Paramètres|Réglages)$/,
  },
  { id: 'ja', name: '日本語', home: 'マイプロジェクト', settings: '設定' },
  { id: 'ko', name: '한국어', home: '내 프로젝트', settings: '설정' },
];

for (const { id, name, home, settings } of addedLanguages) {
  test(`downloads and applies ${name} on a narrow screen`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');
    const trigger = page.locator('[data-language-trigger]');
    await expect(trigger).toHaveAccessibleName('Language: English');
    await trigger.click();
    const dropdown = page.getByRole('region', { name: 'Language', exact: true });
    await expect(dropdown).toBeVisible();

    const download = page.waitForResponse(`**/languages/v1/${id}.json`);
    await dropdown.getByRole('button', { name: `Use ${name}`, exact: true }).click();
    expect((await download).ok()).toBe(true);
    await expect(dropdown).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('html')).toHaveAttribute('lang', id);
    await expect(page.getByRole('heading', { name: home, level: 1, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );

    await page.getByRole('link', { name: settings, exact: true }).click();
    await expect(
      page.getByRole('heading', { name: settings, level: 1, exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  });
}

test('a language change in another tab preserves a download already in progress', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await page.goto('/');
  await other.goto('/');

  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const spanish = '**/languages/v1/es.json';
  await page.route(spanish, async (route) => {
    await held;
    await route.continue();
  });
  try {
    const requested = page.waitForRequest(spanish);
    await page.locator('[data-language-trigger]').click();
    await page.getByRole('button', { name: 'Use Español', exact: true }).click();
    await requested;

    await other.locator('[data-language-trigger]').click();
    await other.getByRole('button', { name: 'Use Français', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    release();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(other.locator('html')).toHaveAttribute('lang', 'es');
  } finally {
    release();
    await other.close();
  }
});

test('loads languages on demand and remembers downloaded packs', async ({ page, context }) => {
  const packs = '**/languages/v1/*.json';
  const requested: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/languages/v1/')) requested.push(new URL(request.url()).pathname);
  });

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  // Language remains reachable from the topbar even when the sidebar is hidden.
  await page.getByRole('button', { name: 'Hide sidebar', exact: true }).click();
  await expect(page.locator('#app-sidebar')).toBeHidden();
  const englishTrigger = page.getByRole('button', { name: 'Language: English', exact: true });
  await expect(englishTrigger).toBeVisible();
  await englishTrigger.click();
  const englishDropdown = page.getByRole('region', { name: 'Language', exact: true });
  await expect(englishDropdown).toBeVisible();
  await expect(englishDropdown.getByRole('button', { name: 'English is in use' })).toBeDisabled();
  expect(requested).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(englishDropdown).toBeHidden();
  await expect(englishTrigger).toBeFocused();

  await englishTrigger.click();
  await englishDropdown.getByRole('button', { name: 'Use 简体中文', exact: true }).click();
  await expect(englishDropdown).toBeHidden();
  await expect(page.getByRole('heading', { name: '我的项目', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  expect(requested).toEqual(['/languages/v1/zh-Hans.json']);

  await page.getByRole('button', { name: '新建项目', exact: true }).click();
  await page.getByLabel('项目名称', { exact: true }).fill('My saved board');
  await page.getByRole('button', { name: '创建项目', exact: true }).click();
  await expect(page.getByLabel('项目标题', { exact: true })).toHaveValue('My saved board');
  await expect(page.getByRole('button', { name: '导出 PNG', exact: true })).toBeVisible();

  const editor = page.url();
  await page.getByRole('button', { name: '显示侧边栏', exact: true }).click();
  await page.getByRole('link', { name: '设置', exact: true }).click();
  await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '语言', exact: true })).toHaveCount(0);
  await expect(page.getByText('管理外观、存储和桌面应用。', { exact: true })).toBeVisible();

  const traditionalPack = '**/languages/v1/zh-Hant.json';
  await page.route(traditionalPack, (route) =>
    route.fulfill({ json: { locale: 'zh-Hans', version: 1, messages: { Settings: '设置' } } }),
  );
  await page.getByRole('button', { name: '语言：简体中文', exact: true }).click();
  const chineseDropdown = page.getByRole('region', { name: '语言', exact: true });
  await expect(chineseDropdown).toBeVisible();
  const useTraditional = chineseDropdown.getByRole('button', { name: '使用繁體中文', exact: true });
  await useTraditional.press('Enter');
  await expect(chineseDropdown).toBeVisible();
  await expect(chineseDropdown.getByRole('alert')).toHaveText(
    '无法下载此语言包。请检查网络连接后重试。',
  );
  await expect(useTraditional).toBeFocused();
  await expect(useTraditional).toBeEnabled();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await page.unroute(traditionalPack);

  await useTraditional.press('Enter');
  await expect(chineseDropdown).toBeHidden();
  await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();
  await page.route(packs, (route) => route.abort());
  const downloads = requested.length;
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant');
  await expect(page.getByRole('heading', { name: '設定', exact: true })).toBeVisible();

  await page.getByRole('button', { name: '語言：繁體中文', exact: true }).click();
  await page.getByRole('button', { name: '使用English', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Language', exact: true })).toHaveCount(0);
  await expect(
    page.getByText('Manage your appearance, storage, and desktop app.', { exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Language: English', exact: true }).click();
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

test('keeps the language dropdown unclipped and focus-managed across 320px, short landscape, and 550px transitions', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');

  async function assertDropdownFitsViewport() {
    const dropdown = page.getByRole('region', { name: 'Language', exact: true });
    await expect(dropdown).toBeVisible();
    await expect(dropdown.locator('.language-row')).toHaveCount(7);
    const metrics = await dropdown.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        dropdownOverflowX: element.scrollWidth > element.clientWidth + 1,
        docOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        viewportWidth: document.documentElement.clientWidth,
        viewportHeight: document.documentElement.clientHeight,
      };
    });
    expect(metrics.docOverflowX).toBe(false);
    expect(metrics.dropdownOverflowX).toBe(false);
    expect(metrics.left).toBeGreaterThanOrEqual(0);
    expect(metrics.right).toBeLessThanOrEqual(metrics.viewportWidth + 0.5);
    expect(metrics.top).toBeGreaterThanOrEqual(0);
    expect(metrics.bottom).toBeLessThanOrEqual(metrics.viewportHeight + 0.5);
    return dropdown;
  }

  // 320px portrait phone: trigger lives in pinned sidebar, dropdown fits cleanly, Escape restores focus.
  const phoneTrigger = page.locator('#app-sidebar [data-language-trigger]');
  await phoneTrigger.press('Enter');
  const dropdown = await assertDropdownFitsViewport();
  const triggerBounds = (await phoneTrigger.boundingBox())!;
  expect((await dropdown.boundingBox())!.y).toBeGreaterThan(triggerBounds.y + triggerBounds.height);
  await page.keyboard.press('Tab');
  await expect(dropdown.getByRole('button', { name: 'Use Español', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dropdown.getByRole('button', { name: 'Use Français', exact: true })).toBeFocused();
  await dropdown.getByRole('button', { name: 'Use 한국어', exact: true }).scrollIntoViewIfNeeded();
  await expect(dropdown.getByRole('button', { name: 'Use 한국어', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dropdown).toBeHidden();
  await expect(phoneTrigger).toBeFocused();

  // A click outside can still operate the underlying navigation controls.
  await phoneTrigger.click();
  await expect(dropdown).toBeVisible();
  await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
  await expect(dropdown).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Short landscape (640x200) and phone landscape (844x390): all options stay reachable inside dropdown.
  for (const viewport of [
    { width: 640, height: 200 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    const topbarTrigger = page.locator('.page-topbar [data-language-trigger]');
    await expect(topbarTrigger).toBeVisible();
    await topbarTrigger.click();
    const landscapeDropdown = await assertDropdownFitsViewport();
    const lastOption = landscapeDropdown.getByRole('button', { name: 'Use 한국어', exact: true });
    await lastOption.scrollIntoViewIfNeeded();
    await expect(lastOption).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(landscapeDropdown).toBeHidden();
    await expect(topbarTrigger).toBeFocused();
  }

  // Replacing the trigger at the breakpoint closes the dropdown and moves focus to its new button.
  await page.setViewportSize({ width: 551, height: 800 });
  await page.locator('.page-topbar [data-language-trigger]').press('Enter');
  await assertDropdownFitsViewport();
  await page.setViewportSize({ width: 550, height: 800 });
  await expect(phoneTrigger).toBeVisible();
  await expect(dropdown).toBeHidden();
  await expect(phoneTrigger).toBeFocused();
  await phoneTrigger.press('Enter');
  await assertDropdownFitsViewport();
  await page.keyboard.press('Escape');
  await expect(dropdown).toBeHidden();
  await expect(page.locator('#app-sidebar [data-language-trigger]')).toBeFocused();
});
