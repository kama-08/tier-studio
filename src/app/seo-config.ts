import { getPublicRepositoryLinks } from './distribution.ts';
import { languages } from './language-catalog.ts';

export const PUBLIC_SITE_ORIGIN = 'https://tier-studio.kama-08.workers.dev';
export const SITE_NAME = 'Tier Studio';
export const HOME_TITLE = 'Offline Tier List Maker | Tier Studio';
export const HOME_DESCRIPTION =
  'Create tier lists with your own images and text. Save projects on your device, work offline after your first visit, and export high-resolution PNGs.';
export const OG_IMAGE_PATH = '/og-image.png';
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_ALT =
  'Tier Studio offline tier list maker showing S, A, B, C, and D ranking tiers';

export const SEO_FEATURES = [
  {
    title: 'Works offline with local autosave',
    description:
      'Projects and images stay in your browser or Windows app with no account required, and continue working offline after your first visit.',
  },
  {
    title: 'Custom images, text, and shapes',
    description:
      'Import PNG, JPEG, WebP, or GIF images, drag items across custom tiers, and pick square, portrait, landscape, circle, or original proportions.',
  },
  {
    title: 'Editable .tier project files',
    description:
      'Save portable .tier archives with embedded images and styles so you can back up rankings or continue editing on another device.',
  },
  {
    title: 'High-resolution PNG export',
    description:
      'Preview exact board width and 1×–3× resolution before exporting crisp, watermark-free PNG images in light, dark, or transparent themes.',
  },
] as const;

export function buildCanonicalUrl(pathname = '/', siteOrigin = PUBLIC_SITE_ORIGIN): string {
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return new URL(normalized, `${siteOrigin.replace(/\/+$/, '')}/`).href;
}

export function buildSoftwareApplicationJsonLd(version: string, siteOrigin = PUBLIC_SITE_ORIGIN) {
  const homeUrl = buildCanonicalUrl('/', siteOrigin);
  const imageUrl = buildCanonicalUrl(OG_IMAGE_PATH, siteOrigin);
  const links = getPublicRepositoryLinks();
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    alternateName: 'Offline Tier List Maker',
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Web, Windows',
    url: homeUrl,
    image: imageUrl,
    softwareVersion: version,
    description: HOME_DESCRIPTION,
    isAccessibleForFree: true,
    inLanguage: languages.map((language) => language.id),
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    featureList: SEO_FEATURES.map((feature) => feature.title),
    ...(links ? { downloadUrl: links.windowsInstaller, sameAs: [links.repository] } : {}),
  };
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

export function buildSeoHeadTags(version: string, siteOrigin = PUBLIC_SITE_ORIGIN) {
  const homeUrl = buildCanonicalUrl('/', siteOrigin);
  const imageUrl = buildCanonicalUrl(OG_IMAGE_PATH, siteOrigin);
  const jsonLd = serializeJsonLd(buildSoftwareApplicationJsonLd(version, siteOrigin));
  return [
    { tag: 'link', attrs: { rel: 'canonical', href: homeUrl } },
    { tag: 'meta', attrs: { property: 'og:type', content: 'website' } },
    { tag: 'meta', attrs: { property: 'og:site_name', content: SITE_NAME } },
    { tag: 'meta', attrs: { property: 'og:url', content: homeUrl } },
    { tag: 'meta', attrs: { property: 'og:title', content: HOME_TITLE } },
    { tag: 'meta', attrs: { property: 'og:description', content: HOME_DESCRIPTION } },
    { tag: 'meta', attrs: { property: 'og:image', content: imageUrl } },
    { tag: 'meta', attrs: { property: 'og:image:width', content: String(OG_IMAGE_WIDTH) } },
    { tag: 'meta', attrs: { property: 'og:image:height', content: String(OG_IMAGE_HEIGHT) } },
    { tag: 'meta', attrs: { property: 'og:image:alt', content: OG_IMAGE_ALT } },
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
    { tag: 'meta', attrs: { name: 'twitter:title', content: HOME_TITLE } },
    { tag: 'meta', attrs: { name: 'twitter:description', content: HOME_DESCRIPTION } },
    { tag: 'meta', attrs: { name: 'twitter:image', content: imageUrl } },
    { tag: 'meta', attrs: { name: 'twitter:image:alt', content: OG_IMAGE_ALT } },
    { tag: 'script', attrs: { type: 'application/ld+json' }, children: jsonLd },
  ];
}

export const PRERENDER_START = '<!--seo-prerender-start-->';
export const PRERENDER_END = '<!--seo-prerender-end-->';

