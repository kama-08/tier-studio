import { resolve, sep } from 'node:path';
import { expect, test } from './fixtures';

function productionRoutingServer() {
  const root = resolve('dist/web');
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      const pathname = decodeURIComponent(new URL(request.url).pathname);
      if (pathname === '/' || pathname === '/index.html') {
        return new Response(Bun.file(`${root}/index.html`), {
          status: 200,
          headers: { 'Cache-Control': 'no-cache' },
        });
      }
      if (
        pathname === '/settings' ||
        pathname === '/settings/' ||
        /^\/projects\/[^/]+\/?$/.test(pathname)
      ) {
        return new Response(Bun.file(`${root}/app.html`), {
          status: 200,
          headers: { 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex, nofollow' },
        });
      }
      const path = resolve(root, `.${pathname}`);
      if (path.startsWith(`${root}${sep}`)) {
        const file = Bun.file(path);
        if (await file.exists()) {
          return new Response(file, { headers: { 'Cache-Control': 'no-store' } });
        }
      }
      return new Response(Bun.file(`${root}/404.html`), {
        status: 404,
        headers: { 'Cache-Control': 'no-cache' },
      });
    },
  });
  return { url: server.url.href, stop: () => server.stop(true) };
}

test('serves pre-rendered SEO metadata, crawler files, OG image, and route metadata on the web build', async ({
  page,
  request,
}) => {
  const htmlResponse = await request.get('/');
  expect(htmlResponse.ok()).toBe(true);
  const rawHtml = await htmlResponse.text();
  expect(rawHtml).toContain('<title>Offline Tier List Maker | Tier Studio</title>');
  expect(rawHtml).toContain('rel="canonical"');
  expect(rawHtml).toContain('property="og:image"');
  expect(rawHtml).toContain('application/ld+json');
  expect(rawHtml).toContain('<h1>Offline tier list maker</h1>');

  if (process.env.TEST_PRODUCTION) {
    const appShellResponse = await request.get('/app.html');
    expect(appShellResponse.ok()).toBe(true);
    const appShellHtml = await appShellResponse.text();
    expect(appShellHtml).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(appShellHtml).toContain('<div id="root"></div>');
    expect(appShellHtml).not.toContain('rel="canonical"');
    expect(appShellHtml).not.toContain('application/ld+json');
    expect(appShellHtml).not.toContain('Offline tier list maker');
  }

  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain(
    'Sitemap: https://tier-studio.kama-08.workers.dev/sitemap.xml',
  );

  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain('<loc>https://tier-studio.kama-08.workers.dev/</loc>');

  const ogImage = await request.get('/og-image.png');
  expect(ogImage.ok()).toBe(true);
  expect(ogImage.headers()['content-type']).toContain('image/png');
  expect((await ogImage.body()).byteLength).toBeGreaterThan(10_000);

  const notFoundPage = await request.get('/404.html');
  expect(notFoundPage.ok()).toBe(true);
  expect(await notFoundPage.text()).toContain('<meta name="robots" content="noindex, nofollow" />');

  await page.goto('/');
  await expect(page).toHaveTitle('Offline Tier List Maker | Tier Studio');
  await expect(
    page.getByRole('heading', { name: 'Offline tier list maker', level: 2, exact: true }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://tier-studio.kama-08.workers.dev/',
  );

  // Settings and project editor routes mark themselves noindex and restore homepage metadata on return.
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page).toHaveTitle('Settings | Tier Studio');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);

  await page.getByRole('link', { name: 'My projects', exact: true }).click();
  await expect(page).toHaveTitle('Offline Tier List Maker | Tier Studio');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://tier-studio.kama-08.workers.dev/',
  );

  // Opening a missing local project directly renders the in-app not-found metadata cleanly.
  await page.goto('/projects/does-not-exist-seo-check');
  await expect(page.getByRole('heading', { name: 'This page wandered off.' })).toBeVisible();
  await expect(page).toHaveTitle('Page Not Found | Tier Studio');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);

  await page.getByRole('link', { name: 'Back to projects', exact: true }).click();
  await expect(page).toHaveTitle('Offline Tier List Maker | Tier Studio');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);

  // Creating a project switches the library out of the empty intro state cleanly.
  await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
  await expect(page).toHaveTitle('Editor | Tier Studio');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');

  await page.getByRole('link', { name: 'My projects', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Offline tier list maker', level: 2, exact: true }),
  ).toBeHidden();
});

test('keeps query-string routes offline-ready and excludes crawler files and unknown routes from the service worker shell', async ({
  page,
  context,
}) => {
  test.skip(!process.env.TEST_PRODUCTION, 'Requires the generated production service worker.');
  const server = productionRoutingServer();
  try {
    await page.goto(server.url);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

    await page.getByRole('button', { name: 'Try the sample', exact: true }).click();
    await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
    const projectPath = new URL(page.url()).pathname;

    await context.setOffline(true);
    try {
      await page.goto(`${server.url}?utm_source=seo-check`);
      await expect(page.getByRole('heading', { name: 'My projects', exact: true })).toBeVisible();

      await page.goto(`${server.url}settings?tab=general`);
      await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();

      await page.goto(`${server.url}${projectPath.slice(1)}?ref=seo-check`);
      await expect(page.getByLabel('Project title', { exact: true })).toHaveValue(
        'The little things',
      );
    } finally {
      await context.setOffline(false);
    }

    const robotsResponse = await page.goto(`${server.url}robots.txt`);
    expect(robotsResponse?.status()).toBe(200);
    await expect(page.locator('body')).toContainText(
      'Sitemap: https://tier-studio.kama-08.workers.dev/sitemap.xml',
    );

    const sitemapResponse = await page.goto(`${server.url}sitemap.xml`);
    expect(sitemapResponse?.status()).toBe(200);
    expect(await sitemapResponse?.text()).toContain(
      '<loc>https://tier-studio.kama-08.workers.dev/</loc>',
    );

    const unknownResponse = await page.goto(`${server.url}unknown-seo-probe`);
    expect(unknownResponse?.status()).toBe(404);
    await expect(
      page.getByRole('link', { name: 'Back to Tier Studio', exact: true }),
    ).toBeVisible();

    const deepProjectResponse = await page.goto(`${server.url}${projectPath.slice(1)}/extra`);
    expect(deepProjectResponse?.status()).toBe(404);
    await expect(
      page.getByRole('link', { name: 'Back to Tier Studio', exact: true }),
    ).toBeVisible();
  } finally {
    await server.stop();
  }
});
