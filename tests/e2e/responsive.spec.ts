import { expect, test } from './fixtures';

test('keeps navigation, editor tools, and settings usable in a narrow window', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');

  async function fitsViewport() {
    const { scrollWidth, clientWidth } = await page.locator('html').evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  }

  await fitsViewport();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await fitsViewport();
  await page.getByText('System', { exact: true }).click();
  await page.getByRole('link', { name: 'My projects', exact: true }).click();
  await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
  await expect(page.getByLabel('Project title')).toHaveValue('The little things');
  await fitsViewport();
  const tools = page.getByRole('group', { name: 'Board tools' });
  const addImages = await tools
    .getByRole('button', { name: 'Add images', exact: true })
    .boundingBox();
  expect(addImages?.height).toBeGreaterThanOrEqual(44);
  const board = await page.locator('.tier-board').boundingBox();
  const summary = await tools.locator('.toolbar-summary').boundingBox();
  expect(summary?.width).toBeCloseTo(board!.width, 0);

  await page.setViewportSize({ width: 840, height: 530 });
  const title = await page.getByLabel('Project title').boundingBox();
  expect(title?.width).toBeGreaterThanOrEqual(280);

  await page.setViewportSize({ width: 640, height: 200 });
  const shape = page.getByRole('button', { name: /^Item shape:/ });
  await shape.click();
  const popup = page.locator('.item-shape-popover');
  const bounds = (await popup.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual(12);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(188);
  await page.getByRole('option', { name: 'Original', exact: true }).click();
  await expect(shape).toHaveAttribute('data-value', 'original');
  await fitsViewport();

  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('#app-sidebar')).toHaveCSS('position', 'relative');
  await page.getByRole('button', { name: 'Preview PNG export' }).click();
  const exportPreview = page.getByRole('dialog', { name: 'PNG export' });
  await exportPreview.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(exportPreview).toBeHidden();
});
