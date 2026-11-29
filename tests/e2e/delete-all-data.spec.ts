import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function seedAppFixtures(page: Page) {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');

  // Seed an unrelated origin key to verify narrow scoping.
  await page.evaluate(() => {
    localStorage.setItem('external-app.keep', 'preserve-me');
  });

  // Create a project with an imported image and a saved custom style.
  await page.getByRole('button', { name: 'New project', exact: true }).click();
  await page.getByLabel('Project name', { exact: true }).fill('Fixture ranking');
  await page.getByRole('button', { name: 'Create project', exact: true }).click();
  await expect(page.getByLabel('Project title', { exact: true })).toHaveValue('Fixture ranking');

  await page.getByLabel('Choose images', { exact: true }).setInputFiles({
    name: 'fixture-tile.png',
    mimeType: 'image/png',
    buffer: ONE_PIXEL_PNG,
  });
  await expect(page.getByText('1 image added.', { exact: true })).toBeVisible();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Customize', exact: true }).click();
  await page.getByLabel('Style name', { exact: true }).fill('Fixture style');
  await page.getByRole('button', { name: 'Save style', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Fixture style', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  const editorUrl = page.url();

  // Navigate to Settings and customize theme, sidebar, and language pack.
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByText('1 project lives here.')).toBeVisible();
  await page.getByRole('radio', { name: 'Dark', exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('button', { name: 'Hide sidebar', exact: true }).click();
  await expect(page.locator('#app-sidebar')).toBeHidden();

  await page.getByRole('button', { name: 'Language: English', exact: true }).click();
  await page.getByRole('button', { name: 'Use 简体中文', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible();

  return editorUrl;
}

async function readStorageSnapshot(page: Page) {
  return page.evaluate(async () => {
    const appKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('tier-studio.')) appKeys.push(key);
    }
    const counts = await new Promise<{ projects: number; assets: number }>((resolve, reject) => {
      const req = indexedDB.open('tier-studio');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(['projects', 'assets'], 'readonly');
        const pReq = tx.objectStore('projects').count();
        const aReq = tx.objectStore('assets').count();
        tx.oncomplete = () => {
          db.close();
          resolve({ projects: pReq.result, assets: aReq.result });
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
    return {
      appKeys: appKeys.sort(),
      externalValue: localStorage.getItem('external-app.keep'),
      counts,
    };
  });
}

test('cancel and Escape default safely, manage focus, fit narrow viewports, and keep all data intact', async ({
  page,
}) => {
  const editorUrl = await seedAppFixtures(page);

  await page.setViewportSize({ width: 320, height: 720 });
  const trigger = page.getByRole('button', { name: '删除所有已保存的数据', exact: true });
  await expect(trigger).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 320)).toBe(true);

  // Open confirmation dialog and cancel via Escape.
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '删除所有已保存的数据？', exact: true });
  await expect(dialog).toBeVisible();
  const cancelButton = dialog.getByRole('button', { name: '取消', exact: true });
  await expect(cancelButton).toBeFocused();
  await expect(dialog).toContainText('所有项目和已导入的图片');
  await expect(dialog).toContainText('已保存的样式');
  await expect(dialog).toContainText('已下载的语言包');
  await expect(dialog).toContainText('.tier');

  const fitsNarrowViewport = await dialog.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return (
      element.scrollWidth <= element.clientWidth + 1 &&
      rect.left >= 0 &&
      rect.right <= document.documentElement.clientWidth + 0.5 &&
      document.documentElement.scrollWidth <= document.documentElement.clientWidth
    );
  });
  expect(fitsNarrowViewport).toBe(true);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  // Open again and press Enter to confirm that Cancel is the safe default.
  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(cancelButton).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  // Verify every piece of persisted fixture data survived untouched.
  const snapshot = await readStorageSnapshot(page);
  expect(snapshot.counts).toEqual({ projects: 1, assets: 1 });
  expect(snapshot.appKeys).toContain('tier-studio.theme.v1');
  expect(snapshot.appKeys).toContain('tier-studio.sidebar.v1');
  expect(snapshot.appKeys).toContain('tier-studio.style-presets.v1');
  expect(snapshot.appKeys).toContain('tier-studio.language');
  expect(snapshot.appKeys).toContain('tier-studio.languages/v1/zh-Hans.json');
  expect(snapshot.externalValue).toBe('preserve-me');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto(editorUrl);
  await expect(page.getByLabel('项目标题', { exact: true })).toHaveValue('Fixture ranking');
});

