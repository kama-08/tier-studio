import { describe, expect, it, vi } from 'vitest';
import { verifyWebDeployment, type DeploymentExpectedFiles } from './verify-web-deployment';

const expected: DeploymentExpectedFiles = {
  indexHtml: '<html>home</html>',
  appHtml: '<html>app-shell</html>',
  notFoundHtml: '<html>404</html>',
  robotsTxt: 'User-agent: *\nAllow: /\n',
  sitemapXml: '<urlset></urlset>\n',
};

function makeServer(overrides: Record<string, (url: URL) => Response> = {}) {
  return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async (rawUrl: string, init?: RequestInit) => {
      expect(init?.redirect).toBe('manual');
      const url = new URL(rawUrl);
      if (overrides[url.pathname]) return overrides[url.pathname](url);
      if (url.pathname === '/') {
        return new Response(expected.indexHtml, {
          status: 200,
          headers: { 'Cache-Control': 'no-cache' },
        });
      }
      if (url.pathname === '/index.html') {
        return new Response(null, {
          status: 307,
          headers: { Location: `/${url.search}`, 'Cache-Control': 'no-cache' },
        });
      }
      if (
        url.pathname === '/app' ||
        url.pathname === '/settings' ||
        url.pathname === '/settings/' ||
        /^\/projects\/[^/]+\/?$/.test(url.pathname)
      ) {
        return new Response(expected.appHtml, {
          status: 200,
          headers: { 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex, nofollow' },
        });
      }
      if (url.pathname === '/robots.txt') {
        return new Response(expected.robotsTxt, { status: 200 });
      }
      if (url.pathname === '/sitemap.xml') {
        return new Response(expected.sitemapXml, { status: 200 });
      }
      return new Response(expected.notFoundHtml, { status: 404 });
    },
  );
}

describe('verifyWebDeployment', () => {
  it('verifies home, /index.html canonical redirect, app rewrites, headers, crawler files, and 404 routes without following redirects', async () => {
    const fetcher = makeServer();
    await expect(
      verifyWebDeployment('https://tier-studio.kama-08.workers.dev', expected, fetcher, {
        maxAttempts: 1,
        retryDelayMs: 0,
      }),
    ).resolves.toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(11);
  });

  it('fails if /index.html does not redirect cleanly to /', async () => {
    const fetcher = makeServer({
      '/index.html': () => new Response(expected.indexHtml, { status: 200 }),
    });
    await expect(
      verifyWebDeployment('https://tier-studio.kama-08.workers.dev', expected, fetcher, {
        maxAttempts: 1,
        retryDelayMs: 0,
      }),
    ).rejects.toThrow('expected HTTP 307, received HTTP 200');
  });

  it('fails if an unknown route under /projects/ returns 200 instead of 404', async () => {
    const base = makeServer();
    const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async (rawUrl: string, init?: RequestInit) => {
        const { pathname } = new URL(rawUrl);
        if (pathname.endsWith('/extra')) {
          return new Response(expected.appHtml, { status: 200 });
        }
        return base(rawUrl, init);
      },
    );
    await expect(
      verifyWebDeployment('https://tier-studio.kama-08.workers.dev', expected, fetcher, {
        maxAttempts: 1,
        retryDelayMs: 0,
      }),
    ).rejects.toThrow('expected HTTP 404, received HTTP 200');
  });

  it('fails if /settings omits X-Robots-Tag noindex', async () => {
    const fetcher = makeServer({
      '/settings': () =>
        new Response(expected.appHtml, {
          status: 200,
          headers: { 'Cache-Control': 'no-cache' },
        }),
    });
    await expect(
      verifyWebDeployment('https://tier-studio.kama-08.workers.dev', expected, fetcher, {
        maxAttempts: 1,
        retryDelayMs: 0,
      }),
    ).rejects.toThrow('expected X-Robots-Tag to include "noindex"');
  });

  it('fails if a Settings rewrite redirects the browser to the app shell', async () => {
    const fetcher = makeServer({
      '/settings': () => new Response(null, { status: 307, headers: { Location: '/app' } }),
    });
    await expect(
      verifyWebDeployment('https://tier-studio.kama-08.workers.dev', expected, fetcher, {
        maxAttempts: 1,
        retryDelayMs: 0,
      }),
    ).rejects.toThrow('expected HTTP 200, received HTTP 307');
  });
});
