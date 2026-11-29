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

test('groups secondary editor actions into More actions at narrow container widths', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
  await expect(page.getByLabel('Project title', { exact: true })).toHaveValue('The little things');

  async function fitsViewport() {
    const { scrollWidth, clientWidth } = await page.locator('html').evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  }

  async function assertMenuInBounds() {
    const bounds = (await page.locator('.editor-actions-popover').boundingBox())!;
    const viewport = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    }));
    expect(bounds.x).toBeGreaterThanOrEqual(11);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width - 11);
    expect(bounds.y).toBeGreaterThanOrEqual(11);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height - 11);
  }

  await fitsViewport();

  // Primary board affordances remain directly reachable at 320px portrait.
  const tools = page.getByRole('group', { name: 'Board tools', exact: true });
  const more = page.getByRole('button', { name: 'More actions', exact: true });
  await expect(more).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export PNG', exact: true })).toBeVisible();
  await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
  await expect(tools.getByRole('button', { name: 'Hide sidebar', exact: true })).toBeVisible();
  await expect(tools.getByRole('button', { name: 'Add images', exact: true })).toBeVisible();
  await expect(tools.getByRole('button', { name: 'Text item', exact: true })).toBeVisible();
  await expect(tools.getByRole('button', { name: /^Item shape:/ })).toBeVisible();
  await expect(tools.getByRole('button', { name: 'Add a tier', exact: true })).toBeVisible();

  // Overflowed actions are not exposed as hidden/duplicate standalone buttons.
  for (const name of [
    'Save project',
    'Preview PNG export',
    'Customize',
    'Undo',
    'Redo',
    'Reset ranking',
  ]) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  }

  // Keyboard navigation skips disabled items and supports Escape, Shift+Tab, Tab, and outside click.
  const menu = page.getByRole('menu', { name: 'More actions', exact: true });
  await more.focus();
  await more.press('ArrowDown');
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  await expect(menu).toBeVisible();
  await assertMenuInBounds();
  await expect(menu.getByRole('menuitem', { name: 'Undo', exact: true })).toBeDisabled();
  await expect(menu.getByRole('menuitem', { name: 'Redo', exact: true })).toBeDisabled();
  await expect(menu.getByRole('menuitem', { name: 'Customize', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(
    menu.getByRole('menuitem', { name: 'Preview PNG export', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', { name: 'Reset ranking', exact: true })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(menu.getByRole('menuitem', { name: 'Customize', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(more).toBeFocused();

  await more.press('ArrowUp');
  await expect(menu.getByRole('menuitem', { name: 'Reset ranking', exact: true })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(menu).toHaveCount(0);
  await expect(more).toBeFocused();

  await more.click();
  await expect(menu).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(menu).toHaveCount(0);
  await expect(tools.getByRole('button', { name: 'Hide sidebar', exact: true })).toBeFocused();

  await more.click();
  await expect(menu).toBeVisible();
  await page.getByLabel('Project title', { exact: true }).click();
  await expect(menu).toHaveCount(0);

  // Dialog actions restore focus back to More actions on close.
  await more.click();
  await menu.getByRole('menuitem', { name: 'Customize', exact: true }).click();
  const customizeDialog = page.getByRole('dialog', { name: 'Customize list', exact: true });
  await expect(customizeDialog).toBeVisible();
  await customizeDialog.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(customizeDialog).toBeHidden();
  await expect(more).toBeFocused();

  await more.click();
  await menu.getByRole('menuitem', { name: 'Preview PNG export', exact: true }).click();
  const exportDialog = page.getByRole('dialog', { name: 'PNG export', exact: true });
  await expect(exportDialog).toBeVisible();
  await exportDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(exportDialog).toBeHidden();
  await expect(more).toBeFocused();

  // Undo, Redo, Reset ranking confirmation, and Save project all work through More actions.
  await tools.getByRole('button', { name: 'Text item', exact: true }).click();
  await page.getByLabel('Item name', { exact: true }).fill('Tea');
  await page.getByRole('button', { name: 'Add item', exact: true }).click();
  await expect(
    page.getByTestId('unranked-pool').getByRole('button', { name: 'Drag Tea', exact: true }),
  ).toBeVisible();

  await more.click();
  await expect(menu.getByRole('menuitem', { name: 'Undo', exact: true })).toBeEnabled();
  await menu.getByRole('menuitem', { name: 'Undo', exact: true }).click();
  await expect(
    page.getByTestId('unranked-pool').getByRole('button', { name: 'Drag Tea', exact: true }),
  ).toHaveCount(0);
  await expect(more).toBeFocused();

  await more.click();
  await expect(menu.getByRole('menuitem', { name: 'Redo', exact: true })).toBeEnabled();
  await menu.getByRole('menuitem', { name: 'Redo', exact: true }).click();
  await expect(
    page.getByTestId('unranked-pool').getByRole('button', { name: 'Drag Tea', exact: true }),
  ).toBeVisible();

  await more.click();
  await menu.getByRole('menuitem', { name: 'Reset ranking', exact: true }).click();
  const resetDialog = page.getByRole('dialog', { name: 'Reset ranking?', exact: true });
  await expect(resetDialog).toBeVisible();
  await resetDialog.getByRole('button', { name: 'Reset ranking', exact: true }).click();
  await expect(resetDialog).toBeHidden();
  await expect(more).toBeFocused();
  await expect(tools.locator('.toolbar-summary output')).toContainText('0 / ');

  await more.click();
  await expect(menu.getByRole('menuitem', { name: 'Reset ranking', exact: true })).toBeDisabled();
  const saveDownload = page.waitForEvent('download');
  await menu.getByRole('menuitem', { name: 'Save project', exact: true }).click();
  expect((await saveDownload).suggestedFilename()).toBe('The-little-things.tier');

  // Short viewport clamping at 640x200.
  await page.setViewportSize({ width: 640, height: 200 });
  await fitsViewport();
  await more.click();
  await expect(menu).toBeVisible();
  await assertMenuInBounds();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);

  // Container-width responsiveness across sidebar toggle and wide desktop.
  await page.setViewportSize({ width: 840, height: 530 });
  await expect(more).toBeVisible();
  await expect(page.getByRole('button', { name: 'Customize', exact: true })).toHaveCount(0);
  await more.click();
  await expect(menu).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(menu).toHaveCount(0);
  await expect(more).toHaveCount(0);
  const previewButton = page.getByRole('button', { name: 'Preview PNG export', exact: true });
  await expect(previewButton).toBeFocused();
  for (const name of [
    'Save project',
    'Export PNG',
    'Preview PNG export',
    'Customize',
    'Undo',
    'Redo',
    'Reset ranking',
  ]) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1);
  }

  await page.setViewportSize({ width: 840, height: 530 });
  await expect(more).toBeVisible();
  await expect(more).toBeFocused();
  await more.click();
  await menu.getByRole('menuitem', { name: 'Preview PNG export', exact: true }).click();
  await expect(exportDialog).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(previewButton).toBeVisible();
  await exportDialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(previewButton).toBeFocused();

  await page.setViewportSize({ width: 840, height: 530 });
  await expect(more).toBeVisible();
  await tools.getByRole('button', { name: 'Hide sidebar', exact: true }).click();
  await expect(more).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save project', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Customize', exact: true })).toBeVisible();
  await tools.getByRole('button', { name: 'Show sidebar', exact: true }).click();
  await expect(more).toBeVisible();
  await expect(page.getByRole('button', { name: 'Customize', exact: true })).toHaveCount(0);

  // Long translation (French) at 320px and 390px in dark theme.
  const editorUrl = page.url();
  await page.goto('/');
  await page.getByRole('button', { name: 'Language: English', exact: true }).click();
  await page.getByRole('button', { name: 'Use Français', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.goto(editorUrl);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await fitsViewport();
    const frenchMore = page.getByRole('button', { name: 'Plus d’actions', exact: true });
    await expect(frenchMore).toBeVisible();
    await frenchMore.click();
    const frenchMenu = page.getByRole('menu', { name: 'Plus d’actions', exact: true });
    await expect(frenchMenu).toBeVisible();
    await expect(
      frenchMenu.getByRole('menuitem', { name: 'Prévisualiser l’exportation PNG', exact: true }),
    ).toBeVisible();
    await expect(
      frenchMenu.getByRole('menuitem', { name: 'Enregistrer le projet', exact: true }),
    ).toBeVisible();
    await assertMenuInBounds();
    await fitsViewport();
    await page.keyboard.press('Escape');
  }
});