test('shows error feedback, retries after storage error, deletes all app data, and stays operational', async ({
  page,
}) => {
  await seedAppFixtures(page);

  // Keep the first clear transaction alive until the test aborts it.
  await page.evaluate(() => {
    const originalClear = IDBObjectStore.prototype.clear;
    IDBObjectStore.prototype.clear = function () {
      const request = originalClear.call(this);
      if (this.name === 'projects') {
        IDBObjectStore.prototype.clear = originalClear;
        let abort = false;
        Object.assign(window, { abortClear: () => (abort = true) });
        const hold = () => {
          if (abort) this.transaction.abort();
          else {
            const probe = this.count();
            probe.onsuccess = hold;
          }
        };
        hold();
      }
      return request;
    };
  });

  const trigger = page.getByRole('button', { name: '删除所有已保存的数据', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '删除所有已保存的数据？', exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '删除所有数据', exact: true }).click();

  await expect
    .poll(() => page.evaluate(() => typeof (window as { abortClear?: unknown }).abortClear))
    .toBe('function');
  await expect(dialog.getByText('正在删除已保存的数据…', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: '取消', exact: true })).toBeDisabled();
  for (let press = 0; press < 3; press++) {
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
  }
  // Model a browser closing the dialog while the operation must stay visible.
  await dialog.evaluate((element: HTMLDialogElement) => element.close());
  await expect(dialog).toBeVisible();
  await page.evaluate(() => (window as unknown as { abortClear: () => void }).abortClear());

  await expect(dialog.getByRole('alert')).toHaveText('无法删除所有已保存的数据，请重试。');
  await expect(dialog.getByRole('button', { name: '取消', exact: true })).toBeFocused();
  await dialog.getByRole('button', { name: '重试', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Delete all saved data', exact: true }),
  ).toBeFocused();
  await expect(page.getByRole('status')).toContainText('All saved data has been deleted.');

  // Verify immediate in-app reset (English, System/Light theme, visible sidebar, 0 projects).
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('radio', { name: 'System', exact: true })).toBeChecked();
  await expect(page.locator('#app-sidebar')).toBeVisible();
  await expect(page.getByText('0 projects live here.')).toBeVisible();

  // Verify persisted IndexedDB & localStorage are cleared while external key survives.
  const snapshot = await readStorageSnapshot(page);
  expect(snapshot.counts).toEqual({ projects: 0, assets: 0 });
  expect(snapshot.appKeys).toEqual([]);
  expect(snapshot.externalValue).toBe('preserve-me');

  // Verify the app remains fully operational after reload.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('link', { name: 'My projects', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Try the sample', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'New project', exact: true }).click();
  await page.getByLabel('Project name', { exact: true }).fill('Fresh after reset');
  await page.getByRole('button', { name: 'Create project', exact: true }).click();
  await expect(page.getByLabel('Project title', { exact: true })).toHaveValue('Fresh after reset');
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
});

test('invalidates an open editor in another tab so cleared data cannot be resurrected', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();

  const editorTab = await context.newPage();
  await editorTab.goto(page.url());
  await expect(editorTab.getByLabel('Project title', { exact: true })).toHaveValue(
    'The little things',
  );
  await editorTab.getByLabel('Choose images', { exact: true }).setInputFiles({
    name: 'fixture-tile.png',
    mimeType: 'image/png',
    buffer: ONE_PIXEL_PNG,
  });
  await expect(editorTab.getByText('1 image added.', { exact: true })).toBeVisible();
  await expect(editorTab.getByText('All changes saved', { exact: true })).toBeVisible();
  await editorTab.getByRole('button', { name: 'Customize', exact: true }).click();
  const customize = editorTab.getByRole('dialog', { name: 'Customize list', exact: true });
  await expect(customize).toBeVisible();

  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Delete all saved data', exact: true }).click();
  await page.getByRole('button', { name: 'Delete all data', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('All saved data has been deleted.');

  await expect(customize).toBeHidden();
  await expect(editorTab.getByRole('alert')).toContainText('This project has been deleted.');
  await expect(editorTab.getByLabel('Project title', { exact: true })).toBeDisabled();
  await expect(editorTab.getByRole('button', { name: 'Add images', exact: true })).toBeDisabled();
  await expect(editorTab.getByRole('button', { name: 'Save project copy' })).toHaveCount(0);
  await expect(editorTab.getByRole('button', { name: 'Save project', exact: true })).toBeDisabled();
  await expect(editorTab.getByRole('button', { name: 'Export PNG', exact: true })).toBeDisabled();
  await editorTab.getByRole('button', { name: 'Reload latest', exact: true }).click();
  await expect(editorTab.getByRole('heading', { name: 'My projects', exact: true })).toBeVisible();
  await expect(
    editorTab.getByRole('button', { name: 'Try the sample', exact: true }),
  ).toBeVisible();
  await editorTab.close();
});

test('keeps the production offline shell operational after deleting all saved data', async ({
  page,
  context,
}) => {
  test.skip(!process.env.TEST_PRODUCTION, 'The service worker is only enabled in production.');

  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();

  await page.getByRole('button', { name: 'Delete all saved data', exact: true }).click();
  await page.getByRole('button', { name: 'Delete all data', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('All saved data has been deleted.');

  const cacheCount = await page.evaluate(async () => (await caches.keys()).length);
  expect(cacheCount).toBeGreaterThan(0);

  await context.setOffline(true);
  try {
    await page.reload();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await expect(page.getByText('0 projects live here.')).toBeVisible();
    await page.getByRole('link', { name: 'My projects', exact: true }).click();
    await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
    await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
