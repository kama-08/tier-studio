export interface DeploymentExpectedFiles {
  indexHtml: string;
  appHtml: string;
  notFoundHtml: string;
  robotsTxt: string;
  sitemapXml: string;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

interface Probe {
  path: string;
  status: number;
  body?: string;
  location?: string;
  cacheControlIncludes?: string;
  robotsIncludes?: string;
  robotsExcludes?: string;
}

export async function verifyWebDeployment(
  origin: string,
  expected: DeploymentExpectedFiles,
  fetcher: Fetcher = fetch,
  options: { maxAttempts?: number; retryDelayMs?: number } = {},
) {
  const maxAttempts = options.maxAttempts ?? 6;
  const retryDelayMs = options.retryDelayMs ?? 5_000;
  const probeId = crypto.randomUUID();

  const probes: Probe[] = [
    {
      path: `/?verify=${probeId}`,
      status: 200,
      body: expected.indexHtml,
      cacheControlIncludes: 'no-cache',
      robotsExcludes: 'noindex',
    },
    {
      path: `/index.html?verify=${probeId}`,
      status: 307,
      location: `/?verify=${probeId}`,
    },
    {
      path: '/app',
      status: 200,
      body: expected.appHtml,
      cacheControlIncludes: 'no-cache',
      robotsIncludes: 'noindex',
    },
    {
      path: `/settings?verify=${probeId}`,
      status: 200,
      body: expected.appHtml,
      cacheControlIncludes: 'no-cache',
      robotsIncludes: 'noindex',
    },
    {
      path: '/settings/',
      status: 200,
      body: expected.appHtml,
      cacheControlIncludes: 'no-cache',
      robotsIncludes: 'noindex',
    },
    {
      path: `/projects/${probeId}`,
      status: 200,
      body: expected.appHtml,
      cacheControlIncludes: 'no-cache',
      robotsIncludes: 'noindex',
    },
    {
      path: `/projects/${probeId}/`,
      status: 200,
      body: expected.appHtml,
      cacheControlIncludes: 'no-cache',
      robotsIncludes: 'noindex',
    },
    {
      path: `/missing-${probeId}`,
      status: 404,
      body: expected.notFoundHtml,
    },
    {
      path: `/projects/${probeId}/extra`,
      status: 404,
      body: expected.notFoundHtml,
    },
    {
      path: '/robots.txt',
      status: 200,
      body: expected.robotsTxt,
    },
    {
      path: '/sitemap.xml',
      status: 200,
      body: expected.sitemapXml,
    },
  ];

  let lastFailure = 'No response received.';
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      let mismatch: string | null = null;
      for (const probe of probes) {
        const url = new URL(probe.path, origin).href;
        const response = await fetcher(url, {
          redirect: 'manual',
          headers: { 'Cache-Control': 'no-cache' },
          signal: AbortSignal.timeout(10_000),
        });
        if (response.status !== probe.status) {
          mismatch = `${probe.path}: expected HTTP ${probe.status}, received HTTP ${response.status}.`;
          break;
        }
        if (probe.location !== undefined) {
          const location = response.headers.get('location') ?? '';
          if (location !== probe.location) {
            mismatch = `${probe.path}: expected Location "${probe.location}", got "${location}".`;
            break;
          }
        }
        const cacheControl = response.headers.get('cache-control') ?? '';
        if (probe.cacheControlIncludes && !cacheControl.includes(probe.cacheControlIncludes)) {
          mismatch = `${probe.path}: expected Cache-Control to include "${probe.cacheControlIncludes}", got "${cacheControl}".`;
          break;
        }
        const robots = response.headers.get('x-robots-tag') ?? '';
        if (probe.robotsIncludes && !robots.toLowerCase().includes(probe.robotsIncludes)) {
          mismatch = `${probe.path}: expected X-Robots-Tag to include "${probe.robotsIncludes}", got "${robots}".`;
          break;
        }
        if (probe.robotsExcludes && robots.toLowerCase().includes(probe.robotsExcludes)) {
          mismatch = `${probe.path}: unexpected X-Robots-Tag "${robots}".`;
          break;
        }
        if (probe.body !== undefined) {
          const text = await response.text();
          if (text !== probe.body) {
            mismatch = `${probe.path}: published response body does not match the tested build.`;
            break;
          }
        }
      }
      if (!mismatch) return;
      lastFailure = mismatch;
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : 'Network request failed.';
    }
    console.log(`Deployment verification attempt ${attempt}/${maxAttempts}: ${lastFailure}`);
    if (attempt < maxAttempts && retryDelayMs > 0) await Bun.sleep(retryDelayMs);
  }

  throw new Error(`Production verification failed: ${lastFailure}`);
}

if (import.meta.main) {
  const origin = process.env.TEST_BASE_URL;
  if (!origin) throw new Error('TEST_BASE_URL is required.');

  const expected: DeploymentExpectedFiles = {
    indexHtml: await Bun.file('dist/web/index.html').text(),
    appHtml: await Bun.file('dist/web/app.html').text(),
    notFoundHtml: await Bun.file('dist/web/404.html').text(),
    robotsTxt: await Bun.file('dist/web/robots.txt').text(),
    sitemapXml: await Bun.file('dist/web/sitemap.xml').text(),
  };

  await verifyWebDeployment(origin, expected);
  console.log(
    'Published routes, headers, crawler assets, and 404 handling match the tested build.',
  );
}
