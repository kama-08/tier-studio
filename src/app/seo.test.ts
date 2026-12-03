import { describe, expect, it } from 'vitest';
import {
  buildAppShellHtml,
  buildCanonicalUrl,
  buildPrerenderedHomeHtml,
  buildSeoHeadTags,
  buildSoftwareApplicationJsonLd,
  HOME_DESCRIPTION,
  HOME_TITLE,
  OG_IMAGE_PATH,
  PRERENDER_END,
  PRERENDER_START,
  PUBLIC_SITE_ORIGIN,
  SEO_FEATURES,
} from './seo-config';
import { getRouteMetadata } from './seo';

describe('SEO configuration and route metadata', () => {
  it('builds canonical URLs and SoftwareApplication JSON-LD for the web deployment', () => {
    expect(buildCanonicalUrl('/')).toBe(`${PUBLIC_SITE_ORIGIN}/`);
    expect(buildCanonicalUrl(OG_IMAGE_PATH)).toBe(`${PUBLIC_SITE_ORIGIN}/og-image.png`);

    const jsonLd = buildSoftwareApplicationJsonLd('0.3.0');
    expect(jsonLd['@type']).toBe('SoftwareApplication');
    expect(jsonLd.name).toBe('Tier Studio');
    expect(jsonLd.url).toBe(`${PUBLIC_SITE_ORIGIN}/`);
    expect(jsonLd.image).toBe(`${PUBLIC_SITE_ORIGIN}/og-image.png`);
    expect(jsonLd.softwareVersion).toBe('0.3.0');
    expect(jsonLd.offers.price).toBe('0');
    expect(jsonLd.featureList).toHaveLength(SEO_FEATURES.length);
    expect(jsonLd.inLanguage).toEqual(
      expect.arrayContaining(['en', 'zh-Hans', 'zh-Hant', 'es', 'fr', 'ja', 'ko']),
    );
  });

  it('builds Open Graph, Twitter, canonical, and JSON-LD head tags', () => {
    const tags = buildSeoHeadTags('0.3.0');
    expect(tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: 'link',
          attrs: { rel: 'canonical', href: `${PUBLIC_SITE_ORIGIN}/` },
        }),
        expect.objectContaining({
          tag: 'meta',
          attrs: { property: 'og:title', content: HOME_TITLE },
        }),
        expect.objectContaining({
          tag: 'meta',
          attrs: { property: 'og:image', content: `${PUBLIC_SITE_ORIGIN}/og-image.png` },
        }),
        expect.objectContaining({
          tag: 'meta',
          attrs: { name: 'twitter:card', content: 'summary_large_image' },
        }),
        expect.objectContaining({
          tag: 'script',
          attrs: { type: 'application/ld+json' },
        }),
      ]),
    );
  });

  it('renders semantic pre-rendered homepage HTML with heading and features', () => {
    const html = buildPrerenderedHomeHtml();
    expect(html).toContain('<h1>Offline tier list maker</h1>');
    expect(html).toContain(HOME_DESCRIPTION);
    for (const feature of SEO_FEATURES) {
      expect(html).toContain(feature.title);
    }
  });

  it('derives a clean noindex app.html shell from the built homepage HTML', () => {
    const builtHome = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${HOME_TITLE}</title>
    <link rel="canonical" href="${PUBLIC_SITE_ORIGIN}/" />
    <meta property="og:title" content="${HOME_TITLE}" />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json">{"@type":"SoftwareApplication"}</script>
    <script type="module" src="/assets/index.js"></script>
    <link rel="manifest" href="/manifest.webmanifest" />
  </head>
  <body>
    <div id="root">${PRERENDER_START}${buildPrerenderedHomeHtml()}${PRERENDER_END}</div>
  </body>
</html>`;

    const shell = buildAppShellHtml(builtHome);
    expect(shell).toContain('<title>Tier Studio</title>');
    expect(shell).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(shell).toContain('<script type="module" src="/assets/index.js"></script>');
    expect(shell).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(shell).toContain('<div id="root"></div>');
    expect(shell).not.toContain('rel="canonical"');
    expect(shell).not.toContain('og:title');
    expect(shell).not.toContain('twitter:card');
    expect(shell).not.toContain('application/ld+json');
    expect(shell).not.toContain('Offline tier list maker');
  });

  it('marks only the homepage indexable and marks app-local routes noindex', () => {
    expect(getRouteMetadata('/')).toEqual({
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      indexable: true,
      canonicalHref: `${PUBLIC_SITE_ORIGIN}/`,
    });

    expect(getRouteMetadata('/settings')).toMatchObject({
      title: 'Settings | Tier Studio',
      indexable: false,
      canonicalHref: null,
    });

    expect(getRouteMetadata('/projects/abc-123')).toMatchObject({
      title: 'Editor | Tier Studio',
      indexable: false,
      canonicalHref: null,
    });

    expect(getRouteMetadata('/missing-page')).toMatchObject({
      title: 'Page Not Found | Tier Studio',
      indexable: false,
      canonicalHref: null,
    });

    expect(getRouteMetadata('/projects/deleted', { notFound: true })).toMatchObject({
      title: 'Page Not Found | Tier Studio',
      indexable: false,
      canonicalHref: null,
    });
  });
});
