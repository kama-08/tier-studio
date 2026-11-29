import { expect, test } from './fixtures';

for (const width of [390, 1280]) {
  test(`dismisses the language dropdown on keyboard focus changes and browser Back at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Project title' })).toBeVisible();
    await page.getByRole('link', { name: 'My projects', exact: true }).click();

    const trigger = page.getByRole('button', { name: 'Language: English', exact: true });
    const dropdown = page.getByRole('region', { name: 'Language', exact: true });
    await trigger.press('Enter');
    await expect(dropdown).toBeVisible();
    await page.getByRole('button', { name: 'New project', exact: true }).focus();
    await expect(dropdown).toBeHidden();

    await trigger.press('Enter');
    await expect(dropdown).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('textbox', { name: 'Project title' })).toBeVisible();
    await expect(dropdown).toBeHidden();
  });
}

test('toggles the sidebar with the keyboard and remembers it across pages and reloads', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1543, height: 836 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const sidebar = page.locator('#app-sidebar');
  const main = page.getByRole('main');
  await expect(sidebar).toBeVisible();
  expect((await main.boundingBox())?.x).toBe(228);

  const hide = page.getByRole('button', { name: 'Hide sidebar', exact: true });
  await hide.focus();
  await hide.press('Enter');
  const show = page.getByRole('button', { name: 'Show sidebar', exact: true });
  await expect(show).toBeFocused();
  await expect(show).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);
  await expect(sidebar).toBeHidden();
  expect((await main.boundingBox())?.x).toBe(0);
  await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
  await expect(page.getByLabel('Project title', { exact: true })).toHaveValue('The little things');
  await expect(sidebar).toBeHidden();
  await page.reload();
  await expect(show).toHaveAttribute('aria-expanded', 'false');
  await expect(sidebar).toBeHidden();
  await page.screenshot({ path: 'test-results/sidebar-editor-hidden-dark.png', fullPage: true });

  await page.getByRole('button', { name: 'Text item', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Add text item', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('link', { name: 'My projects', exact: true })).toHaveCount(0);
  await show.press('Space');
  await page.getByRole('link', { name: 'My projects', exact: true }).click();
  await hide.click();
  await expect(sidebar).toBeHidden();
  await page.getByRole('button', { name: 'Duplicate The little things', exact: true }).click();
  const notice = page.getByRole('status').filter({ hasText: 'Project duplicated.' });
  await expect(notice).toBeVisible();
  const bounds = await notice.boundingBox();
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  expect(bounds!.x + bounds!.width / 2).toBeCloseTo(width / 2, 0);

  await show.focus();
  await show.press('Space');
  await expect(hide).toBeFocused();
  await expect(hide).toHaveAttribute('aria-expanded', 'true');
  await expect(sidebar).toBeVisible();
  await expect.poll(async () => (await main.boundingBox())?.x).toBe(228);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(hide).toBeVisible();
  await hide.click();
  await page.reload();
  await expect(show).toBeVisible();
  await expect(sidebar).toBeHidden();
  await show.click();
  await page.reload();
  await expect(sidebar).toBeVisible();
});

test('keeps the editor usable with either sidebar state at mobile and desktop widths', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const sidebar = page.locator('#app-sidebar');
  const main = page.getByRole('main');
  const hide = page.getByRole('button', { name: 'Hide sidebar', exact: true });
  const show = page.getByRole('button', { name: 'Show sidebar', exact: true });
  await expect(sidebar).toBeVisible();
  await expect(page.locator('.page-topbar')).toHaveCount(0);
  await expect(hide).toHaveCount(0);
  await expect(show).toHaveCount(0);
  await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
  await expect(page.getByLabel('Project title', { exact: true })).toHaveValue('The little things');
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await expect(sidebar).toBeVisible();
  await expect(hide.locator('svg')).toHaveClass(/lucide-panel-top-close/);
  await hide.click();
  await expect(sidebar).toBeHidden();
  await expect(show.locator('svg')).toHaveClass(/lucide-panel-top-open/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'test-results/sidebar-editor-hidden-mobile.png', fullPage: true });

  for (const width of [551, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(sidebar).toBeHidden();
    await expect(show.locator('svg')).toHaveClass(/lucide-panel-left-open/);
    expect((await main.boundingBox())?.x).toBe(0);
  }
  await show.click();
  await expect(hide.locator('svg')).toHaveClass(/lucide-panel-left-close/);
  await expect.poll(async () => (await main.boundingBox())?.x).toBe(228);
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(hide.locator('svg')).toHaveClass(/lucide-panel-left-close/);
  await expect.poll(async () => (await main.boundingBox())?.x).toBe(198);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(sidebar).toBeVisible();
  await expect(hide.locator('svg')).toHaveClass(/lucide-panel-top-close/);
  await expect.poll(async () => (await main.boundingBox())?.x).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await hide.click();
  await expect(show).toBeVisible();
  await expect(show.locator('svg')).toHaveClass(/lucide-panel-top-open/);
  await expect(sidebar).toBeHidden();
});

test('pins the top navigation with theme toggle on phone home and settings without mutating saved preference', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/');

  const sidebar = page.locator('#app-sidebar');
  const topbar = page.locator('.page-topbar');
  const hide = page.getByRole('button', { name: 'Hide sidebar', exact: true });
  const show = page.getByRole('button', { name: 'Show sidebar', exact: true });
  const themeButtons = page.getByRole('button', { name: /^Switch to (light|dark) theme$/ });
  const sidebarThemeButtons = sidebar.getByRole('button', {
    name: /^Switch to (light|dark) theme$/,
  });
  const languageButtons = page.locator('[data-language-trigger]');
  const sidebarLanguageButtons = sidebar.locator('[data-language-trigger]');

  // Save a hidden sidebar preference on desktop.
  await hide.click();
  await expect(sidebar).toBeHidden();
  await expect(topbar).toBeVisible();
  await expect(languageButtons).toHaveCount(1);
  await expect(topbar.locator('[data-language-trigger]')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('tier-studio.sidebar.v1'))).toBe('hidden');

  // On phone homepage, topbar hides, sidebar stays visible/interactive with Language & Theme controls, storage unchanged.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(topbar).toHaveCount(0);
  await expect(hide).toHaveCount(0);
  await expect(show).toHaveCount(0);
  await expect(sidebar).toBeVisible();
  await expect(sidebar).not.toHaveAttribute('inert');
  await expect(themeButtons).toHaveCount(1);
  await expect(sidebarThemeButtons).toHaveCount(1);
  await expect(sidebarThemeButtons).toBeVisible();
  await expect(languageButtons).toHaveCount(1);
  await expect(sidebarLanguageButtons).toHaveCount(1);
  await expect(sidebarLanguageButtons).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('tier-studio.sidebar.v1'))).toBe('hidden');

  // ThemeToggle in phone nav works on homepage.
  await sidebarThemeButtons.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await sidebarThemeButtons.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // Navigate to Settings via pinned phone nav.
  await sidebar.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await expect(topbar).toHaveCount(0);
  await expect(hide).toHaveCount(0);
  await expect(show).toHaveCount(0);
  await expect(sidebar).toBeVisible();
  await expect(sidebar).not.toHaveAttribute('inert');
  await expect(themeButtons).toHaveCount(1);
  await expect(sidebarThemeButtons).toHaveCount(1);
  await expect(languageButtons).toHaveCount(1);
  await expect(sidebarLanguageButtons).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('tier-studio.sidebar.v1'))).toBe('hidden');

  // ThemeToggle in phone nav works on Settings and syncs with ThemeOptions.
  await sidebarThemeButtons.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('radio', { name: 'Light', exact: true })).toBeChecked();

  // Reloading phone Settings (including trailing slash) keeps sidebar open and storage hidden.
  await page.reload();
  await expect(topbar).toHaveCount(0);
  await expect(sidebar).toBeVisible();
  await expect(sidebar).not.toHaveAttribute('inert');
  await expect(sidebarThemeButtons).toHaveCount(1);
  await expect(sidebarLanguageButtons).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem('tier-studio.sidebar.v1'))).toBe('hidden');

  await page.goto('/settings/');
  await expect(topbar).toHaveCount(0);
  await expect(sidebar).toBeVisible();
  await expect(sidebarThemeButtons).toHaveCount(1);
  await expect(sidebarLanguageButtons).toHaveCount(1);

  // Growing past the 550px phone breakpoint restores hidden preference and page topbar.
  await page.setViewportSize({ width: 551, height: 844 });
  await expect(topbar).toBeVisible();
  await expect(show).toBeVisible();
  await expect(show).toHaveAttribute('aria-expanded', 'false');
  await expect(show.locator('svg')).toHaveClass(/lucide-panel-left-open/);
  await expect(sidebar).toBeHidden();
  await expect(sidebar).toHaveAttribute('inert', '');
  await expect(themeButtons).toHaveCount(1);
  await expect(sidebarThemeButtons).toHaveCount(0);
  await expect(languageButtons).toHaveCount(1);
  await expect(sidebarLanguageButtons).toHaveCount(0);
  await expect(topbar.locator('[data-language-trigger]')).toBeVisible();
  await expect(
    topbar.getByRole('button', { name: 'Switch to dark theme', exact: true }),
  ).toBeVisible();

  // Exact 550px phone breakpoint re-enables pinned phone nav.
  await page.setViewportSize({ width: 550, height: 844 });
  await expect(topbar).toHaveCount(0);
  await expect(sidebar).toBeVisible();
  await expect(sidebar).not.toHaveAttribute('inert');
  await expect(themeButtons).toHaveCount(1);
  await expect(sidebarThemeButtons).toHaveCount(1);
  await expect(languageButtons).toHaveCount(1);
  await expect(sidebarLanguageButtons).toHaveCount(1);

  // Navigating to the project editor on phone restores the saved hidden preference and editor controls.
  await sidebar.getByRole('link', { name: 'My projects', exact: true }).click();
  await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
  await expect(page.getByLabel('Project title', { exact: true })).toHaveValue('The little things');
  await expect(sidebar).toBeHidden();
  await expect(sidebar).toHaveAttribute('inert', '');
  await expect(show).toBeVisible();
  await expect(show).toHaveAttribute('aria-expanded', 'false');
  await expect(show.locator('svg')).toHaveClass(/lucide-panel-top-open/);
  await expect(themeButtons).toHaveCount(1);
  await expect(sidebarThemeButtons).toHaveCount(0);
  await expect(sidebarLanguageButtons).toHaveCount(0);
  await expect(
    page
      .locator('.editor-heading-controls')
      .getByRole('button', { name: 'Switch to dark theme', exact: true }),
  ).toBeVisible();

  // Opening the sidebar inside the phone editor keeps ThemeToggle only in the editor header.
  await show.click();
  await expect(sidebar).toBeVisible();
  await expect(hide.locator('svg')).toHaveClass(/lucide-panel-top-close/);
  await expect(themeButtons).toHaveCount(1);
  await expect(sidebarThemeButtons).toHaveCount(0);
  await expect(sidebarLanguageButtons).toHaveCount(0);
  await hide.click();
  await expect(sidebar).toBeHidden();
  await expect(show.locator('svg')).toHaveClass(/lucide-panel-top-open/);
  expect(await page.evaluate(() => localStorage.getItem('tier-studio.sidebar.v1'))).toBe('hidden');
});

test('keeps phone top navigation unclipped and overflow-free at 320px across translations and themes', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');

  async function assertCompactPhoneNav() {
    const sidebar = page.locator('#app-sidebar');
    await expect(sidebar).toBeVisible();
    await expect(page.locator('.page-topbar')).toHaveCount(0);
    await expect(page.locator('#app-sidebar .sidebar-phone-actions button')).toHaveCount(2);
    await expect(page.locator('button[aria-controls="app-sidebar"]')).toHaveCount(0);

    const metrics = await page.evaluate(() => {
      const html = document.documentElement;
      const aside = document.getElementById('app-sidebar')!;
      const asideRect = aside.getBoundingClientRect();
      const brand = aside.querySelector<HTMLElement>('a.brand')!;
      const brandLabel = brand.querySelector<HTMLElement>('span:last-child')!;
      const links = Array.from(aside.querySelectorAll<HTMLElement>('nav a.nav-link'));
      const actions = Array.from(
        aside.querySelectorAll<HTMLElement>('.sidebar-phone-actions button'),
      );
      const box = (el: HTMLElement) => {
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
        };
      };
      return {
        docOverflow: html.scrollWidth > html.clientWidth,
        asideOverflow: aside.scrollWidth > aside.clientWidth,
        clientWidth: html.clientWidth,
        innerWidth: window.innerWidth,
        brandLabelVisible: getComputedStyle(brandLabel).display !== 'none',
        asideRect: {
          left: asideRect.left,
          right: asideRect.right,
          top: asideRect.top,
          bottom: asideRect.bottom,
        },
        brand: box(brand),
        links: links.map(box),
        actions: actions.map(box),
      };
    });

    expect(metrics.docOverflow).toBe(false);
    expect(metrics.asideOverflow).toBe(false);
    expect(metrics.links).toHaveLength(2);
    expect(metrics.actions).toHaveLength(2);

    const all = [metrics.brand, ...metrics.links, ...metrics.actions];
    for (const item of all) {
      expect(item.left).toBeGreaterThanOrEqual(metrics.asideRect.left - 0.5);
      expect(item.right).toBeLessThanOrEqual(
        Math.min(metrics.asideRect.right, metrics.clientWidth) + 0.5,
      );
      expect(item.top).toBeGreaterThanOrEqual(metrics.asideRect.top - 0.5);
      expect(item.bottom).toBeLessThanOrEqual(metrics.asideRect.bottom + 0.5);
    }

    // Both nav links must not clip their labels.
    for (const link of metrics.links) {
      expect(link.scrollWidth).toBeLessThanOrEqual(link.clientWidth + 1);
      expect(link.height).toBeGreaterThanOrEqual(44);
    }

    // Both phone action buttons keep 44px touch targets and never overlap.
    for (const action of metrics.actions) {
      expect(action.width).toBeGreaterThanOrEqual(44);
      expect(action.height).toBeGreaterThanOrEqual(44);
    }
    expect(metrics.actions[1].left).toBeGreaterThanOrEqual(metrics.actions[0].right - 0.5);
    expect(metrics.links[1].left).toBeGreaterThanOrEqual(metrics.links[0].right - 0.5);

    if (metrics.innerWidth < 360) {
      // Narrow 320px phones use a clean two-row layout retaining the brand label and nav icons.
      expect(metrics.brandLabelVisible).toBe(true);
      expect(metrics.actions[0].left).toBeGreaterThanOrEqual(metrics.brand.right - 0.5);
      expect(metrics.links[0].top).toBeGreaterThanOrEqual(metrics.brand.bottom - 0.5);
    } else {
      // 360px+ phones keep all items on a single row without overlap.
      expect(metrics.links[0].left).toBeGreaterThanOrEqual(metrics.brand.right - 0.5);
      expect(metrics.actions[0].left).toBeGreaterThanOrEqual(metrics.links[1].right - 0.5);
    }
  }

  const languageTrigger = page.locator('#app-sidebar [data-language-trigger]');
  const themeTrigger = page.locator('#app-sidebar .sidebar-phone-actions button').last();

  // English dark & light on home and settings.
  await assertCompactPhoneNav();
  await themeTrigger.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await assertCompactPhoneNav();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await assertCompactPhoneNav();

  // Spanish, French, and Japanese at 320px and 360px in dark & light.
  for (const locale of [
    { button: 'Use Español', lang: 'es', projects: 'Mis proyectos', settings: 'Configuración' },
    { button: 'Usar Français', lang: 'fr', projects: 'Mes projets', settings: 'Paramètres' },
    { button: 'Utiliser 日本語', lang: 'ja', projects: 'マイプロジェクト', settings: '設定' },
  ]) {
    await languageTrigger.click();
    await page.getByRole('button', { name: locale.button, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', locale.lang);
    await assertCompactPhoneNav();
    await page.setViewportSize({ width: 360, height: 720 });
    await assertCompactPhoneNav();
    await page.setViewportSize({ width: 320, height: 720 });
    await themeTrigger.click();
    await assertCompactPhoneNav();
    await page.getByRole('link', { name: locale.projects, exact: true }).click();
    await expect(page.getByRole('heading', { name: locale.projects, exact: true })).toBeVisible();
    await assertCompactPhoneNav();
    await page.getByRole('link', { name: locale.settings, exact: true }).click();
    await expect(page.getByRole('heading', { name: locale.settings, exact: true })).toBeVisible();
  }
});