export function buildAppShellHtml(builtIndexHtml: string): string {
  const start = builtIndexHtml.indexOf(PRERENDER_START);
  const end = builtIndexHtml.indexOf(PRERENDER_END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error('Built index.html is missing prerender markers.');
  }
  const withoutPrerender =
    builtIndexHtml.slice(0, start) + builtIndexHtml.slice(end + PRERENDER_END.length);

  return withoutPrerender
    .replace(/\s*<link\b[^>]*\brel="canonical"[^>]*\/?>/gi, '')
    .replace(/\s*<meta\b[^>]*\bproperty="og:[^"]*"[^>]*\/?>/gi, '')
    .replace(/\s*<meta\b[^>]*\bname="twitter:[^"]*"[^>]*\/?>/gi, '')
    .replace(/\s*<script\b[^>]*\btype="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${SITE_NAME}</title>`)
    .replace(/<\/head>/i, '    <meta name="robots" content="noindex, nofollow" />\n  </head>');
}

export function buildPrerenderedHomeHtml(): string {
  const links = getPublicRepositoryLinks();
  const sampleRows = [
    { label: 'S', color: '#eea194', items: ['Slow mornings', 'Fresh coffee'] },
    { label: 'A', color: '#edba8d', items: ['Rainy days', 'Good books', 'Long walks'] },
    { label: 'B', color: '#e7ce89', items: ['Movie nights', 'New places'] },
    { label: 'C', color: '#c1cfab', items: ['Warm cookies', 'Sunday naps'] },
    { label: 'D', color: '#a8c9c5', items: ['House plants', 'Ocean air'] },
  ];

  const rowsHtml = sampleRows
    .map(
      (row) =>
        `<div class="pre-tier"><span class="pre-tier-label" style="background:${row.color}">${escapeHtml(row.label)}</span><div class="pre-tier-items">${row.items
          .map((item) => `<span class="pre-tile">${escapeHtml(item)}</span>`)
          .join('')}</div></div>`,
    )
    .join('');

  const featuresHtml = SEO_FEATURES.map(
    (feature) =>
      `<article class="pre-card"><h2>${escapeHtml(feature.title)}</h2><p>${escapeHtml(feature.description)}</p></article>`,
  ).join('');

  const downloadLinks = links
    ? `<p class="pre-links"><a href="${escapeHtml(links.windowsInstaller)}">Download Tier Studio for Windows (x64)</a> · <a href="${escapeHtml(links.repository)}">Source code on GitHub</a></p>`
    : '';

  return `<style>
.pre-shell{max-width:960px;margin:0 auto;padding:40px 24px 56px;font-family:'Segoe UI Variable','Segoe UI',system-ui,-apple-system,sans-serif;color:#1a1b24}
:root[data-theme='dark'] .pre-shell{color:#f1f1f5}
.pre-brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:15px;margin-bottom:28px}
.pre-hero{display:grid;grid-template-columns:1.1fr 1fr;gap:28px;align-items:center;padding:28px;border:1px solid #ddd8cf;border-radius:20px;background:#ffffff}
:root[data-theme='dark'] .pre-hero{border-color:#2e303d;background:#1d1e26}
.pre-hero h1{font-family:Georgia,'Iowan Old Style',serif;font-size:38px;line-height:1.12;font-weight:400;margin:0 0 12px}
.pre-hero p{margin:0 0 16px;font-size:15px;line-height:1.6;color:#535565}
:root[data-theme='dark'] .pre-hero p{color:#a8aab8}
.pre-board{padding:12px;border:1px solid #ddd8cf;border-radius:12px;background:#ece8e1;display:grid;gap:6px}
:root[data-theme='dark'] .pre-board{border-color:#2e303d;background:#181920}
.pre-tier{display:flex;gap:6px;align-items:stretch}
.pre-tier-label{width:34px;min-height:34px;border-radius:6px;display:grid;place-items:center;font-weight:700;font-size:13px;color:#1a1b24;flex:none}
.pre-tier-items{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.pre-tile{padding:6px 10px;border-radius:6px;background:#ffffff;border:1px solid #ddd8cf;font-size:12px;color:#1a1b24}
:root[data-theme='dark'] .pre-tile{background:#252630;border-color:#2e303d;color:#f1f1f5}
.pre-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:20px}
.pre-card{padding:18px;border:1px solid #ddd8cf;border-radius:14px;background:#ffffff}
:root[data-theme='dark'] .pre-card{border-color:#2e303d;background:#1d1e26}
.pre-card h2{margin:0 0 6px;font-size:15px;font-weight:650}
.pre-card p{margin:0;font-size:13.5px;line-height:1.55;color:#535565}
:root[data-theme='dark'] .pre-card p{color:#a8aab8}
.pre-links{margin:18px 0 0;font-size:13.5px;color:#535565}
.pre-links a{color:#4c4d8a}
:root[data-theme='dark'] .pre-links{color:#a8aab8}
:root[data-theme='dark'] .pre-links a{color:#a8aef0}
@media (max-width:760px){.pre-hero,.pre-grid{grid-template-columns:1fr}}
</style>
<main class="pre-shell">
  <header class="pre-brand">
    <img src="/icon.svg" width="26" height="26" alt="" />
    <span>${escapeHtml(SITE_NAME)}</span>
  </header>
  <section class="pre-hero">
    <div>
      <h1>Offline tier list maker</h1>
      <p>${escapeHtml(HOME_DESCRIPTION)}</p>
      <p>Create a tier list right in your browser or install the Windows desktop app — no account, no cloud upload, and no watermarks.</p>
    </div>
    <div class="pre-board" aria-label="Sample tier list preview">${rowsHtml}</div>
  </section>
  <section class="pre-grid" aria-label="Key features">${featuresHtml}</section>
  ${downloadLinks}
</main>`;
}
